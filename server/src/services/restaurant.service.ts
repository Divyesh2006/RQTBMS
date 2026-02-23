import { prisma } from '../lib/prisma';
import { getIO } from '../lib/socket';
import { AppError } from '../middleware/errorHandler';
import {
  TableStatus,
  TableType,
  QueueStatus,
  BookingStatus,
  OrderStatus,
  OrderType,
  PaymentStatus,
} from '@prisma/client';
import {
  emitToRestaurant,
  emitToRestaurantManagement,
  emitToKitchen,
  emitToUser,
} from '../socket';
import { generateMenuItemImage } from './ai.service';
import { recordActualWaitTime } from './waittime.ai.service';
import { aiQueueService } from './ai-queue.service';
import { cacheService } from './cache.service';

// Update restaurant profile
export const updateRestaurantProfile = async (
  restaurantId: string,
  ownerId: string,
  data: {
    name?: string;
    description?: string;
    cuisineType?: string;
    address?: string;
    latitude?: number;
    longitude?: number;
    phone?: string;
    email?: string;
    openingHours?: Record<string, { open: string; close: string }>;
    coverImage?: string;
    images?: string[];
    priceRange?: number;
  }
) => {
  const restaurant = await prisma.restaurant.findUnique({
    where: { id: restaurantId },
  });

  if (!restaurant) {
    throw new AppError('Restaurant not found', 404);
  }

  if (restaurant.ownerId !== ownerId) {
    throw new AppError('Not authorized', 403);
  }

  const updatedRestaurant = await prisma.restaurant.update({
    where: { id: restaurantId },
    data,
  });

  // Invalidate dashboard and discovery caches
  await cacheService.del(`dashboard:${restaurantId}`);
  await cacheService.del('restaurants:all');

  return updatedRestaurant;
};

// Get dashboard stats
export const getDashboardStats = async (restaurantId: string) => {
  const cacheKey = `dashboard:${restaurantId}`;
  const cachedStats = await cacheService.get(cacheKey);
  if (cachedStats) return cachedStats;

  const restaurant = await prisma.restaurant.findUnique({
    where: { id: restaurantId },
  });

  if (!restaurant) {
    throw new AppError('Restaurant not found', 404);
  }

  const [
    totalTables,
    availableTables,
    queueLength,
    todayBookings,
    activeOrders,
    todayRevenue,
  ] = await Promise.all([
    prisma.table.count({ where: { restaurantId } }),
    prisma.table.count({ where: { restaurantId, status: TableStatus.AVAILABLE } }),
    prisma.queue.count({ where: { restaurantId, status: QueueStatus.WAITING } }),
    prisma.booking.count({
      where: {
        restaurantId,
        bookingDate: new Date(new Date().setHours(0, 0, 0, 0)),
      },
    }),
    prisma.order.count({
      where: {
        restaurantId,
        status: { in: [OrderStatus.PLACED, OrderStatus.PREPARING, OrderStatus.READY] },
      },
    }),
    prisma.order.aggregate({
      where: {
        restaurantId,
        createdAt: { gte: new Date(new Date().setHours(0, 0, 0, 0)) },
        status: OrderStatus.COMPLETED,
      },
      _sum: { totalAmount: true },
    }),
  ]);

  const stats = {
    totalTables,
    availableTables,
    occupiedTables: totalTables - availableTables,
    queueLength,
    todayBookings,
    activeOrders,
    todayRevenue: todayRevenue._sum.totalAmount || 0,
    averageWaitTime: restaurant.averageWaitTime || 30,
  };

  await cacheService.set(cacheKey, stats, 300); // 5 mins cache for dashboard
  return stats;
};

// ==================== TABLE MANAGEMENT ====================

// Create table
export const createTable = async (
  restaurantId: string,
  ownerId: string,
  data: {
    tableNumber: string;
    capacity: number;
    positionX?: number;
    positionY?: number;
    tableType?: TableType;
  }
) => {
  const restaurant = await prisma.restaurant.findUnique({
    where: { id: restaurantId },
  });

  if (!restaurant || restaurant.ownerId !== ownerId) {
    throw new AppError('Not authorized', 403);
  }

  const table = await prisma.table.create({
    data: {
      restaurantId,
      ...data,
    },
  });

  // Emit real-time update to customers viewing this restaurant
  emitToRestaurant(getIO(), restaurantId, 'table:layout-updated', {
    action: 'created',
    table,
  });

  return table;
};

// Update table
export const updateTable = async (
  tableId: string,
  ownerId: string,
  data: {
    tableNumber?: string;
    capacity?: number;
    positionX?: number;
    positionY?: number;
    tableType?: TableType;
  }
) => {
  const table = await prisma.table.findUnique({
    where: { id: tableId },
    include: { restaurant: { select: { ownerId: true } } },
  });

  if (!table) {
    throw new AppError('Table not found', 404);
  }

  if (table.restaurant.ownerId !== ownerId) {
    throw new AppError('Not authorized', 403);
  }

  const updatedTable = await prisma.table.update({
    where: { id: tableId },
    data,
  });

  // Emit update
  emitToRestaurant(getIO(), table.restaurantId, 'table:layout-updated', {
    action: 'updated',
    table: updatedTable,
  });

  return updatedTable;
};

// Delete table
export const deleteTable = async (tableId: string, ownerId: string) => {
  const table = await prisma.table.findUnique({
    where: { id: tableId },
    include: { restaurant: { select: { ownerId: true } } },
  });

  if (!table) {
    throw new AppError('Table not found', 404);
  }

  if (table.restaurant.ownerId !== ownerId) {
    throw new AppError('Not authorized', 403);
  }

  await prisma.table.delete({ where: { id: tableId } });

  // Emit update
  emitToRestaurant(getIO(), table.restaurantId, 'table:layout-updated', {
    action: 'deleted',
    tableId,
  });
};

// Update table status
export const updateTableStatus = async (
  tableId: string,
  status: TableStatus,
  customerId?: string
) => {
  const table = await prisma.table.findUnique({
    where: { id: tableId },
    include: {
      queueEntries: {
        where: {
          status: QueueStatus.SEATED,
          tableId: tableId,
        },
        orderBy: { seatedAt: 'desc' },
        take: 1,
      },
    },
  });

  if (!table) {
    throw new AppError('Table not found', 404);
  }

  const updateData: any = { status };

  if (status === TableStatus.OCCUPIED && customerId) {
    updateData.currentCustomerId = customerId;
    updateData.seatedAt = new Date();
    updateData.estimatedFreeAt = new Date(Date.now() + 60 * 60 * 1000); // 1 hour estimate
  } else if (status === TableStatus.AVAILABLE) {
    // When clearing a table, record completion time for AI learning
    if (table.currentCustomerId && table.queueEntries.length > 0) {
      const currentQueueEntry = table.queueEntries[0];
      await prisma.queue.update({
        where: { id: currentQueueEntry.id },
        data: { completedAt: new Date() },
      }).catch(err => console.error('Error updating queue completion:', err));
    }

    updateData.currentCustomerId = null;
    updateData.seatedAt = null;
    updateData.estimatedFreeAt = null;
  }

  const updatedTable = await prisma.table.update({
    where: { id: tableId },
    data: updateData,
  });

  // Emit to restaurant and customers
  emitToRestaurant(getIO(), table.restaurantId, 'table:status-changed', {
    tableId,
    status,
    seatedAt: updatedTable.seatedAt,
    estimatedFreeAt: updatedTable.estimatedFreeAt,
  });

  await emitToRestaurantManagement(getIO(), table.restaurantId, 'table:status-changed', {
    tableId,
    status,
    customerId,
  });

  // AI Queue Intelligence: Automatically seat guest when table becomes free
  if (status === TableStatus.AVAILABLE) {
    // Run this to automatically assign the table to the best matching guest
    aiQueueService.checkAutoAllocation(table.restaurantId, tableId)
      .then(async (allocation) => {
        if (allocation && allocation.should_allocate) {
          console.log(`🤖 AI Auto-Seating: Table ${updatedTable.tableNumber} to Queue ${allocation.queue_id}`);
          try {
            await seatCustomer(allocation.queue_id, tableId);
          } catch (seatErr) {
            console.error('Error in AI auto-seating:', seatErr);
            // If auto-seating fails, still emit the proposal so manager can see
            emitToRestaurantManagement(getIO(), table.restaurantId, 'ai:allocation-proposal', {
              tableId,
              tableNumber: updatedTable.tableNumber,
              queueId: allocation.queue_id,
              reason: allocation.reason + ' (Auto-seat failed, please seat manually)'
            });
          }
        }
      })
      .catch(err => console.error('Error in AI auto-allocation:', err));
  }

  // Run AI vacancy prediction in background
  aiQueueService.predictTableVacancies(table.restaurantId).catch(err =>
    console.error('Error in AI vacancy prediction:', err)
  );

  return updatedTable;
};

// Get all tables
export const getTables = async (restaurantId: string) => {
  return prisma.table.findMany({
    where: { restaurantId },
    include: {
      currentCustomer: {
        select: { id: true, fullName: true, phone: true },
      },
    },
    orderBy: { tableNumber: 'asc' },
  });
};

// ==================== MENU MANAGEMENT ====================

// Create menu category
export const createMenuCategory = async (
  restaurantId: string,
  ownerId: string,
  data: {
    name: string;
    description?: string;
    displayOrder?: number;
  }
) => {
  const restaurant = await prisma.restaurant.findUnique({
    where: { id: restaurantId },
  });

  if (!restaurant || restaurant.ownerId !== ownerId) {
    throw new AppError('Not authorized', 403);
  }

  const category = await prisma.menuCategory.create({
    data: {
      restaurantId,
      ...data,
    },
  });

  // Invalidate menu cache
  await cacheService.del(`menu:${restaurantId} `);

  // Emit menu update
  emitToRestaurant(getIO(), restaurantId, 'menu:updated', {
    action: 'category-created',
    category,
  });

  return category;
};

// Create menu item
export const createMenuItem = async (
  restaurantId: string,
  ownerId: string,
  data: {
    categoryId: string;
    name: string;
    description?: string;
    price: number;
    imageUrl?: string;
    preparationTime?: number;
    dietaryTags?: string[];
    dietaryInfo?: string[]; // Accept from frontend
    allergens?: string[];
    displayOrder?: number;
  }
) => {
  const restaurant = await prisma.restaurant.findUnique({
    where: { id: restaurantId },
  });

  if (!restaurant || restaurant.ownerId !== ownerId) {
    throw new AppError('Not authorized', 403);
  }

  // Transform dietaryInfo to dietaryTags if needed
  const { dietaryInfo, dietaryTags, ...restData } = data;
  const itemData = {
    ...restData,
    dietaryTags: dietaryTags || dietaryInfo || [],
  };

  // Generate AI image if no imageUrl is provided
  // DISABLED: Automatic image generation removed per user request
  let generatedImageUrl = itemData.imageUrl || '';

  /* Image generation disabled
  if (!generatedImageUrl) {
    console.log(`🎨 Generating AI image for menu item: ${ itemData.name } `);
    try {
      generatedImageUrl = await generateMenuItemImage(
        itemData.name,
        itemData.description
      );
      if (generatedImageUrl) {
        console.log(`✅ AI image generated successfully for: ${ itemData.name } `);
        console.log(`   URL: ${ generatedImageUrl.substring(0, 80) }...`);
      } else {
        console.warn(`⚠️  No image generated for: ${ itemData.name } (service returned empty string)`);
      }
    } catch (error) {
      console.error(`❌ Failed to generate AI image for ${ itemData.name }: `, error);
      // Continue without image - don't fail the entire operation
    }
  }
  */


  const item = await prisma.menuItem.create({
    data: {
      restaurantId,
      ...itemData,
      imageUrl: generatedImageUrl,
    },
  });

  // Invalidate menu cache
  await cacheService.del(`menu:${restaurantId} `);

  // Emit menu update
  emitToRestaurant(getIO(), restaurantId, 'menu:updated', {
    action: 'item-created',
    item,
  });

  return item;
};

// Update menu item
export const updateMenuItem = async (
  itemId: string,
  ownerId: string,
  data: {
    name?: string;
    description?: string;
    price?: number;
    imageUrl?: string;
    preparationTime?: number;
    dietaryTags?: string[];
    allergens?: string[];
    isAvailable?: boolean;
    displayOrder?: number;
  }
) => {
  const item = await prisma.menuItem.findUnique({
    where: { id: itemId },
    include: { restaurant: { select: { ownerId: true } } },
  });

  if (!item) {
    throw new AppError('Menu item not found', 404);
  }

  if (item.restaurant.ownerId !== ownerId) {
    throw new AppError('Not authorized', 403);
  }

  const updatedItem = await prisma.menuItem.update({
    where: { id: itemId },
    data,
  });

  // Invalidate menu cache
  await cacheService.del(`menu:${item.restaurantId} `);

  // Emit menu update
  emitToRestaurant(getIO(), item.restaurantId, 'menu:updated', {
    action: 'item-updated',
    item: updatedItem,
  });

  return updatedItem;
};

// Delete menu item
export const deleteMenuItem = async (itemId: string, ownerId: string) => {
  const item = await prisma.menuItem.findUnique({
    where: { id: itemId },
    include: {
      restaurant: { select: { ownerId: true } },
      orderItems: true,
    },
  });

  if (!item) {
    throw new AppError('Menu item not found', 404);
  }

  if (item.restaurant.ownerId !== ownerId) {
    throw new AppError('Not authorized', 403);
  }

  // Delete all associated order items first (cascading delete)
  if (item.orderItems && item.orderItems.length > 0) {
    await prisma.orderItem.deleteMany({
      where: { menuItemId: itemId },
    });
    console.log(`Deleted ${item.orderItems.length} order items for menu item: ${item.name} `);
  }

  // Now delete the menu item
  await prisma.menuItem.delete({
    where: { id: itemId },
  });

  console.log(`Successfully deleted menu item: ${item.name} `);

  // Invalidate menu cache
  await cacheService.del(`menu:${item.restaurantId} `);

  // Emit menu update
  emitToRestaurant(getIO(), item.restaurantId, 'menu:updated', {
    action: 'item-deleted',
    itemId,
  });
};

// Toggle item availability
export const toggleItemAvailability = async (itemId: string, ownerId: string) => {
  const item = await prisma.menuItem.findUnique({
    where: { id: itemId },
    include: { restaurant: { select: { ownerId: true } } },
  });

  if (!item) {
    throw new AppError('Menu item not found', 404);
  }

  if (item.restaurant.ownerId !== ownerId) {
    throw new AppError('Not authorized', 403);
  }

  const updatedItem = await prisma.menuItem.update({
    where: { id: itemId },
    data: { isAvailable: !item.isAvailable },
  });

  // Invalidate menu cache
  await cacheService.del(`menu:${item.restaurantId} `);

  // Emit menu update
  emitToRestaurant(getIO(), item.restaurantId, 'menu:updated', {
    action: 'availability-changed',
    itemId,
    isAvailable: updatedItem.isAvailable,
  });

  return updatedItem;
};

// Get full menu
export const getMenu = async (restaurantId: string) => {
  const cacheKey = `menu:${restaurantId} `;
  const cachedMenu = await cacheService.get(cacheKey);
  if (cachedMenu) return cachedMenu;

  const menu = await prisma.menuCategory.findMany({
    where: { restaurantId },
    include: {
      items: {
        orderBy: { displayOrder: 'asc' },
      },
    },
    orderBy: { displayOrder: 'asc' },
  });

  await cacheService.set(cacheKey, menu, 3600); // 1 hour cache for menu
  return menu;
};

// ==================== QUEUE MANAGEMENT ====================

// Get current queue
export const getQueue = async (restaurantId: string) => {
  return prisma.queue.findMany({
    where: {
      restaurantId,
      status: { in: [QueueStatus.WAITING, QueueStatus.CALLED] },
      joinedAt: { gte: new Date(new Date().setHours(0, 0, 0, 0)) },
    },
    include: {
      customer: {
        select: { id: true, fullName: true, phone: true },
      },
    },
    orderBy: { queuePosition: 'asc' },
  });
};

// Call customer
export const callCustomer = async (queueId: string) => {
  const queueEntry = await prisma.queue.update({
    where: { id: queueId },
    data: {
      status: QueueStatus.CALLED,
      calledAt: new Date(),
    },
    include: {
      customer: { select: { id: true, fullName: true } },
    },
  });

  // Notify customer
  emitToUser(getIO(), queueEntry.customerId, 'queue:called', {
    queueId,
    message: "You're next! Please get ready.",
  });

  return queueEntry;
};

// Seat customer
export const seatCustomer = async (queueId: string, tableId?: string) => {
  const queueEntry = await prisma.queue.findUnique({
    where: { id: queueId },
  });

  if (!queueEntry) {
    throw new AppError('Queue entry not found', 404);
  }

  let finalTableId = tableId;

  // If tableId is not provided, find the best available table
  if (!finalTableId) {
    const availableTables = await prisma.table.findMany({
      where: {
        restaurantId: queueEntry.restaurantId,
        status: TableStatus.AVAILABLE
      },
      orderBy: { capacity: 'asc' }
    });

    if (availableTables.length === 0) {
      throw new AppError('No available tables to seat this customer', 400);
    }

    // Use logic to find best match:
    // If party size is 1-2, look for 2-seater first.
    // If party size is 3-4, look for 4-seater first.
    let bestMatch;
    if (queueEntry.partySize <= 2) {
      bestMatch = availableTables.find(t => t.capacity >= queueEntry.partySize && t.capacity <= 2)
        || availableTables.find(t => t.capacity >= queueEntry.partySize);
    } else {
      bestMatch = availableTables.find(t => t.capacity >= queueEntry.partySize && t.capacity <= 4)
        || availableTables.find(t => t.capacity >= queueEntry.partySize);
    }

    if (!bestMatch) {
      throw new AppError(`No tables available with enough capacity for party of ${queueEntry.partySize}`, 400);
    }

    finalTableId = bestMatch.id;
  }

  // Check if customer is already seated elsewhere
  const alreadySeated = await prisma.table.findUnique({
    where: { currentCustomerId: queueEntry.customerId }
  });

  if (alreadySeated) {
    throw new AppError(`Customer is already seated at table ${alreadySeated.tableNumber}`, 400);
  }

  // Transaction: update queue, table, and recalculate positions
  const [updatedQueue, updatedTable] = await prisma.$transaction([
    // Update queue entry
    prisma.queue.update({
      where: { id: queueId },
      data: {
        status: QueueStatus.SEATED,
        seatedAt: new Date(),
        tableId: finalTableId,
      },
    }),
    // Update table
    prisma.table.update({
      where: { id: finalTableId },
      data: {
        status: TableStatus.OCCUPIED,
        currentCustomerId: queueEntry.customerId,
        seatedAt: new Date(),
        estimatedFreeAt: new Date(Date.now() + 60 * 60 * 1000),
      },
    }),
    // Update positions for remaining queue
    prisma.queue.updateMany({
      where: {
        restaurantId: queueEntry.restaurantId,
        status: QueueStatus.WAITING,
        queuePosition: { gt: queueEntry.queuePosition },
      },
      data: { queuePosition: { decrement: 1 } },
    }),
  ]);

  // 🤖 AI Learning: Record actual wait time for machine learning
  recordActualWaitTime(queueId).catch(err =>
    console.error('Error recording wait time for AI learning:', err)
  );

  // Notify customer
  emitToUser(getIO(), queueEntry.customerId, 'queue:seated', {
    queueId,
    tableNumber: updatedTable.tableNumber,
    message: `Your table(${updatedTable.tableNumber}) is ready! Please proceed.`,
  });

  // Update queue positions for others
  emitToRestaurant(getIO(), queueEntry.restaurantId, 'queue:updated', {
    restaurantId: queueEntry.restaurantId,
  });

  // Update table status for viewers
  emitToRestaurant(getIO(), queueEntry.restaurantId, 'table:status-changed', {
    tableId,
    status: TableStatus.OCCUPIED,
  });

  return { queue: updatedQueue, table: updatedTable };
};

// Remove from queue
export const removeFromQueue = async (queueId: string) => {
  const queueEntry = await prisma.queue.findUnique({
    where: { id: queueId },
  });

  if (!queueEntry) {
    throw new AppError('Queue entry not found', 404);
  }

  await prisma.$transaction([
    prisma.queue.update({
      where: { id: queueId },
      data: { status: QueueStatus.NO_SHOW },
    }),
    prisma.queue.updateMany({
      where: {
        restaurantId: queueEntry.restaurantId,
        status: QueueStatus.WAITING,
        queuePosition: { gt: queueEntry.queuePosition },
      },
      data: { queuePosition: { decrement: 1 } },
    }),
  ]);

  emitToRestaurant(getIO(), queueEntry.restaurantId, 'queue:updated', {
    restaurantId: queueEntry.restaurantId,
  });
};

// ==================== BOOKING MANAGEMENT ====================

// Get bookings
export const getBookings = async (
  restaurantId: string,
  filters?: { date?: string; status?: BookingStatus }
) => {
  return prisma.booking.findMany({
    where: {
      restaurantId,
      ...(filters?.date && { bookingDate: new Date(filters.date) }),
      ...(filters?.status && { status: filters.status }),
    },
    include: {
      customer: {
        select: { id: true, fullName: true, phone: true, email: true },
      },
      table: {
        select: { id: true, tableNumber: true, capacity: true },
      },
    },
    orderBy: [{ bookingDate: 'asc' }, { bookingTime: 'asc' }],
  });
};

// Confirm booking
export const confirmBooking = async (bookingId: string, tableId?: string) => {
  const booking = await prisma.booking.update({
    where: { id: bookingId },
    data: {
      status: BookingStatus.CONFIRMED,
      tableId,
    },
    include: {
      restaurant: { select: { name: true } },
      table: { select: { tableNumber: true } },
    },
  });

  // Notify customer
  emitToUser(getIO(), booking.customerId, 'booking:confirmed', {
    bookingId,
    restaurantName: booking.restaurant.name,
    tableNumber: booking.table?.tableNumber,
    message: 'Your booking has been confirmed!',
  });

  return booking;
};

// Reject booking
export const rejectBooking = async (bookingId: string, reason?: string) => {
  const booking = await prisma.booking.update({
    where: { id: bookingId },
    data: { status: BookingStatus.CANCELLED },
    include: {
      restaurant: { select: { name: true } },
    },
  });

  // Notify customer
  emitToUser(getIO(), booking.customerId, 'booking:rejected', {
    bookingId,
    restaurantName: booking.restaurant.name,
    reason,
    message: 'Your booking was not confirmed. Please try another time.',
  });

  return booking;
};

// ==================== ORDER MANAGEMENT ====================

// Get orders
export const getOrders = async (
  restaurantId: string,
  filters?: { status?: OrderStatus | string; tableId?: string }
) => {
  try {
    console.log(`[Orders] Fetching orders for restaurant ${restaurantId} with filters:`, filters);
    const orders = await prisma.order.findMany({
      where: {
        restaurantId,
        ...(filters?.tableId && { tableId: filters.tableId }),
        ...(filters?.status && (filters.status === 'active'
          ? { status: { notIn: ['COMPLETED', 'CANCELLED'] as any } }
          : { status: filters.status as any })),
      },
      include: {
        customer: {
          select: { id: true, fullName: true, phone: true },
        },
        table: {
          select: { tableNumber: true },
        },
        items: {
          include: {
            menuItem: {
              select: { name: true, preparationTime: true, courseType: true, imageUrl: true },
            },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
    return orders;
  } catch (error) {
    console.error(`[Orders] Error fetching orders:`, error);
    throw error;
  }
};

// Update order status
export const updateOrderStatus = async (orderId: string, status: OrderStatus) => {
  const order = await prisma.order.update({
    where: { id: orderId },
    data: {
      status,
      ...(status === OrderStatus.READY && { preparedAt: new Date() }),
      ...(status === OrderStatus.SERVED && { servedAt: new Date() }),
    },
    include: {
      restaurant: { select: { name: true } },
    },
  });

  // Notify customer
  emitToUser(getIO(), order.customerId, 'order:updated', {
    orderId,
    orderNumber: order.orderNumber,
    status,
    message: getOrderStatusMessage(status),
  });

  // Update kitchen
  await emitToKitchen(getIO(), order.restaurantId, 'order:updated', {
    orderId,
    orderNumber: order.orderNumber,
    status,
  });

  // Specific triggers
  if (status === OrderStatus.CONFIRMED) {
    // Trigger AI vacancy prediction update for this order's table
    aiQueueService.predictTableVacancies(order.restaurantId).catch(err =>
      console.error('Error in AI vacancy prediction:', err)
    );
  }

  return order;
};

// Send order to kitchen
// Create order from restaurant side
export const createOrder = async (
  restaurantId: string,
  tableId: string,
  items: { menuItemId: string; quantity: number }[],
  staffId?: string
) => {
  const table = await prisma.table.findUnique({
    where: { id: tableId },
    include: { currentCustomer: true },
  });

  if (!table) {
    throw new AppError('Table not found or does not exist', 404);
  }

  // Log table state for debugging 400 errors
  console.log(`[Order] Table ${table.tableNumber} status: ${table.status}, currentCustomerId: ${table.currentCustomerId}, staffId: ${staffId}`);

  if (table.status !== TableStatus.OCCUPIED) {
    // If it's not occupied, we might want to be more lenient if it was just seated
    // But for now, let's keep the error and log it clearly
    throw new AppError(`Table ${table.tableNumber} must be occupied (currently ${table.status}) to place an order`, 400);
  }

  if (!table.currentCustomerId && !staffId) {
    console.error(`[Order] Failed to find customer or staff ID for table ${tableId}`);
    throw new AppError('A customer or staff member must be associated with the order', 400);
  }

  // Calculate total
  const menuItems = await prisma.menuItem.findMany({
    where: { id: { in: items.map(i => i.menuItemId) } }
  });

  let subtotal = 0;
  items.forEach(item => {
    const mi = menuItems.find(m => m.id === item.menuItemId);
    if (mi) subtotal += mi.price * item.quantity;
  });

  const orderNumber = `ORD-${Math.random().toString(36).substr(2, 6).toUpperCase()}`;

  console.log(`[Order] Creating order for table ${table.tableNumber} in restaurant ${restaurantId}. Customer: ${table.currentCustomerId || staffId}`);
  const order = await prisma.order.create({
    data: {
      orderNumber,
      restaurantId,
      tableId,
      customerId: table.currentCustomerId || staffId || '',
      orderType: OrderType.DINE_IN,
      status: OrderStatus.PLACED,
      totalAmount: subtotal,
      items: {
        create: items.map(item => ({
          menuItemId: item.menuItemId,
          quantity: item.quantity,
          priceAtOrder: menuItems.find(m => m.id === item.menuItemId)?.price || 0
        }))
      }
    },
    include: { items: { include: { menuItem: true } } }
  });

  console.log(`[Order] Order ${order.orderNumber} created. Emitting notifications...`);

  // Notify sockets
  emitToRestaurantManagement(getIO(), restaurantId, 'new-order', {
    orderId: order.id,
    orderNumber: order.orderNumber,
    tableNumber: table.tableNumber
  });

  emitToKitchen(getIO(), restaurantId, 'order:new', {
    ...order,
    tableNumber: table.tableNumber
  });

  console.log(`[Order] Sockets emitted for ${order.orderNumber}`);

  // Trigger AI prediction update
  aiQueueService.predictTableVacancies(restaurantId).catch(console.error);

  return order;
};

// Generate bill and complete session
export const generateTableBill = async (restaurantId: string, tableId: string) => {
  const table = await prisma.table.findUnique({
    where: { id: tableId },
    include: {
      orders: {
        where: {
          status: {
            notIn: [OrderStatus.CANCELLED, OrderStatus.COMPLETED]
          }
        },
        include: { items: { include: { menuItem: true } } }
      }
    }
  });

  if (!table) throw new AppError('Table not found', 404);

  console.log(`[Bill] Found ${table.orders.length} active orders for table ${table.tableNumber}`);
  const total = table.orders.reduce((sum, order) => sum + order.totalAmount, 0);

  // Complete these specific orders
  const activeOrderIds = table.orders.map(o => o.id);
  if (activeOrderIds.length > 0) {
    await prisma.order.updateMany({
      where: { id: { in: activeOrderIds } },
      data: { status: OrderStatus.COMPLETED, paymentStatus: PaymentStatus.PAID }
    });
  }

  // Notify kitchen that orders are completed
  emitToKitchen(getIO(), restaurantId, 'order:updated', {
    tableId,
    status: OrderStatus.COMPLETED
  });

  // Free the table
  const updatedTable = await updateTableStatus(tableId, TableStatus.AVAILABLE);

  // AI Learning: This is the actual vacancy time
  // recordActualWaitTime(table.currentCustomerId)... or similar

  return {
    total,
    orders: table.orders,
    tableNumber: table.tableNumber
  };
};

export const sendOrderToKitchen = async (orderId: string) => {
  const order = await prisma.order.update({
    where: { id: orderId },
    data: { status: OrderStatus.CONFIRMED },
    include: {
      items: {
        include: {
          menuItem: {
            select: {
              name: true,
              preparationTime: true,
              dietaryTags: true,
            },
          },
        },
      },
      table: { select: { tableNumber: true } },
    },
  });

  // Emit to kitchen
  await emitToKitchen(getIO(), order.restaurantId, 'order:updated', {
    orderId,
    orderNumber: order.orderNumber,
    items: order.items,
    tableNumber: order.table?.tableNumber,
    specialInstructions: order.specialInstructions,
    status: OrderStatus.CONFIRMED,
  });

  // Notify customer
  emitToUser(getIO(), order.customerId, 'order:updated', {
    orderId,
    orderNumber: order.orderNumber,
    status: OrderStatus.CONFIRMED,
    message: 'Your order has been sent to the kitchen!',
  });

  // Trigger AI prediction
  aiQueueService.predictTableVacancies(order.restaurantId).catch(err =>
    console.error('Error in AI vacancy prediction:', err)
  );

  return order;
};

// Helper function for status messages
const getOrderStatusMessage = (status: OrderStatus): string => {
  const messages: Record<OrderStatus, string> = {
    PLACED: 'Your order has been placed.',
    CONFIRMED: 'Your order has been confirmed and sent to the kitchen.',
    PREPARING: 'Your order is being prepared.',
    READY: 'Your order is ready!',
    SERVED: 'Your order has been served. Enjoy!',
    COMPLETED: 'Thank you for dining with us!',
    CANCELLED: 'Your order has been cancelled.',
  };
  return messages[status];
};

// ==================== ANALYTICS ====================

// Get restaurant analytics
export const getAnalytics = async (restaurantId: string, dateRange?: { from: Date; to: Date }) => {
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const [
    todayOrders,
    todayRevenue,
    currentQueue,
    occupiedTables,
    totalTables,
    todayBookings,
  ] = await Promise.all([
    // Today's orders count
    prisma.order.count({
      where: {
        restaurantId,
        createdAt: { gte: today },
        status: { not: OrderStatus.CANCELLED },
      },
    }),
    // Today's revenue
    prisma.order.aggregate({
      where: {
        restaurantId,
        createdAt: { gte: today },
        status: OrderStatus.COMPLETED,
      },
      _sum: { totalAmount: true },
    }),
    // Current queue length
    prisma.queue.count({
      where: {
        restaurantId,
        status: QueueStatus.WAITING,
      },
    }),
    // Occupied tables
    prisma.table.count({
      where: {
        restaurantId,
        status: TableStatus.OCCUPIED,
      },
    }),
    // Total tables
    prisma.table.count({
      where: { restaurantId },
    }),
    // Today's bookings
    prisma.booking.count({
      where: {
        restaurantId,
        bookingDate: today,
      },
    }),
  ]);

  return {
    todayOrders,
    todayRevenue: todayRevenue._sum.totalAmount || 0,
    currentQueueLength: currentQueue,
    occupancyRate: totalTables > 0 ? Math.round((occupiedTables / totalTables) * 100) : 0,
    occupiedTables,
    totalTables,
    todayBookings,
  };
};
