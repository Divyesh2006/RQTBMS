import { Router } from 'express';
import * as authController from '../controllers/auth.controller';
import { authenticate } from '../middleware/auth';
import { validate } from '../validators/validate';
import {
  registerCustomerSchema,
  registerRestaurantSchema,
  loginSchema,
  refreshTokenSchema,
} from '../validators/schemas';

const router = Router();

// Public routes
router.post(
  '/register/customer',
  validate(registerCustomerSchema),
  authController.registerCustomer
);

router.post(
  '/register/restaurant',
  validate(registerRestaurantSchema),
  authController.registerRestaurant
);

router.post('/login', validate(loginSchema), authController.login);

router.post(
  '/refresh-token',
  validate(refreshTokenSchema),
  authController.refreshToken
);

// Protected routes
router.post('/logout', authenticate, authController.logout);
router.get('/me', authenticate, authController.getCurrentUser);

export default router;
