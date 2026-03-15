import { Router } from 'express';
import * as restaurantController from '../controllers/restaurant.controller';
import { authenticate, authorize, requireApprovedRestaurant } from '../middleware/auth';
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
router.use(authorize('RESTAURANT_OWNER', 'MANAGER', 'KITCHEN_STAFF', 'ADMIN'));
router.use(requireApprovedRestaurant);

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

// Walk-in customer seating
router.post('/:restaurantId/walk-in-customer', restaurantController.createWalkInCustomer);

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
router.post('/:restaurantId/queue/walk-in', restaurantController.addWalkIn);
router.post('/:restaurantId/queue/:queueId/notify', restaurantController.notifyQueueGuest);
router.put('/:restaurantId/queue/:queueId/call', restaurantController.callCustomer);
router.post('/:restaurantId/queue/:queueId/seat', restaurantController.seatCustomer);
router.delete('/:restaurantId/queue/:queueId', restaurantController.removeFromQueue);

// Booking management
router.get('/:restaurantId/bookings', restaurantController.getBookings);
router.put('/:restaurantId/bookings/:bookingId/status', restaurantController.updateBookingStatus);
router.put('/:restaurantId/bookings/:bookingId/confirm', restaurantController.confirmBooking);
router.put('/:restaurantId/bookings/:bookingId/reject', restaurantController.rejectBooking);

// Order management
router.get('/:restaurantId/orders', restaurantController.getOrders);
router.post('/:restaurantId/orders', restaurantController.createOrder);
router.post('/:restaurantId/tables/:tableId/bill', restaurantController.generateTableBill);
router.put(
  '/:restaurantId/orders/:orderId/status',
  validate(updateOrderStatusSchema),
  restaurantController.updateOrderStatus
);
router.put(
  '/:restaurantId/orders/:orderId/items/:itemId/status',
  restaurantController.updateOrderItemStatus
);
router.post('/:restaurantId/orders/:orderId/kitchen', restaurantController.sendOrderToKitchen);

// Analytics
router.get('/:restaurantId/analytics', restaurantController.getAnalytics);
router.get('/:restaurantId/analytics/waittime', restaurantController.getWaitTimeAnalytics);

// Settings
router.get('/:restaurantId/settings', restaurantController.getSettings);
router.put('/:restaurantId/settings', restaurantController.updateSettings);

export default router;
