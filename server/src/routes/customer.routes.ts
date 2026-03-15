import { Router } from 'express';
import * as customerController from '../controllers/customer.controller';
import { authenticate } from '../middleware/auth';
import { validate } from '../validators/validate';
import {
  joinQueueSchema,
  createBookingSchema,
  createOrderSchema,
} from '../validators/schemas';

const router = Router();

// Public routes (no authentication required)
router.get('/restaurants', customerController.getNearbyRestaurants);
router.get('/restaurants/:id', customerController.getRestaurantDetails);
router.get('/restaurants/:id/tables', customerController.getLiveTableStatus);
router.get('/restaurants/:id/menu', customerController.getRestaurantMenu);

// Protected routes (authentication required)
router.use(authenticate);

// Recommendations
router.get('/recommendations', customerController.getMenuRecommendations);

// Queue
router.post('/queue/join', validate(joinQueueSchema), customerController.joinQueue);
router.get('/queue/my-status', customerController.getMyQueueStatus);
router.get('/queue/:id', customerController.getQueueStatus);
router.delete('/queue/:id', customerController.leaveQueue);

// Bookings
router.post('/bookings', validate(createBookingSchema), customerController.createBooking);
router.get('/bookings', customerController.getBookings);
router.delete('/bookings/:id', customerController.cancelBooking);

// Orders
router.post('/orders', validate(createOrderSchema), customerController.createOrder);
router.get('/orders', customerController.getOrderHistory);
router.get('/orders/:id', customerController.getOrderStatus);

// Bill
router.get('/restaurants/:restaurantId/bill', customerController.getCurrentBill);
router.get('/bills', customerController.getCompletedBills);

// Notification Preferences
router.get('/notifications/preferences', customerController.getNotificationPreferences);
router.patch('/notifications/preferences', customerController.updateNotificationPreferences);
router.post('/notifications/test-whatsapp', customerController.testWhatsAppConnection);

export default router;
