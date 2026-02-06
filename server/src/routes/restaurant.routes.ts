import { Router } from 'express';
import * as restaurantController from '../controllers/restaurant.controller';
import { authenticate, authorize } from '../middleware/auth';
import { validate } from '../validators/validate';
import {
  createTableSchema,
  createMenuCategorySchema,
  createMenuItemSchema,
  updateTableStatusSchema,
  updateOrderStatusSchema,
} from '../validators/schemas';

const router = Router();

// All routes require authentication
router.use(authenticate);
router.use(authorize('RESTAURANT_OWNER', 'MANAGER', 'ADMIN'));

// Restaurant profile
router.get('/:restaurantId', restaurantController.getRestaurantProfile);
router.put('/:restaurantId', restaurantController.updateRestaurantProfile);

// Dashboard stats
router.get('/:restaurantId/stats', restaurantController.getDashboardStats);

// Table management
router.post('/:restaurantId/tables', validate(createTableSchema), restaurantController.createTable);
router.get('/:restaurantId/tables', restaurantController.getTables);
router.put('/:restaurantId/tables/:tableId', restaurantController.updateTable);
router.delete('/:restaurantId/tables/:tableId', restaurantController.deleteTable);
router.put(
  '/tables/:tableId/status',
  validate(updateTableStatusSchema),
  restaurantController.updateTableStatus
);

// Menu management
router.get('/:restaurantId/menu', restaurantController.getMenu);
router.post(
  '/:restaurantId/menu/categories',
  validate(createMenuCategorySchema),
  restaurantController.createMenuCategory
);
router.post(
  '/:restaurantId/menu/items',
  validate(createMenuItemSchema),
  restaurantController.createMenuItem
);
router.put('/:restaurantId/menu/items/:itemId', restaurantController.updateMenuItem);
router.delete('/:restaurantId/menu/items/:itemId', restaurantController.deleteMenuItem);
router.put('/:restaurantId/menu/items/:itemId/availability', restaurantController.toggleItemAvailability);

// Queue management
router.get('/:restaurantId/queue', restaurantController.getQueue);
router.put('/queue/:queueId/call', restaurantController.callCustomer);
router.put('/queue/:queueId/seat', restaurantController.seatCustomer);
router.delete('/queue/:queueId', restaurantController.removeFromQueue);

// Booking management
router.get('/:restaurantId/bookings', restaurantController.getBookings);
router.put('/bookings/:bookingId/confirm', restaurantController.confirmBooking);
router.put('/bookings/:bookingId/reject', restaurantController.rejectBooking);

// Order management
router.get('/:restaurantId/orders', restaurantController.getOrders);
router.put(
  '/orders/:orderId/status',
  validate(updateOrderStatusSchema),
  restaurantController.updateOrderStatus
);
router.post('/orders/:orderId/kitchen', restaurantController.sendOrderToKitchen);

// Analytics
router.get('/:restaurantId/analytics', restaurantController.getAnalytics);

export default router;
