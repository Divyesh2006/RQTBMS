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
