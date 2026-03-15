import { Router } from 'express';
import { authenticate, authorize, AuthRequest } from '../middleware/auth';
import { prisma } from '../lib/prisma';
import { getIO } from '../lib/socket';
import { Response, NextFunction } from 'express';
import { emitToUser, emitToAdmin } from '../socket';

const router = Router();

// All routes require admin authentication
router.use(authenticate);
router.use(authorize('ADMIN'));

// Get dashboard analytics
router.get('/dashboard', async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const [
      totalRestaurants,
      pendingRestaurants,
      totalCustomers,
      todayBookings,
      todayOrders,
      todayRevenue,
      activeQueueEntries,
    ] = await Promise.all([
      prisma.restaurant.count({ where: { isActive: true } }),
      prisma.restaurant.count({ where: { isApproved: false } }),
      prisma.user.count({ where: { role: 'CUSTOMER', isActive: true } }),
      prisma.booking.count({ where: { createdAt: { gte: today } } }),
      prisma.order.count({ where: { createdAt: { gte: today } } }),
      prisma.order.aggregate({
        where: { createdAt: { gte: today }, status: 'COMPLETED' },
        _sum: { totalAmount: true },
      }),
      prisma.queue.count({ where: { status: 'WAITING' } }),
    ]);

    res.json({
      success: true,
      data: {
        totalRestaurants,
        pendingRestaurants,
        totalCustomers,
        todayBookings,
        todayOrders,
        todayRevenue: todayRevenue._sum.totalAmount || 0,
        activeQueueEntries,
      },
    });
  } catch (error) {
    next(error);
  }
});

// Get all restaurants
router.get('/restaurants', async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const { status, search } = req.query;

    const restaurants = await prisma.restaurant.findMany({
      where: {
        ...(status === 'pending' && { isApproved: false }),
        ...(status === 'approved' && { isApproved: true }),
        ...(search && {
          OR: [
            { name: { contains: search as string, mode: 'insensitive' } },
            { address: { contains: search as string, mode: 'insensitive' } },
          ],
        }),
      },
      include: {
        owner: {
          select: { fullName: true, email: true, phone: true },
        },
        _count: {
          select: { tables: true, orders: true, bookings: true },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    res.json({ success: true, data: restaurants });
  } catch (error) {
    next(error);
  }
});

// Approve restaurant
router.put('/restaurants/:id/approve', async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const { id } = req.params;

    const restaurant = await prisma.restaurant.update({
      where: { id },
      data: { isApproved: true },
      include: {
        owner: { select: { id: true, fullName: true, email: true } },
      },
    });

    // Notify restaurant owner
    emitToUser(getIO(), restaurant.ownerId, 'restaurant-approved', {
      restaurantId: id,
      restaurantName: restaurant.name,
      message: 'Congratulations! Your restaurant has been approved and is now live.',
    });

    // Create notification
    await prisma.notification.create({
      data: {
        userId: restaurant.ownerId,
        type: 'restaurant_approved',
        title: 'Restaurant Approved!',
        message: `Your restaurant "${restaurant.name}" has been approved and is now visible to customers.`,
        relatedEntityType: 'restaurant',
        relatedEntityId: id,
      },
    });

    res.json({ success: true, data: restaurant });
  } catch (error) {
    next(error);
  }
});

// Reject restaurant
router.put('/restaurants/:id/reject', async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const { id } = req.params;
    const { reason } = req.body;

    const restaurant = await prisma.restaurant.findUnique({
      where: { id },
    });

    if (!restaurant) {
      return res.status(404).json({ success: false, message: 'Restaurant not found' });
    }

    // Mark restaurant as rejected: isApproved=false, isActive=false, store reason
    const updatedRestaurant = await prisma.restaurant.update({
      where: { id },
      data: {
        isApproved: false,
        isActive: false,
        rejectionReason: reason || 'Your registration was not approved by the admin.',
      },
    });

    // Notify owner via socket
    emitToUser(getIO(), restaurant.ownerId, 'restaurant-rejected', {
      restaurantId: id,
      restaurantName: restaurant.name,
      reason,
      message: 'Your restaurant registration was not approved.',
    });

    // Create in-app notification
    await prisma.notification.create({
      data: {
        userId: restaurant.ownerId,
        type: 'restaurant_rejected',
        title: 'Restaurant Registration Not Approved',
        message: reason || 'Your restaurant registration was not approved. Please contact support for more information.',
        relatedEntityType: 'restaurant',
        relatedEntityId: id,
      },
    });

    res.json({ success: true, data: updatedRestaurant, message: 'Restaurant rejected' });
  } catch (error) {
    next(error);
  }
});

// Suspend restaurant
router.put('/restaurants/:id/suspend', async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const { id } = req.params;
    const { reason } = req.body;

    const restaurant = await prisma.restaurant.update({
      where: { id },
      data: { isActive: false },
    });

    // Notify owner
    emitToUser(getIO(), restaurant.ownerId, 'restaurant-suspended', {
      restaurantId: id,
      reason,
      message: 'Your restaurant has been suspended.',
    });

    res.json({ success: true, data: restaurant });
  } catch (error) {
    next(error);
  }
});

// Reactivate a suspended (approved) restaurant
router.put('/restaurants/:id/reactivate', async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const { id } = req.params;

    const restaurant = await prisma.restaurant.update({
      where: { id },
      data: { isActive: true },
    });

    emitToUser(getIO(), restaurant.ownerId, 'restaurant-reactivated', {
      restaurantId: id,
      message: 'Your restaurant has been reactivated and is now live again.',
    });

    await prisma.notification.create({
      data: {
        userId: restaurant.ownerId,
        type: 'restaurant_reactivated',
        title: 'Restaurant Reactivated',
        message: `Your restaurant "${restaurant.name}" has been reactivated and is now visible to customers.`,
        relatedEntityType: 'restaurant',
        relatedEntityId: id,
      },
    });

    res.json({ success: true, data: restaurant });
  } catch (error) {
    next(error);
  }
});

// Delete restaurant
router.delete('/restaurants/:id', async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const { id } = req.params;

    const restaurant = await prisma.restaurant.findUnique({
      where: { id },
      select: { id: true, name: true, ownerId: true },
    });

    if (!restaurant) {
      return res.status(404).json({ success: false, message: 'Restaurant not found' });
    }

    // Delete all related data first (cascade delete)
    await prisma.$transaction([
      // Delete orders
      prisma.order.deleteMany({ where: { restaurantId: id } }),
      // Delete bookings
      prisma.booking.deleteMany({ where: { restaurantId: id } }),
      // Delete queue entries
      prisma.queue.deleteMany({ where: { restaurantId: id } }),
      // Delete tables
      prisma.table.deleteMany({ where: { restaurantId: id } }),
      // Delete menu items
      prisma.menuItem.deleteMany({ where: { restaurantId: id } }),
      // Delete notifications related to this restaurant
      prisma.notification.deleteMany({ where: { relatedEntityId: id, relatedEntityType: 'restaurant' } }),
      // Finally delete the restaurant
      prisma.restaurant.delete({ where: { id } }),
    ]);

    // Notify restaurant owner
    emitToUser(getIO(), restaurant.ownerId, 'restaurant-deleted', {
      restaurantId: id,
      restaurantName: restaurant.name,
      message: 'Your restaurant has been permanently deleted by the administrator.',
    });

    res.json({ 
      success: true, 
      message: `Restaurant "${restaurant.name}" and all related data has been permanently deleted.` 
    });
  } catch (error) {
    next(error);
  }
});

// Get all customers
router.get('/customers', async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const { search } = req.query;

    const customers = await prisma.user.findMany({
      where: {
        role: 'CUSTOMER',
        ...(search && {
          OR: [
            { fullName: { contains: search as string, mode: 'insensitive' } },
            { email: { contains: search as string, mode: 'insensitive' } },
            { phone: { contains: search as string, mode: 'insensitive' } },
          ],
        }),
      },
      select: {
        id: true,
        fullName: true,
        email: true,
        phone: true,
        isActive: true,
        createdAt: true,
        _count: {
          select: { bookings: true, orders: true },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    res.json({ success: true, data: customers });
  } catch (error) {
    next(error);
  }
});

// Get all bookings
router.get('/bookings', async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const { date, restaurantId, status } = req.query;

    const bookings = await prisma.booking.findMany({
      where: {
        ...(date && { bookingDate: new Date(date as string) }),
        ...(restaurantId && { restaurantId: restaurantId as string }),
        ...(status && { status: status as any }),
      },
      include: {
        restaurant: { select: { name: true } },
        customer: { select: { fullName: true, phone: true } },
        table: { select: { tableNumber: true } },
      },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });

    res.json({ success: true, data: bookings });
  } catch (error) {
    next(error);
  }
});

// Get all orders
router.get('/orders', async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const { restaurantId, status, date } = req.query;
    const targetDate = date ? new Date(date as string) : new Date();
    targetDate.setHours(0, 0, 0, 0);
    const nextDay = new Date(targetDate);
    nextDay.setDate(nextDay.getDate() + 1);

    const orders = await prisma.order.findMany({
      where: {
        ...(restaurantId && { restaurantId: restaurantId as string }),
        ...(status && { status: status as any }),
        createdAt: { gte: targetDate, lt: nextDay },
      },
      include: {
        restaurant: { select: { name: true } },
        customer: { select: { fullName: true } },
        items: { include: { menuItem: { select: { name: true } } } },
      },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });

    res.json({ success: true, data: orders });
  } catch (error) {
    next(error);
  }
});

// Revenue analytics
router.get('/analytics/revenue', async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const { from, to } = req.query;
    const startDate = from ? new Date(from as string) : new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    const endDate = to ? new Date(to as string) : new Date();

    const revenue = await prisma.order.groupBy({
      by: ['createdAt'],
      where: {
        status: 'COMPLETED',
        createdAt: { gte: startDate, lte: endDate },
      },
      _sum: { totalAmount: true },
      _count: true,
    });

    res.json({ success: true, data: revenue });
  } catch (error) {
    next(error);
  }
});

// Booking analytics
router.get('/analytics/bookings', async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);

    const [total, byStatus, byRestaurant] = await Promise.all([
      prisma.booking.count({ where: { createdAt: { gte: thirtyDaysAgo } } }),
      prisma.booking.groupBy({
        by: ['status'],
        where: { createdAt: { gte: thirtyDaysAgo } },
        _count: true,
      }),
      prisma.booking.groupBy({
        by: ['restaurantId'],
        where: { createdAt: { gte: thirtyDaysAgo } },
        _count: true,
        orderBy: { _count: { restaurantId: 'desc' } },
        take: 10,
      }),
    ]);

    res.json({
      success: true,
      data: { total, byStatus, byRestaurant },
    });
  } catch (error) {
    next(error);
  }
});

// Queue analytics
router.get('/analytics/queue', async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const activeQueues = await prisma.queue.groupBy({
      by: ['restaurantId'],
      where: { status: 'WAITING' },
      _count: true,
      _avg: { estimatedWaitTime: true },
    });

    const queueStats = await prisma.queue.aggregate({
      where: { status: 'WAITING' },
      _avg: { estimatedWaitTime: true },
      _count: true,
    });

    res.json({
      success: true,
      data: {
        totalInQueue: queueStats._count,
        avgWaitTime: queueStats._avg.estimatedWaitTime,
        byRestaurant: activeQueues,
      },
    });
  } catch (error) {
    next(error);
  }
});

export default router;
