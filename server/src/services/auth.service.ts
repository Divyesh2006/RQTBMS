import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { prisma } from '../lib/prisma';
import { UserRole } from '@prisma/client';
import { AppError } from '../middleware/errorHandler';
import { JwtPayload } from '../middleware/auth';
import { v4 as uuidv4 } from 'uuid';
import { getIO } from '../lib/socket';
import { emitToAdmin } from '../socket';

const SALT_ROUNDS = 12;

export interface RegisterCustomerInput {
  email: string;
  phone?: string;
  password: string;
  name: string; // Also accept 'name' as alias for fullName
  fullName?: string;
}

export interface RegisterRestaurantInput {
  // Owner details
  email: string;
  phone?: string;
  password: string;
  name?: string; // Frontend sends 'name'
  fullName?: string;

  // Restaurant details
  restaurantName: string;
  description?: string;
  cuisineType?: string;
  address: string;
  openTime?: string;
  closeTime?: string;
  averageWaitTime?: number;
}

export interface LoginInput {
  emailOrPhone: string;
  password: string;
}

// Generate JWT tokens
const generateTokens = (user: { id: string; email: string; role: UserRole }) => {
  const payload: JwtPayload = {
    userId: user.id,
    email: user.email,
    role: user.role,
    jti: uuidv4(), // Unique identifier for this token
  };

  const accessToken = jwt.sign(
    payload,
    process.env.JWT_SECRET || 'secret',
    { expiresIn: '7d' } as jwt.SignOptions
  );

  const refreshToken = jwt.sign(
    { userId: user.id, jti: uuidv4() }, // Unique identifier for refresh token
    process.env.JWT_REFRESH_SECRET || 'refresh-secret',
    { expiresIn: '30d' } as jwt.SignOptions
  );

  return { accessToken, refreshToken };
};

// Register customer
export const registerCustomer = async (input: RegisterCustomerInput) => {
  const { email, phone, password, name, fullName: inputFullName } = input;
  const fullName = inputFullName || name || '';

  // Check if email already exists
  const existingEmail = await prisma.user.findUnique({
    where: { email },
  });

  if (existingEmail) {
    throw new AppError('Email already registered', 400);
  }

  // Check if phone already exists
  if (phone) {
    const existingPhone = await prisma.user.findUnique({
      where: { phone },
    });

    if (existingPhone) {
      throw new AppError('Phone number already registered', 400);
    }
  }

  // Hash password
  const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);

  // Create user
  const user = await prisma.user.create({
    data: {
      email,
      phone,
      passwordHash,
      fullName,
      role: UserRole.CUSTOMER,
    },
    select: {
      id: true,
      email: true,
      phone: true,
      fullName: true,
      role: true,
      createdAt: true,
    },
  });

  // Generate tokens
  const { accessToken, refreshToken } = generateTokens(user);

  // Store refresh token
  await prisma.refreshToken.create({
    data: {
      token: refreshToken,
      userId: user.id,
      expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000), // 30 days
    },
  });

  return {
    user: {
      id: user.id,
      email: user.email,
      fullName: user.fullName,
      role: user.role,
    },
    accessToken,
    refreshToken,
  };
};

// Register restaurant (creates owner and restaurant)
export const registerRestaurant = async (input: RegisterRestaurantInput) => {
  const {
    email, phone, password, name, fullName: inputFullName,
    restaurantName, description, cuisineType, address,
    openTime, closeTime, averageWaitTime,
  } = input;

  const fullName = inputFullName || name || '';

  // Check if email already exists
  const existingEmail = await prisma.user.findUnique({
    where: { email },
  });

  if (existingEmail) {
    throw new AppError('Email already registered', 400);
  }

  // Hash password
  const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);

  // Create user and restaurant in transaction
  const result = await prisma.$transaction(async (tx: any) => {
    // Create owner user
    const user = await tx.user.create({
      data: {
        email,
        phone,
        passwordHash,
        fullName,
        role: UserRole.RESTAURANT_OWNER,
      },
    });

    // Create restaurant
    const restaurant = await tx.restaurant.create({
      data: {
        ownerId: user.id,
        name: restaurantName,
        description,
        cuisineType,
        address,
        openTime: openTime || '09:00',
        closeTime: closeTime || '22:00',
        averageWaitTime: averageWaitTime || 30,
        isApproved: false, // Requires admin approval
        isActive: true,    // Active = pending review
      },
    });

    return { user, restaurant };
  });

  // Generate tokens
  const { accessToken, refreshToken } = generateTokens(result.user);

  // Store refresh token
  await prisma.refreshToken.create({
    data: {
      token: refreshToken,
      userId: result.user.id,
      expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
    },
  });

  // Notify admin of new restaurant registration
  try {
    emitToAdmin(getIO(), 'restaurant:registered', {
      id: result.restaurant.id,
      name: result.restaurant.name,
      owner: result.user.fullName,
      address: result.restaurant.address,
      timestamp: new Date(),
    });
  } catch (err) {
    console.error('Failed to notify admin of new restaurant:', err);
  }

  return {
    user: {
      id: result.user.id,
      email: result.user.email,
      fullName: result.user.fullName,
      role: result.user.role,
      restaurants: [
        {
          id: result.restaurant.id,
          name: result.restaurant.name,
          isApproved: result.restaurant.isApproved,
        },
      ],
    },
    restaurant: {
      id: result.restaurant.id,
      name: result.restaurant.name,
      isApproved: result.restaurant.isApproved,
    },
    accessToken,
    refreshToken,
  };
};

// Login
export const login = async (input: LoginInput) => {
  const emailOrPhone = (input as any).emailOrPhone || (input as any).email;
  const { password } = input;

  // Find user by email or phone
  const user = await prisma.user.findFirst({
    where: {
      OR: [
        { email: emailOrPhone },
        { phone: emailOrPhone },
      ],
    },
  });

  if (!user) {
    throw new AppError('Invalid credentials', 401);
  }

  if (!user.isActive) {
    throw new AppError('Account is deactivated', 401);
  }

  // Verify password
  const isValidPassword = await bcrypt.compare(password, user.passwordHash);

  if (!isValidPassword) {
    throw new AppError('Invalid credentials', 401);
  }

  // Update last login
  await prisma.user.update({
    where: { id: user.id },
    data: { lastLoginAt: new Date() },
  });

  // Generate tokens
  const { accessToken, refreshToken } = generateTokens(user);

  // Store refresh token
  await prisma.refreshToken.create({
    data: {
      token: refreshToken,
      userId: user.id,
      expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
    },
  });

  // Get additional data based on role
  let additionalData = {};
  if (user.role === UserRole.RESTAURANT_OWNER) {
    const restaurants = await prisma.restaurant.findMany({
      where: { ownerId: user.id },
      select: { id: true, name: true, isApproved: true, isActive: true, rejectionReason: true },
    });
    additionalData = { restaurants };
  } else if (user.managedRestaurantId) {
    const restaurant = await prisma.restaurant.findUnique({
      where: { id: user.managedRestaurantId },
      select: { id: true, name: true, isApproved: true, isActive: true, rejectionReason: true },
    });
    if (restaurant) {
      additionalData = { restaurants: [restaurant] };
    }
  } else if (user.kitchenRestaurantId) {
    const restaurant = await prisma.restaurant.findUnique({
      where: { id: user.kitchenRestaurantId },
      select: { id: true, name: true, isApproved: true, isActive: true, rejectionReason: true },
    });
    if (restaurant) {
      additionalData = { restaurants: [restaurant] };
    }
  }

  return {
    user: {
      id: user.id,
      email: user.email,
      phone: user.phone,
      fullName: user.fullName,
      role: user.role,
      profileImage: user.profileImage,
      ...additionalData,
    },
    accessToken,
    refreshToken,
  };
};

// Refresh token
export const refreshAccessToken = async (refreshToken: string) => {
  try {
    // Verify refresh token
    const decoded = jwt.verify(
      refreshToken,
      process.env.JWT_REFRESH_SECRET || 'refresh-secret'
    ) as { userId: string };

    // Check if refresh token exists in database
    const storedToken = await prisma.refreshToken.findUnique({
      where: { token: refreshToken },
      include: { user: true },
    });

    if (!storedToken || storedToken.expiresAt < new Date()) {
      throw new AppError('Invalid or expired refresh token', 401);
    }

    // Generate new access token
    const { accessToken, refreshToken: newRefreshToken } = generateTokens(storedToken.user);

    // Delete old refresh token and create new one
    await prisma.$transaction([
      prisma.refreshToken.delete({ where: { id: storedToken.id } }),
      prisma.refreshToken.create({
        data: {
          token: newRefreshToken,
          userId: storedToken.userId,
          expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
        },
      }),
    ]);

    return { accessToken, refreshToken: newRefreshToken };
  } catch (error) {
    throw new AppError('Invalid refresh token', 401);
  }
};

// Logout
export const logout = async (userId: string, refreshToken?: string) => {
  if (refreshToken) {
    // Delete specific refresh token
    await prisma.refreshToken.deleteMany({
      where: { token: refreshToken },
    });
  } else {
    // Delete all refresh tokens for user (logout from all devices)
    await prisma.refreshToken.deleteMany({
      where: { userId },
    });
  }
};

// Get current user profile
export const getCurrentUser = async (userId: string) => {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      email: true,
      phone: true,
      fullName: true,
      role: true,
      profileImage: true,
      preferredLatitude: true,
      preferredLongitude: true,
      dietaryPreferences: true,
      createdAt: true,
      managedRestaurantId: true,
      kitchenRestaurantId: true,
    },
  });

  if (!user) {
    throw new AppError('User not found', 404);
  }

  // Get additional data based on role
  let additionalData = {};
  if (user.role === UserRole.RESTAURANT_OWNER) {
    const restaurants = await prisma.restaurant.findMany({
      where: { ownerId: userId },
      select: {
        id: true,
        name: true,
        isApproved: true,
        isActive: true,
        rejectionReason: true,
        coverImage: true,
      },
    });
    additionalData = { restaurants };
  } else if ((user as any).managedRestaurantId) {
    const restaurant = await prisma.restaurant.findUnique({
      where: { id: (user as any).managedRestaurantId },
      select: { id: true, name: true, isApproved: true, isActive: true, rejectionReason: true, coverImage: true },
    });
    if (restaurant) {
      additionalData = { restaurants: [restaurant] };
    }
  } else if ((user as any).kitchenRestaurantId) {
    const restaurant = await prisma.restaurant.findUnique({
      where: { id: (user as any).kitchenRestaurantId },
      select: { id: true, name: true, isApproved: true, isActive: true, rejectionReason: true, coverImage: true },
    });
    if (restaurant) {
      additionalData = { restaurants: [restaurant] };
    }
  }

  return { ...user, ...additionalData };
};
