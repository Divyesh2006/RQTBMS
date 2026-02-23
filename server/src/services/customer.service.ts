import { prisma } from '../lib/prisma';
import { getIO } from '../lib/socket';
import { AppError } from '../middleware/errorHandler';
import { BookingStatus, QueueStatus, OrderType, OrderStatus } from '@prisma/client';
import { emitToRestaurantManagement, emitToUser, emitToRestaurant } from '../socket';
import { v4 as uuidv4 } from 'uuid';
import { calculateEstimatedWaitTime } from './waittime.ai.service';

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
  // Check if customer is already in queue for this restaurant
  const existingQueue = await prisma.queue.findFirst({
    where: {
      customerId,
      restaurantId,
      status: QueueStatus.WAITING,
    },
  });

  if (existingQueue) {
    throw new AppError('You are already in the queue for this restaurant', 400);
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
        select: { name: true },
      },
      customer: {
        select: { fullName: true, phone: true },
      },
    },
  });

  // Emit real-time event to restaurant management
  await emitToRestaurantManagement(getIO(), restaurantId, 'queue:updated', {
    action: 'new-entry',
    queueId: queueEntry.id,
    customerName: queueEntry.customer.fullName,
    partySize,
    queuePosition,
  });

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
    },
  });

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
  const menuItemIds = items.map((i) => i.menuItemId);
  const menuItems = await prisma.menuItem.findMany({
    where: { id: { in: menuItemIds }, restaurantId, isAvailable: true },
  });

  if (menuItems.length !== menuItemIds.length) {
    throw new AppError('Some menu items are not available', 400);
  }

  // Calculate totals
  let totalAmount = 0;
  const orderItems = items.map((item) => {
    const menuItem = menuItems.find((m: any) => m.id === item.menuItemId)!;
    const itemTotal = menuItem.price * item.quantity;
    totalAmount += itemTotal;
    return {
      menuItemId: item.menuItemId,
      quantity: item.quantity,
      priceAtOrder: menuItem.price,
      customizations: item.customizations,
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
            select: { name: true },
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
