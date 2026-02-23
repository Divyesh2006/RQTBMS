import { Request, Response, NextFunction } from 'express';
import { AuthRequest } from '../middleware/auth';
import * as restaurantService from '../services/restaurant.service';
import { getWaitTimeAccuracyMetrics } from '../services/waittime.ai.service';
import { prisma } from '../lib/prisma';
import { seatingOptimizerService } from '../services/ai/seating-optimizer.service';
import { retentionService } from '../services/ai/retention.service';
import { TableStatus } from '@prisma/client';

// Get restaurant profile
export const getRestaurantProfile = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    const { restaurantId } = req.params;
    const restaurant = await prisma.restaurant.findUnique({
      where: { id: restaurantId },
      include: {
        tables: true,
        menuCategories: {
          include: { items: true },
        },
      },
    });

    if (!restaurant) {
      return res.status(404).json({ success: false, message: 'Restaurant not found' });
    }

    res.json({ success: true, data: restaurant });
  } catch (error) {
    next(error);
  }
};

// Update restaurant profile
export const updateRestaurantProfile = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    const { restaurantId } = req.params;
    const restaurant = await restaurantService.updateRestaurantProfile(
      restaurantId,
      req.user!.userId,
      req.body
    );
    res.json({ success: true, data: restaurant });
  } catch (error) {
    next(error);
  }
};

// Get dashboard stats
export const getDashboardStats = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    const { restaurantId } = req.params;
    const stats = await restaurantService.getDashboardStats(restaurantId);
    res.json({ success: true, data: stats });
  } catch (error) {
    next(error);
  }
};

// ==================== TABLE MANAGEMENT ====================

export const createTable = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    const { restaurantId } = req.params;
    const table = await restaurantService.createTable(
      restaurantId,
      req.user!.userId,
      req.body
    );
    res.status(201).json({ success: true, data: table });
  } catch (error) {
    next(error);
  }
};

export const getTables = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    const { restaurantId } = req.params;
    const tables = await restaurantService.getTables(restaurantId);
    res.json({ success: true, data: tables });
  } catch (error) {
    next(error);
  }
};

export const updateTable = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    const { tableId } = req.params;
    const table = await restaurantService.updateTable(
      tableId,
      req.user!.userId,
      req.body
    );
    res.json({ success: true, data: table });
  } catch (error) {
    next(error);
  }
};

export const deleteTable = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    const { tableId } = req.params;
    await restaurantService.deleteTable(tableId, req.user!.userId);
    res.json({ success: true, message: 'Table deleted' });
  } catch (error) {
    next(error);
  }
};

export const updateTableStatus = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    const { tableId } = req.params;
    const { status, customerId } = req.body;
    const table = await restaurantService.updateTableStatus(tableId, status, customerId);

    // AI Feature 3: Seating Optimizer & Feature 1: Retention AI
    if (status === TableStatus.AVAILABLE) {
      // Check for at-risk customers when a table opens up
      retentionService.checkAtRiskCustomers(table.restaurantId).catch(console.error);

      // Get optimal next seating suggestion (in a real app, this would be pushed via WebSocket)
      // For now we log it or attach to response if needed
      console.log(`🤖 AI Seating Suggestion for Table ${table.tableNumber} triggered.`);
    }

    res.json({ success: true, data: table });
  } catch (error) {
    next(error);
  }
};

// ==================== MENU MANAGEMENT ====================

export const createMenuCategory = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    const { restaurantId } = req.params;
    const category = await restaurantService.createMenuCategory(
      restaurantId,
      req.user!.userId,
      req.body
    );
    res.status(201).json({ success: true, data: category });
  } catch (error) {
    next(error);
  }
};

export const createMenuItem = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    const { restaurantId } = req.params;
    const item = await restaurantService.createMenuItem(
      restaurantId,
      req.user!.userId,
      req.body
    );
    res.status(201).json({ success: true, data: item });
  } catch (error) {
    next(error);
  }
};

export const updateMenuItem = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    const { itemId } = req.params;
    const item = await restaurantService.updateMenuItem(
      itemId,
      req.user!.userId,
      req.body
    );
    res.json({ success: true, data: item });
  } catch (error) {
    next(error);
  }
};

export const deleteMenuItem = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    const { itemId } = req.params;
    await restaurantService.deleteMenuItem(itemId, req.user!.userId);
    res.json({ success: true, message: 'Menu item deleted' });
  } catch (error) {
    next(error);
  }
};

export const toggleItemAvailability = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    const { itemId } = req.params;
    const item = await restaurantService.toggleItemAvailability(
      itemId,
      req.user!.userId
    );
    res.json({ success: true, data: item });
  } catch (error) {
    next(error);
  }
};

export const getMenu = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    const { restaurantId } = req.params;
    const menu = await restaurantService.getMenu(restaurantId);
    res.json({ success: true, data: menu });
  } catch (error) {
    next(error);
  }
};

// ==================== QUEUE MANAGEMENT ====================

export const getQueue = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    const { restaurantId } = req.params;
    const queue = await restaurantService.getQueue(restaurantId);
    res.json({ success: true, data: queue });
  } catch (error) {
    next(error);
  }
};

export const addWalkIn = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    const { restaurantId } = req.params;
    const { name, phone, partySize, specialRequests } = req.body;
    // Walk-in guests don't have accounts; use the manager's userId as placeholder
    const managerId = req.user!.userId;
    const lastInQueue = await prisma.queue.findFirst({
      where: { restaurantId, status: 'WAITING' },
      orderBy: { queuePosition: 'desc' },
    });
    const queuePosition = (lastInQueue?.queuePosition || 0) + 1;
    const guestNote = `Walk-in: ${name}${phone ? ` (${phone})` : ''}${specialRequests ? ` - ${specialRequests}` : ''}`;
    const queueEntry = await prisma.queue.create({
      data: {
        restaurantId,
        customerId: managerId,
        queuePosition,
        partySize: partySize || 1,
        specialRequests: guestNote,
        status: 'WAITING',
        join_channel: 'WALK_IN',
        estimatedWaitTime: queuePosition * 15,
      },
    });
    res.status(201).json({ success: true, data: queueEntry });
  } catch (error) {
    next(error);
  }
};

export const callCustomer = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    const { queueId } = req.params;
    const queueEntry = await restaurantService.callCustomer(queueId);
    res.json({ success: true, data: queueEntry });
  } catch (error) {
    next(error);
  }
};

export const notifyQueueGuest = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    const { queueId } = req.params;
    // For now, Notify is an alias for Call which triggers the same notification logic
    const queueEntry = await restaurantService.callCustomer(queueId);
    res.json({ success: true, data: queueEntry });
  } catch (error) {
    next(error);
  }
};

export const seatCustomer = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    const { queueId } = req.params;
    const { tableId } = req.body;
    const result = await restaurantService.seatCustomer(queueId, tableId);
    res.json({ success: true, data: result });
  } catch (error) {
    next(error);
  }
};

export const removeFromQueue = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    const { queueId } = req.params;
    await restaurantService.removeFromQueue(queueId);
    res.json({ success: true, message: 'Removed from queue' });
  } catch (error) {
    next(error);
  }
};

// ==================== BOOKING MANAGEMENT ====================

export const getBookings = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    const { restaurantId } = req.params;
    const { date, status } = req.query;
    const bookings = await restaurantService.getBookings(restaurantId, {
      date: date as string,
      status: status as any,
    });
    res.json({ success: true, data: bookings });
  } catch (error) {
    next(error);
  }
};

export const updateBookingStatus = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    const { bookingId } = req.params;
    const { status, tableId, reason } = req.body;
    let booking;
    if (status === 'CONFIRMED') {
      booking = await restaurantService.confirmBooking(bookingId, tableId);
    } else if (status === 'CANCELLED') {
      booking = await restaurantService.rejectBooking(bookingId, reason);
    } else {
      booking = await prisma.booking.update({
        where: { id: bookingId },
        data: { status },
      });
    }
    res.json({ success: true, data: booking });
  } catch (error) {
    next(error);
  }
};

export const confirmBooking = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    const { bookingId } = req.params;
    const { tableId } = req.body;
    const booking = await restaurantService.confirmBooking(bookingId, tableId);
    res.json({ success: true, data: booking });
  } catch (error) {
    next(error);
  }
};

export const rejectBooking = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    const { bookingId } = req.params;
    const { reason } = req.body;
    const booking = await restaurantService.rejectBooking(bookingId, reason);
    res.json({ success: true, data: booking });
  } catch (error) {
    next(error);
  }
};

// ==================== ORDER MANAGEMENT ====================

export const getOrders = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    const { restaurantId } = req.params;
    const { status, tableId } = req.query;
    const orders = await restaurantService.getOrders(restaurantId, {
      status: status as any,
      tableId: tableId as string,
    });
    res.json({ success: true, data: orders });
  } catch (error) {
    next(error);
  }
};

export const updateOrderStatus = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    const { orderId } = req.params;
    const { status } = req.body;
    const order = await restaurantService.updateOrderStatus(orderId, status);
    res.json({ success: true, data: order });
  } catch (error) {
    next(error);
  }
};

export const sendOrderToKitchen = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    const { orderId } = req.params;
    const order = await restaurantService.sendOrderToKitchen(orderId);
    res.json({ success: true, data: order });
  } catch (error) {
    next(error);
  }
};

export const createOrder = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    const { restaurantId } = req.params;
    const { tableId, items } = req.body;
    const order = await restaurantService.createOrder(restaurantId, tableId, items, req.user!.userId);
    res.json({ success: true, data: order });
  } catch (error) {
    next(error);
  }
};

export const generateTableBill = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    const { restaurantId, tableId } = req.params;
    const bill = await restaurantService.generateTableBill(restaurantId, tableId);
    res.json({ success: true, data: bill });
  } catch (error) {
    next(error);
  }
};

// ==================== ANALYTICS ====================

export const getAnalytics = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    const { restaurantId } = req.params;
    const analytics = await restaurantService.getAnalytics(restaurantId);
    res.json({ success: true, data: analytics });
  } catch (error) {
    next(error);
  }
};

// Get AI wait time accuracy metrics
export const getWaitTimeAnalytics = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    const { restaurantId } = req.params;
    const metrics = await getWaitTimeAccuracyMetrics(restaurantId);
    res.json({
      success: true,
      data: metrics,
      message: 'AI wait time prediction metrics'
    });
  } catch (error) {
    next(error);
  }
};
// ==================== SETTINGS MANAGEMENT ====================

export const getSettings = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    const { restaurantId } = req.params;
    const restaurant = await prisma.restaurant.findUnique({
      where: { id: restaurantId },
    });

    if (!restaurant) {
      return res.status(404).json({ success: false, message: 'Restaurant not found' });
    }

    res.json({ success: true, data: restaurant });
  } catch (error) {
    next(error);
  }
};

export const updateSettings = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    const { restaurantId } = req.params;
    const restaurant = await restaurantService.updateRestaurantProfile(
      restaurantId,
      req.user!.userId,
      req.body
    );
    res.json({ success: true, data: restaurant });
  } catch (error) {
    next(error);
  }
};
