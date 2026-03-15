import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { prisma } from '../lib/prisma';
import { AppError } from './errorHandler';
import { UserRole } from '@prisma/client';

export interface JwtPayload {
  userId: string;
  email: string;
  role: UserRole;
  jti?: string;
  managedRestaurantId?: string | null;
  kitchenRestaurantId?: string | null;
}

export interface AuthRequest extends Request {
  user?: JwtPayload;
}

export const authenticate = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      throw new AppError('No token provided', 401);
    }

    const token = authHeader.split(' ')[1];
    const decoded = jwt.verify(
      token,
      process.env.JWT_SECRET || 'secret'
    ) as JwtPayload;

    // Verify user still exists and is active
    const user = await prisma.user.findUnique({
      where: { id: decoded.userId },
      select: {
        id: true,
        isActive: true,
        managedRestaurantId: true,
        kitchenRestaurantId: true
      },
    });

    if (!user || !user.isActive) {
      throw new AppError('User not found or inactive', 401);
    }

    req.user = {
      ...decoded,
      managedRestaurantId: user.managedRestaurantId,
      kitchenRestaurantId: user.kitchenRestaurantId
    };
    next();
  } catch (error) {
    if (error instanceof AppError) {
      return next(error);
    }
    return next(new AppError('Invalid token', 401));
  }
};

export const authorize = (...roles: UserRole[]) => {
  return (req: AuthRequest, res: Response, next: NextFunction) => {
    if (!req.user) {
      return next(new AppError('Not authenticated', 401));
    }

    if (!roles.includes(req.user.role)) {
      return next(new AppError('Not authorized to access this resource', 403));
    }

    next();
  };
};

// Middleware to check if user owns the restaurant
export const authorizeRestaurantOwner = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    if (!req.user) {
      return next(new AppError('Not authenticated', 401));
    }

    const restaurantId = req.params.restaurantId || req.body.restaurantId;

    if (!restaurantId) {
      return next(new AppError('Restaurant ID required', 400));
    }

    const restaurant = await prisma.restaurant.findUnique({
      where: { id: restaurantId },
      select: { ownerId: true },
    });

    if (!restaurant) {
      return next(new AppError('Restaurant not found', 404));
    }

    // Allow if owner, admin, or associated staff
    const isOwner = restaurant.ownerId === req.user.userId;
    const isAdmin = req.user.role === 'ADMIN';
    const isManager = req.user.managedRestaurantId === restaurantId;
    const isKitchenStaff = req.user.kitchenRestaurantId === restaurantId;

    if (!isOwner && !isAdmin && !isManager && !isKitchenStaff) {
      return next(new AppError('Not authorized to access this restaurant', 403));
    }

    next();
  } catch (error) {
    next(error);
  }
};

// Middleware to check if restaurant is approved
export const requireApprovedRestaurant = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    if (!req.user) {
      return next(new AppError('Not authenticated', 401));
    }

    // Admins can bypass this check
    if (req.user.role === 'ADMIN') {
      return next();
    }

    // Get restaurant ID based on user role
    let restaurantId: string | null = null;

    if (req.user.role === 'RESTAURANT_OWNER') {
      const restaurant = await prisma.restaurant.findFirst({
        where: { ownerId: req.user.userId },
        select: { id: true, isApproved: true, name: true },
      });
      
      if (!restaurant) {
        return next(new AppError('No restaurant found for this account', 404));
      }

      if (!restaurant.isApproved) {
        return next(new AppError('Your restaurant is pending admin approval. You will be notified once approved.', 403));
      }

      restaurantId = restaurant.id;
    } else if (req.user.role === 'MANAGER') {
      restaurantId = req.user.managedRestaurantId || null;
    } else if (req.user.role === 'KITCHEN_STAFF') {
      restaurantId = req.user.kitchenRestaurantId || null;
    }

    if (restaurantId) {
      const restaurant = await prisma.restaurant.findUnique({
        where: { id: restaurantId },
        select: { isApproved: true },
      });

      if (!restaurant || !restaurant.isApproved) {
        return next(new AppError('Restaurant is not approved yet', 403));
      }
    }

    next();
  } catch (error) {
    next(error);
  }
};

