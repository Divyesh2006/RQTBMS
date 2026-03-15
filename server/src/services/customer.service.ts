import { prisma } from '../lib/prisma';
import { getIO } from '../lib/socket';
import { AppError } from '../middleware/errorHandler';
import { BookingStatus, QueueStatus, OrderType, OrderStatus, TableStatus, PaymentStatus } from '@prisma/client';
import { emitToRestaurantManagement, emitToUser, emitToRestaurant } from '../socket';
import { v4 as uuidv4 } from 'uuid';
import { calculateEstimatedWaitTime } from './waittime.ai.service';
import { whatsappService } from './whatsapp.service';

type PortionSize = 'quarter' | 'half' | 'full';

const parsePortionSizeFromCustomizations = (
  customizations: unknown
): PortionSize | undefined => {
  const portionSize =
    customizations && typeof customizations === 'object'
      ? (customizations as Record<string, unknown>).portionSize
      : undefined;

  if (portionSize === 'quarter' || portionSize === 'half' || portionSize === 'full') {
    return portionSize;
  }

  return undefined;
};

const resolveOrderItemPrice = (
  menuItem: { price: number; portionPrices: any },
  portionSize?: PortionSize
) => {
  if (portionSize) {
    const portionPrice = menuItem?.portionPrices?.[portionSize];
    if (typeof portionPrice === 'number' && Number.isFinite(portionPrice) && portionPrice >= 0) {
      return portionPrice;
    }
  }

  return menuItem.price;
};

const normalizeOrderCustomizations = (
  customizations: unknown,
  portionSize?: PortionSize
) => {
  if (!portionSize) {
    return customizations;
  }

  if (customizations && typeof customizations === 'object' && !Array.isArray(customizations)) {
    return {
      ...(customizations as Record<string, unknown>),
      portionSize,
    };
  }

  return { portionSize };
};

// Get nearby restaurants (or all if no location provided)
export const getNearbyRestaurants = async (
  latitude?: number,
  longitude?: number,
  radius: number = 10, // km
  filters?: {
    cuisineType?: string;
    priceRange?: number;
    sortBy?: 'distance' | 'rating' | 'waitTime';
  }
) => {
  // Using Haversine formula approximation with Prisma
  // Note: For production, consider using PostGIS extension
  const restaurants = await prisma.restaurant.findMany({
    where: {
      isApproved: true,
      isActive: true,
      ...(filters?.cuisineType && { cuisineType: filters.cuisineType }),
      ...(filters?.priceRange && { priceRange: filters.priceRange }),
    },
    select: {
      id: true,
      name: true,
      description: true,
      cuisineType: true,
      address: true,
      latitude: true,
      longitude: true,
      coverImage: true,
      rating: true,
      totalReviews: true,
      averageWaitTime: true,
      priceRange: true,
      openingHours: true,
      openTime: true,
      closeTime: true,
      isOpen: true,
      _count: {
        select: {
          queue: {
            where: { status: QueueStatus.WAITING },
          },
        },
      },
    },
  });

  // Map restaurants to include imageUrl and queueCount
  const mapRestaurant = (r: any) => ({
    ...r,
    imageUrl: r.coverImage,
    queueCount: r._count.queue,
  });

  // If no location provided, return all restaurants sorted by rating
  if (latitude === undefined || longitude === undefined || (latitude === 0 && longitude === 0)) {
    const allRestaurants = restaurants.map((r: any) => ({ ...mapRestaurant(r), distance: null }));

    if (filters?.sortBy === 'rating') {
      allRestaurants.sort((a: any, b: any) => b.rating - a.rating);
    } else if (filters?.sortBy === 'waitTime') {
      allRestaurants.sort((a: any, b: any) => (a.averageWaitTime || 0) - (b.averageWaitTime || 0));
    } else {
      // Default: sort by rating when no location
      allRestaurants.sort((a: any, b: any) => b.rating - a.rating);
    }

    return allRestaurants;
  }

  // Calculate distance and filter
  const restaurantsWithDistance = restaurants
    .filter((r: any) => r.latitude !== null && r.longitude !== null)
    .map((restaurant: any) => {
      const distance = calculateDistance(
        latitude!,
        longitude!,
        restaurant.latitude!,
        restaurant.longitude!
      );
      return { ...mapRestaurant(restaurant), distance: Math.round(distance * 10) / 10 };
    })
    .filter((r: any) => r.distance <= radius);

  // Sort
  if (filters?.sortBy === 'distance') {
    restaurantsWithDistance.sort((a: any, b: any) => a.distance - b.distance);
  } else if (filters?.sortBy === 'rating') {
    restaurantsWithDistance.sort((a: any, b: any) => b.rating - a.rating);
  } else if (filters?.sortBy === 'waitTime') {
    restaurantsWithDistance.sort((a: any, b: any) => (a.averageWaitTime || 0) - (b.averageWaitTime || 0));
  } else {
    // Default: sort by distance
    restaurantsWithDistance.sort((a: any, b: any) => a.distance - b.distance);
  }

  return restaurantsWithDistance;
};

// Calculate distance using Haversine formula
const calculateDistance = (
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number => {
  const R = 6371; // Earth's radius in km
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
    Math.cos(toRad(lat2)) *
    Math.sin(dLon / 2) *
    Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
};

const toRad = (deg: number) => deg * (Math.PI / 180);

// Get restaurant details
export const getRestaurantDetails = async (restaurantId: string) => {
  const restaurant = await prisma.restaurant.findUnique({
    where: { id: restaurantId },
    include: {
      tables: {
        select: {
          id: true,
          tableNumber: true,
          capacity: true,
          positionX: true,
          positionY: true,
          tableType: true,
          status: true,
          estimatedFreeAt: true,
        },
      },
      menuCategories: {
        where: { isActive: true },
        orderBy: { displayOrder: 'asc' },
        include: {
          items: {
            where: { isAvailable: true },
            orderBy: { displayOrder: 'asc' },
          },
        },
      },
      reviews: {
        take: 10,
        orderBy: { createdAt: 'desc' },
        include: {
          customer: {
            select: { fullName: true, profileImage: true },
          },
        },
      },
      _count: {
        select: {
          queue: { where: { status: QueueStatus.WAITING } },
        },
      },
    },
  });

  if (!restaurant || !restaurant.isApproved || !restaurant.isActive) {
    throw new AppError('Restaurant not found', 404);
  }

  // Calculate current wait time
  const queueLength = restaurant._count.queue;
  const estimatedWaitTime = queueLength * (restaurant.averageWaitTime || 15);

  return {
    ...restaurant,
    imageUrl: restaurant.coverImage,
    queueCount: queueLength,
    queueLength,
    estimatedWaitTime,
  };
};

// Get live table status
export const getLiveTableStatus = async (restaurantId: string) => {
  const tables = await prisma.table.findMany({
    where: { restaurantId },
    select: {
      id: true,
      tableNumber: true,
      capacity: true,
      currentPartySize: true,
      positionX: true,
      positionY: true,
      tableType: true,
      status: true,
      seatedAt: true,
      estimatedFreeAt: true,
    },
    orderBy: { tableNumber: 'asc' },
  });

  return tables;
};

// Get restaurant menu
export const getRestaurantMenu = async (restaurantId: string) => {
  const categories = await prisma.menuCategory.findMany({
    where: { restaurantId, isActive: true },
    orderBy: { displayOrder: 'asc' },
    include: {
      items: {
        where: { isAvailable: true },
        orderBy: { displayOrder: 'asc' },
      },
    },
  });

  return categories;
};

// Join queue with AI-powered wait time estimation
export const joinQueue = async (
  customerId: string,
  restaurantId: string,
  partySize: number,
  specialRequests?: string
) => {
  const activeQueueStatuses = [QueueStatus.WAITING, QueueStatus.NEAR_BY, QueueStatus.CALLED];

  // Check if customer is already in queue for this restaurant
  const existingQueue = await prisma.queue.findFirst({
    where: {
      customerId,
      restaurantId,
      status: { in: activeQueueStatuses },
    },
  });

  if (existingQueue) {
    throw new AppError('You are already in the queue for this restaurant', 400);
  }

  // Prevent re-joining queue while currently seated.
  const activeTable = await prisma.table.findFirst({
    where: {
      restaurantId,
      currentCustomerId: customerId,
      status: TableStatus.OCCUPIED,
    },
    select: { tableNumber: true },
  });

  if (activeTable) {
    throw new AppError(
      `You are already seated at table ${activeTable.tableNumber}.`,
      400
    );
  }

  // Get current queue position
  const lastInQueue = await prisma.queue.findFirst({
    where: { restaurantId, status: QueueStatus.WAITING },
    orderBy: { queuePosition: 'desc' },
  });

  const queuePosition = (lastInQueue?.queuePosition || 0) + 1;

  // Get restaurant state for AI estimation
  const [totalTables, availableTables, currentQueueLength] = await Promise.all([
    prisma.table.count({ where: { restaurantId } }),
    prisma.table.count({
      where: {
        restaurantId,
        status: { in: ['AVAILABLE'] }
      }
    }),
    prisma.queue.count({
      where: {
        restaurantId,
        status: QueueStatus.WAITING
      }
    }),
  ]);

  // Calculate AI-powered estimated wait time
  const estimatedWaitTime = await calculateEstimatedWaitTime({
    restaurantId,
    partySize,
    currentQueueLength,
    availableTables,
    totalTables,
  });

  console.log(
    `🤖 AI Estimated wait time for ${partySize} people: ${estimatedWaitTime} minutes ` +
    `(Queue: ${currentQueueLength}, Available tables: ${availableTables}/${totalTables})`
  );

  // Create queue entry
  const queueEntry = await prisma.queue.create({
    data: {
      restaurantId,
      customerId,
      partySize,
      queuePosition,
      estimatedWaitTime,
      specialRequests,
    },
    include: {
      restaurant: {
        select: { name: true, address: true },
      },
      customer: {
        select: { fullName: true, phone: true, whatsappNotifications: true },
      },
    },
  });

  // Send WhatsApp notification if enabled
  if (queueEntry.customer.whatsappNotifications && queueEntry.customer.phone) {
    whatsappService.sendQueueUpdate(queueEntry.customer.phone, {
      customerName: queueEntry.customer.fullName,
      restaurantName: queueEntry.restaurant.name,
      position: queuePosition,
      estimatedWaitTime,
      queueId: queueEntry.id,
    }).catch(err => console.error('Failed to send WhatsApp queue update:', err));
  }

  // Emit real-time event to restaurant management
  await emitToRestaurantManagement(getIO(), restaurantId, 'queue:updated', {
    action: 'new-entry',
    queueId: queueEntry.id,
    customerName: queueEntry.customer.fullName,
    partySize,
    queuePosition,
  });

  // Broadcast live queue updates to all customers
  broadcastQueueUpdates(restaurantId).catch(err => 
    console.error('Error broadcasting queue updates:', err)
  );

  return queueEntry;
};

// Get queue status
export const getQueueStatus = async (queueId: string, customerId: string) => {
  const queueEntry = await prisma.queue.findUnique({
    where: { id: queueId },
    include: {
      restaurant: {
        select: { name: true, phone: true, averageWaitTime: true },
      },
    },
  });

  if (!queueEntry) {
    throw new AppError('Queue entry not found', 404);
  }

  if (queueEntry.customerId !== customerId) {
    throw new AppError('Not authorized', 403);
  }

  // Recalculate wait time based on current position
  const peopleAhead = await prisma.queue.count({
    where: {
      restaurantId: queueEntry.restaurantId,
      status: QueueStatus.WAITING,
      queuePosition: { lt: queueEntry.queuePosition },
    },
  });

  const estimatedWaitTime = peopleAhead * (queueEntry.restaurant.averageWaitTime || 15);

  return {
    ...queueEntry,
    currentPosition: peopleAhead + 1,
    estimatedWaitTime,
    canLeave: queueEntry.status === QueueStatus.WAITING,
  };
};

// Get customer's active queue entry
export const getMyQueueStatus = async (customerId: string) => {
  const queueEntry = await prisma.queue.findFirst({
    where: {
      customerId,
      status: { in: [QueueStatus.WAITING, QueueStatus.CALLED, QueueStatus.SEATED] },
    },
    include: {
      restaurant: {
        select: { name: true, phone: true, averageWaitTime: true },
      },
    },
    orderBy: { joinedAt: 'desc' },
  });

  if (!queueEntry) {
    return null;
  }

  // Recalculate wait time based on current position
  const peopleAhead = await prisma.queue.count({
    where: {
      restaurantId: queueEntry.restaurantId,
      status: QueueStatus.WAITING,
      queuePosition: { lt: queueEntry.queuePosition },
    },
  });

  const estimatedWaitTime = peopleAhead * (queueEntry.restaurant.averageWaitTime || 15);

  return {
    ...queueEntry,
    currentPosition: peopleAhead + 1,
    estimatedWaitTime,
    canLeave: queueEntry.status === QueueStatus.WAITING,
  };
};

// Leave queue
export const leaveQueue = async (queueId: string, customerId: string) => {
  const queueEntry = await prisma.queue.findUnique({
    where: { id: queueId },
  });

  if (!queueEntry) {
    throw new AppError('Queue entry not found', 404);
  }

  if (queueEntry.customerId !== customerId) {
    throw new AppError('Not authorized', 403);
  }

  if (queueEntry.status !== QueueStatus.WAITING) {
    throw new AppError('Cannot leave queue - status is not waiting', 400);
  }

  // Update status
  await prisma.queue.update({
    where: { id: queueId },
    data: { status: QueueStatus.CANCELLED },
  });

  // Update positions for people behind in queue
  await prisma.queue.updateMany({
    where: {
      restaurantId: queueEntry.restaurantId,
      status: QueueStatus.WAITING,
      queuePosition: { gt: queueEntry.queuePosition },
    },
    data: { queuePosition: { decrement: 1 } },
  });

  // Emit to restaurant and other customers in queue
  await emitToRestaurantManagement(getIO(), queueEntry.restaurantId, 'queue:updated', {
    action: 'customer-left',
    queueId,
  });

  emitToRestaurant(getIO(), queueEntry.restaurantId, 'queue:updated', {
    restaurantId: queueEntry.restaurantId,
  });

  // Broadcast live queue updates to remaining customers
  broadcastQueueUpdates(queueEntry.restaurantId).catch(err => 
    console.error('Error broadcasting queue updates:', err)
  );
};

// Create booking
export const createBooking = async (
  customerId: string,
  restaurantId: string,
  bookingDate: string,
  bookingTime: string,
  partySize: number,
  tablePreference?: string,
  specialRequests?: string
) => {
  // Check restaurant exists
  const restaurant = await prisma.restaurant.findUnique({
    where: { id: restaurantId },
  });

  if (!restaurant || !restaurant.isApproved || !restaurant.isActive) {
    throw new AppError('Restaurant not found', 404);
  }

  // Validate booking date (within 7 days only)
  const bDate = new Date(bookingDate);
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const sevenDaysFromNow = new Date(today);
  sevenDaysFromNow.setDate(today.getDate() + 7);

  if (bDate < today || bDate > sevenDaysFromNow) {
    throw new AppError('Bookings are only allowed within a 7-day window', 400);
  }

  // Validate working hours
  if (restaurant.openTime && restaurant.closeTime) {
    const [openH, openM] = restaurant.openTime.split(':').map(Number);
    const [closeH, closeM] = restaurant.closeTime.split(':').map(Number);
    const [bookH, bookM] = bookingTime.split(':').map(Number);

    const openTimeMinutes = openH * 60 + openM;
    const closeTimeMinutes = closeH * 60 + closeM;
    const bookingTimeMinutes = bookH * 60 + bookM;

    if (bookingTimeMinutes < openTimeMinutes || bookingTimeMinutes > closeTimeMinutes) {
      throw new AppError(`Restaurant is only open from ${restaurant.openTime} to ${restaurant.closeTime}`, 400);
    }
  }

  // Check if booking is in the past for today
  if (bDate.getTime() === today.getTime()) {
    const now = new Date();
    const [bookH, bookM] = bookingTime.split(':').map(Number);
    if (bookH < now.getHours() || (bookH === now.getHours() && bookM <= now.getMinutes())) {
      throw new AppError('Cannot book a table in the past', 400);
    }
  }

  // Generate confirmation code
  const confirmationCode = `QD${Date.now().toString(36).toUpperCase()}${Math.random()
    .toString(36)
    .substring(2, 6)
    .toUpperCase()}`;

  // Create booking
  const booking = await prisma.booking.create({
    data: {
      restaurantId,
      customerId,
      bookingDate: bDate,
      bookingTime: new Date(`1970-01-01T${bookingTime}:00`),
      partySize,
      tablePreference,
      specialRequests,
      confirmationCode,
    },
    include: {
      restaurant: {
        select: { name: true, address: true, phone: true },
      },
      customer: {
        select: { fullName: true, phone: true, whatsappNotifications: true },
      },
    },
  });

  // Combine booking date and time for WhatsApp notification
  const bookingDateTime = new Date(bDate);
  const [hours, minutes] = bookingTime.split(':').map(Number);
  bookingDateTime.setHours(hours, minutes, 0, 0);

  // Send WhatsApp booking confirmation if enabled
  if (booking.customer.whatsappNotifications && booking.customer.phone) {
    whatsappService.sendBookingConfirmation(booking.customer.phone, {
      customerName: booking.customer.fullName,
      restaurantName: booking.restaurant.name,
      restaurantAddress: booking.restaurant.address,
      dateTime: bookingDateTime,
      partySize,
      bookingId: booking.id,
    }).catch(err => console.error('Failed to send WhatsApp booking confirmation:', err));
  }

  // Emit to restaurant
  await emitToRestaurantManagement(getIO(), restaurantId, 'booking:new', {
    id: booking.id,
    bookingDate,
    bookingTime,
    partySize,
    confirmationCode,
  });

  return booking;
};

// Get customer bookings
export const getCustomerBookings = async (customerId: string) => {
  const bookings = await prisma.booking.findMany({
    where: { customerId },
    include: {
      restaurant: {
        select: {
          id: true,
          name: true,
          address: true,
          coverImage: true,
          phone: true,
        },
      },
      table: {
        select: { tableNumber: true, capacity: true },
      },
    },
    orderBy: { bookingDate: 'desc' },
  });

  // Map coverImage to imageUrl for frontend compatibility
  return bookings.map((booking: any) => ({
    ...booking,
    restaurant: {
      ...booking.restaurant,
      imageUrl: booking.restaurant.coverImage,
    },
  }));
};

// Cancel booking
export const cancelBooking = async (bookingId: string, customerId: string) => {
  const booking = await prisma.booking.findUnique({
    where: { id: bookingId },
  });

  if (!booking) {
    throw new AppError('Booking not found', 404);
  }

  if (booking.customerId !== customerId) {
    throw new AppError('Not authorized', 403);
  }

  if (booking.status === BookingStatus.CANCELLED) {
    throw new AppError('Booking is already cancelled', 400);
  }

  if (booking.status === BookingStatus.COMPLETED) {
    throw new AppError('Cannot cancel completed booking', 400);
  }

  await prisma.booking.update({
    where: { id: bookingId },
    data: { status: BookingStatus.CANCELLED },
  });

  // Emit to restaurant
  await emitToRestaurantManagement(getIO(), booking.restaurantId, 'booking:cancelled', {
    bookingId,
  });
};

// Create order (pre-order)
export const createOrder = async (
  customerId: string,
  restaurantId: string,
  orderType: OrderType,
  items: Array<{
    menuItemId: string;
    quantity: number;
    customizations?: any;
    notes?: string;
  }>,
  bookingId?: string,
  queueId?: string,
  specialInstructions?: string
) => {
  // Validate menu items and calculate total
  const uniqueMenuItemIds = [...new Set(items.map((i) => i.menuItemId))];
  const menuItems = await prisma.menuItem.findMany({
    where: { id: { in: uniqueMenuItemIds }, restaurantId, isAvailable: true },
  });

  if (menuItems.length !== uniqueMenuItemIds.length) {
    throw new AppError('Some menu items are not available', 400);
  }

  // Calculate totals
  let totalAmount = 0;
  const orderItems = items.map((item) => {
    const menuItem = menuItems.find((m: any) => m.id === item.menuItemId)!;
    const portionSize = parsePortionSizeFromCustomizations(item.customizations);
    const unitPrice = resolveOrderItemPrice(menuItem as any, portionSize);
    const itemTotal = unitPrice * item.quantity;
    totalAmount += itemTotal;

    return {
      menuItemId: item.menuItemId,
      quantity: item.quantity,
      priceAtOrder: unitPrice,
      customizations: normalizeOrderCustomizations(item.customizations, portionSize) as any,
      notes: item.notes,
    };
  });

  // Generate order number
  const orderNumber = `ORD${Date.now().toString(36).toUpperCase()}`;

  // Create order
  const order = await prisma.order.create({
    data: {
      orderNumber,
      restaurantId,
      customerId,
      bookingId,
      queueId,
      orderType,
      totalAmount,
      specialInstructions,
      items: {
        create: orderItems,
      },
    },
    include: {
      items: {
        include: {
          menuItem: {
            select: { name: true, price: true, preparationTime: true },
          },
        },
      },
      restaurant: {
        select: { name: true },
      },
    },
  });

  // Emit to restaurant management
  await emitToRestaurantManagement(getIO(), restaurantId, 'order:new', {
    id: order.id,
    orderNumber: order.orderNumber,
    orderType: order.orderType,
    items: order.items,
    totalAmount: order.totalAmount,
    specialInstructions: order.specialInstructions,
  });

  return order;
};

// Get order status
export const getOrderStatus = async (orderId: string, customerId: string) => {
  const order = await prisma.order.findUnique({
    where: { id: orderId },
    include: {
      items: {
        include: {
          menuItem: {
            select: { name: true, imageUrl: true },
          },
        },
      },
      restaurant: {
        select: { name: true, phone: true },
      },
      table: {
        select: { tableNumber: true },
      },
    },
  });

  if (!order) {
    throw new AppError('Order not found', 404);
  }

  if (order.customerId !== customerId) {
    throw new AppError('Not authorized', 403);
  }

  return order;
};

// Get customer order history
export const getOrderHistory = async (customerId: string) => {
  const orders = await prisma.order.findMany({
    where: { customerId },
    include: {
      restaurant: {
        select: { id: true, name: true, coverImage: true },
      },
      items: {
        include: {
          menuItem: {
            select: { name: true, imageUrl: true, preparationTime: true, dietaryTags: true },
          },
        },
      },
    },
    orderBy: { createdAt: 'desc' },
  });

  // Map coverImage to imageUrl for frontend compatibility
  return orders.map((order: any) => ({
    ...order,
    restaurant: {
      ...order.restaurant,
      imageUrl: order.restaurant.coverImage,
    },
  }));
};

// Get current bill for customer's active table
export const getCurrentBill = async (customerId: string, restaurantId: string) => {
  // Find customer's current table
  const table = await prisma.table.findFirst({
    where: {
      restaurantId,
      currentCustomerId: customerId,
      status: TableStatus.OCCUPIED,
    },
    include: {
      orders: {
        where: {
          customerId,
          status: {
            notIn: [OrderStatus.CANCELLED],
          },
        },
        include: {
          items: {
            include: {
              menuItem: {
                select: { name: true, price: true, imageUrl: true },
              },
            },
          },
        },
        orderBy: { createdAt: 'asc' },
      },
    },
  });

  if (!table) {
    throw new AppError('You are not currently seated at any table in this restaurant', 404);
  }

  // Calculate bill totals
  const subtotal = table.orders.reduce((sum, order) => sum + order.totalAmount, 0);
  const tax = subtotal * 0.08; // 8% tax
  const total = subtotal + tax;

  // Separate paid and unpaid orders
  const paidOrders = table.orders.filter(o => o.paymentStatus === PaymentStatus.PAID);
  const unpaidOrders = table.orders.filter(o => o.paymentStatus !== PaymentStatus.PAID);

  return {
    tableNumber: table.tableNumber,
    tableId: table.id,
    seatedAt: table.seatedAt,
    orders: table.orders,
    paidOrders,
    unpaidOrders,
    subtotal,
    tax,
    total,
    paymentStatus: unpaidOrders.length === 0 ? 'PAID' : 'PENDING',
  };
};

// Get completed bills/payment history
export const getCompletedBills = async (customerId: string) => {
  // Find all completed queue entries with their orders
  const completedSessions = await prisma.queue.findMany({
    where: {
      customerId,
      status: QueueStatus.COMPLETED,
    },
    include: {
      restaurant: {
        select: {
          id: true,
          name: true,
          coverImage: true,
          address: true,
        },
      },
      table: {
        select: {
          tableNumber: true,
        },
      },
      orders: {
        where: {
          status: OrderStatus.COMPLETED,
          paymentStatus: PaymentStatus.PAID,
        },
        include: {
          items: {
            include: {
              menuItem: {
                select: { name: true, price: true, imageUrl: true },
              },
            },
          },
        },
      },
    },
    orderBy: { completedAt: 'desc' },
  });

  return completedSessions.map((session) => {
    const subtotal = session.orders.reduce((sum, order) => sum + order.totalAmount, 0);
    const tax = subtotal * 0.08;
    const total = subtotal + tax;

    return {
      id: session.id,
      restaurant: session.restaurant,
      tableNumber: session.table?.tableNumber,
      seatedAt: session.seatedAt,
      completedAt: session.completedAt,
      orders: session.orders,
      subtotal,
      tax,
      total,
      paymentStatus: 'PAID',
    };
  });
};

// Broadcast live queue updates to all customers in a restaurant's queue
export const broadcastQueueUpdates = async (restaurantId: string) => {
  try {
    // Get all waiting customers in queue
    const queueEntries = await prisma.queue.findMany({
      where: {
        restaurantId,
        status: { in: [QueueStatus.WAITING, QueueStatus.CALLED] },
      },
      include: {
        restaurant: {
          select: { name: true, averageWaitTime: true },
        },
      },
      orderBy: { queuePosition: 'asc' },
    });

    // Get available tables count
    const availableTables = await prisma.table.count({
      where: {
        restaurantId,
        status: TableStatus.AVAILABLE,
      },
    });

    // Emit updates to each customer
    for (let i = 0; i < queueEntries.length; i++) {
      const entry = queueEntries[i];
      const peopleAhead = entry.queuePosition - 1;
      const estimatedWaitTime = peopleAhead * (entry.restaurant.averageWaitTime || 15);

      emitToUser(getIO(), entry.customerId, 'queue:live-update', {
        queueId: entry.id,
        currentPosition: entry.queuePosition,
        peopleAhead,
        totalInQueue: queueEntries.length,
        estimatedWaitTime,
        status: entry.status,
        availableTables,
        restaurantName: entry.restaurant.name,
        canLeave: entry.status === QueueStatus.WAITING,
        timestamp: new Date(),
      });
    }

    console.log(`[Queue] Broadcasted live updates to ${queueEntries.length} customers in restaurant ${restaurantId}`);
  } catch (error) {
    console.error('[Queue] Error broadcasting queue updates:', error);
  }
};
