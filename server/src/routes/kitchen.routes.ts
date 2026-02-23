import { Router } from 'express';
import { authenticate, authorize, AuthRequest } from '../middleware/auth';
import { prisma } from '../lib/prisma';
import { getIO } from '../lib/socket';
import { OrderStatus } from '@prisma/client';
import { emitToUser, emitToRestaurantManagement } from '../socket';
import { Response, NextFunction } from 'express';

const router = Router();

// All routes require authentication as kitchen staff
router.use(authenticate);
router.use(authorize('KITCHEN_STAFF', 'MANAGER', 'RESTAURANT_OWNER'));

// Get pending orders for kitchen
router.get('/orders', async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    // Get user's kitchen restaurant
    const user = await prisma.user.findUnique({
      where: { id: req.user!.userId },
      select: { kitchenRestaurantId: true, managedRestaurantId: true },
    });

    const restaurantId = user?.kitchenRestaurantId || user?.managedRestaurantId;

    if (!restaurantId) {
      return res.status(403).json({
        success: false,
        message: 'No restaurant assigned',
      });
    }

    const orders = await prisma.order.findMany({
      where: {
        restaurantId,
        status: { in: [OrderStatus.CONFIRMED, OrderStatus.PREPARING] },
      },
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
        table: {
          select: { tableNumber: true },
        },
        customer: {
          select: { fullName: true },
        },
      },
      orderBy: { createdAt: 'asc' },
    });

    res.json({ success: true, data: orders });
  } catch (error) {
    next(error);
  }
});

// Mark order as preparing
router.put('/orders/:orderId/preparing', async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const { orderId } = req.params;

    const order = await prisma.order.update({
      where: { id: orderId },
      data: { status: OrderStatus.PREPARING },
      include: {
        restaurant: { select: { id: true } },
      },
    });

    // Notify customer
    emitToUser(getIO(), order.customerId, 'order-status-updated', {
      orderId,
      orderNumber: order.orderNumber,
      status: OrderStatus.PREPARING,
      message: 'Your order is being prepared!',
    });

    // Update restaurant dashboard
    emitToRestaurantManagement(getIO(), order.restaurantId, 'order-status-updated', {
      orderId,
      status: OrderStatus.PREPARING,
    });

    res.json({ success: true, data: order });
  } catch (error) {
    next(error);
  }
});

// Mark order as ready
router.put('/orders/:orderId/ready', async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const { orderId } = req.params;

    const order = await prisma.order.update({
      where: { id: orderId },
      data: {
        status: OrderStatus.READY,
        preparedAt: new Date(),
      },
      include: {
        table: { select: { tableNumber: true } },
      },
    });

    // Notify customer
    emitToUser(getIO(), order.customerId, 'order-status-updated', {
      orderId,
      orderNumber: order.orderNumber,
      status: OrderStatus.READY,
      message: 'Your order is ready!',
    });

    // Alert restaurant manager
    emitToRestaurantManagement(getIO(), order.restaurantId, 'order-ready', {
      orderId,
      orderNumber: order.orderNumber,
      tableNumber: order.table?.tableNumber,
      message: `Order ${order.orderNumber} is ready to serve!`,
    });

    res.json({ success: true, data: order });
  } catch (error) {
    next(error);
  }
});

export default router;
