import { prisma, io } from '../index';
import { AppError } from '../middleware/errorHandler';
import {
  TableStatus,
  TableType,
  QueueStatus,
  BookingStatus,
  OrderStatus,
} from '@prisma/client';
import {
  emitToRestaurant,
  emitToRestaurantManagement,
  emitToKitchen,
  emitToUser,
} from '../socket';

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

  return prisma.restaurant.update({
    where: { id: restaurantId },
    data,
  });
};

// Get dashboard stats
export const getDashboardStats = async (restaurantId: string) => {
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

  return {
    totalTables,
    availableTables,
    occupiedTables: totalTables - availableTables,
    queueLength,
    todayBookings,
    activeOrders,
    todayRevenue: todayRevenue._sum.totalAmount || 0,
    averageWaitTime: restaurant.averageWaitTime || 30,
  };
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
  emitToRestaurant(io, restaurantId, 'table-layout-updated', {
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
  emitToRestaurant(io, table.restaurantId, 'table-layout-updated', {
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
  emitToRestaurant(io, table.restaurantId, 'table-layout-updated', {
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
    updateData.currentCustomerId = null;
    updateData.seatedAt = null;
    updateData.estimatedFreeAt = null;
  }

  const updatedTable = await prisma.table.update({
    where: { id: tableId },
    data: updateData,
  });

  // Emit to restaurant and customers
  emitToRestaurant(io, table.restaurantId, 'table-status-changed', {
    tableId,
    status,
    seatedAt: updatedTable.seatedAt,
    estimatedFreeAt: updatedTable.estimatedFreeAt,
  });

  emitToRestaurantManagement(io, table.restaurantId, 'table-status-changed', {
    tableId,
    status,
    customerId,
  });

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

  // Emit menu update
  emitToRestaurant(io, restaurantId, 'menu-updated', {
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

  const item = await prisma.menuItem.create({
    data: {
      restaurantId,
      ...itemData,
    },
  });

  // Emit menu update
  emitToRestaurant(io, restaurantId, 'menu-updated', {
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

  // Emit menu update
  emitToRestaurant(io, item.restaurantId, 'menu-updated', {
    action: 'item-updated',
    item: updatedItem,
  });

  return updatedItem;
};

// Delete menu item
export const deleteMenuItem = async (itemId: string, ownerId: string) => {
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

  await prisma.menuItem.delete({
    where: { id: itemId },
  });

  // Emit menu update
  emitToRestaurant(io, item.restaurantId, 'menu-updated', {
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

  // Emit menu update
  emitToRestaurant(io, item.restaurantId, 'menu-updated', {
    action: 'availability-changed',
    itemId,
    isAvailable: updatedItem.isAvailable,
  });

  return updatedItem;
};

// Get full menu
export const getMenu = async (restaurantId: string) => {
  return prisma.menuCategory.findMany({
    where: { restaurantId },
    include: {
      items: {
        orderBy: { displayOrder: 'asc' },
      },
    },
    orderBy: { displayOrder: 'asc' },
  });
};

// ==================== QUEUE MANAGEMENT ====================

// Get current queue
export const getQueue = async (restaurantId: string) => {
  return prisma.queue.findMany({
    where: {
      restaurantId,
      status: { in: [QueueStatus.WAITING, QueueStatus.CALLED] },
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
  emitToUser(io, queueEntry.customerId, 'table-almost-ready', {
    queueId,
    message: "You're next! Please get ready.",
  });

  return queueEntry;
};

// Seat customer
export const seatCustomer = async (queueId: string, tableId: string) => {
  const queueEntry = await prisma.queue.findUnique({
    where: { id: queueId },
  });

  if (!queueEntry) {
    throw new AppError('Queue entry not found', 404);
  }

  // Transaction: update queue, table, and recalculate positions
  const [updatedQueue, updatedTable] = await prisma.$transaction([
    // Update queue entry
    prisma.queue.update({
      where: { id: queueId },
      data: {
        status: QueueStatus.SEATED,
        seatedAt: new Date(),
        tableId,
      },
    }),
    // Update table
    prisma.table.update({
      where: { id: tableId },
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

  // Notify customer
  emitToUser(io, queueEntry.customerId, 'table-ready', {
    queueId,
    tableNumber: updatedTable.tableNumber,
    message: `Your table (${updatedTable.tableNumber}) is ready! Please proceed.`,
  });

  // Update queue positions for others
  emitToRestaurant(io, queueEntry.restaurantId, 'queue-position-updated', {
    restaurantId: queueEntry.restaurantId,
  });

  // Update table status for viewers
  emitToRestaurant(io, queueEntry.restaurantId, 'table-status-changed', {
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

  emitToRestaurant(io, queueEntry.restaurantId, 'queue-position-updated', {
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
  emitToUser(io, booking.customerId, 'booking-confirmed', {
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
  emitToUser(io, booking.customerId, 'booking-rejected', {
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
  filters?: { status?: OrderStatus }
) => {
  return prisma.order.findMany({
    where: {
      restaurantId,
      ...(filters?.status && { status: filters.status }),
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
            select: { name: true, preparationTime: true },
          },
        },
      },
    },
    orderBy: { createdAt: 'desc' },
  });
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
  emitToUser(io, order.customerId, 'order-status-updated', {
    orderId,
    orderNumber: order.orderNumber,
    status,
    message: getOrderStatusMessage(status),
  });

  // Update kitchen if relevant
  if (status === OrderStatus.CONFIRMED) {
    emitToKitchen(io, order.restaurantId, 'order-confirmed', {
      orderId,
      orderNumber: order.orderNumber,
    });
  }

  return order;
};

// Send order to kitchen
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
  emitToKitchen(io, order.restaurantId, 'order-sent-to-kitchen', {
    orderId,
    orderNumber: order.orderNumber,
    items: order.items,
    tableNumber: order.table?.tableNumber,
    specialInstructions: order.specialInstructions,
  });

  // Notify customer
  emitToUser(io, order.customerId, 'order-status-updated', {
    orderId,
    orderNumber: order.orderNumber,
    status: OrderStatus.CONFIRMED,
    message: 'Your order has been sent to the kitchen!',
  });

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
