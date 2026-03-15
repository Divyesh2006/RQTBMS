import { z } from 'zod';

// Customer registration validation
export const registerCustomerSchema = z.object({
  email: z.string().email('Invalid email address'),
  phone: z.string().optional(),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .regex(
      /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/,
      'Password must contain at least one uppercase letter, one lowercase letter, and one number'
    ),
  name: z.string().min(2, 'Name must be at least 2 characters').optional(),
  fullName: z.string().min(2, 'Name must be at least 2 characters').optional(),
  preferredLatitude: z.number().optional(),
  preferredLongitude: z.number().optional(),
}).refine(data => data.name || data.fullName, {
  message: "Name is required",
  path: ["name"],
});

// Restaurant registration validation
export const registerRestaurantSchema = z.object({
  // Owner details
  email: z.string().email('Invalid email address'),
  phone: z.string().optional(),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .regex(
      /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/,
      'Password must contain at least one uppercase letter, one lowercase letter, and one number'
    ),
  name: z.string().min(2, 'Name must be at least 2 characters').optional(),
  fullName: z.string().min(2, 'Name must be at least 2 characters').optional(),
  
  // Restaurant details
  restaurantName: z.string().min(2, 'Restaurant name must be at least 2 characters'),
  description: z.string().optional(),
  cuisineType: z.string().optional(),
  address: z.string().min(5, 'Address must be at least 5 characters'),
  latitude: z.number().min(-90).max(90).optional(),
  longitude: z.number().min(-180).max(180).optional(),
  restaurantPhone: z.string().optional(),
  restaurantEmail: z.string().email().optional(),
  openingHours: z.record(
    z.object({
      open: z.string(),
      close: z.string(),
    })
  ).optional(),
  openTime: z.string().optional(),
  closeTime: z.string().optional(),
  averageWaitTime: z.number().optional(),
  coverImage: z.string().url().optional(),
}).refine(data => data.name || data.fullName, {
  message: "Name is required",
  path: ["name"],
});

// Login validation
export const loginSchema = z.object({
  emailOrPhone: z.string().min(1, 'Email or phone is required').optional(),
  email: z.string().optional(),
  password: z.string().min(1, 'Password is required'),
}).refine(data => data.emailOrPhone || data.email, {
  message: "Email or phone is required",
  path: ["emailOrPhone"],
});

// Refresh token validation
export const refreshTokenSchema = z.object({
  refreshToken: z.string().min(1, 'Refresh token is required'),
});

// Table creation validation
export const createTableSchema = z.object({
  tableNumber: z.string().min(1, 'Table number is required'),
  capacity: z.number().int().min(1).max(50),
  positionX: z.number().int().optional(),
  positionY: z.number().int().optional(),
  tableType: z.enum(['INDOOR', 'OUTDOOR', 'PRIVATE']).optional(),
});

// Menu category validation
export const createMenuCategorySchema = z.object({
  name: z.string().min(1, 'Category name is required'),
  description: z.string().optional(),
  displayOrder: z.number().int().optional(),
});

const portionPricesSchema = z
  .object({
    quarter: z.number().min(0, 'Quarter price must be non-negative').optional(),
    half: z.number().min(0, 'Half price must be non-negative').optional(),
    full: z.number().min(0, 'Full price must be non-negative').optional(),
  })
  .refine(
    (value) => value.quarter !== undefined || value.half !== undefined || value.full !== undefined,
    {
      message: 'At least one portion price is required',
    }
  );

// Menu item validation
export const createMenuItemSchema = z
  .object({
    categoryId: z.string().uuid('Invalid category ID'),
    name: z.string().min(1, 'Item name is required'),
    description: z.string().optional(),
    price: z.number().min(0, 'Price must be non-negative').optional(),
    portionPrices: portionPricesSchema.optional(),
    imageUrl: z.string().url().optional().or(z.literal('')),
    preparationTime: z.number().int().min(0).optional(),
    dietaryTags: z.array(z.string()).optional(),
    allergens: z.array(z.string()).optional(),
    isAvailable: z.boolean().optional(),
    displayOrder: z.number().int().optional(),
  })
  .refine((value) => value.price !== undefined || value.portionPrices !== undefined, {
    message: 'Provide either a default price or at least one portion price',
    path: ['price'],
  });

// Booking validation
export const createBookingSchema = z.object({
  restaurantId: z.string().uuid('Invalid restaurant ID'),
  bookingDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Invalid date format (YYYY-MM-DD)'),
  bookingTime: z.string().regex(/^\d{2}:\d{2}$/, 'Invalid time format (HH:MM)'),
  partySize: z.number().int().min(1).max(50),
  tablePreference: z.string().optional(),
  specialRequests: z.string().optional(),
});

// Queue join validation
export const joinQueueSchema = z.object({
  restaurantId: z.string().uuid('Invalid restaurant ID'),
  partySize: z.number().int().min(1).max(50),
  specialRequests: z.string().optional(),
});

// Order validation
export const createOrderSchema = z.object({
  restaurantId: z.string().uuid('Invalid restaurant ID'),
  bookingId: z.string().uuid().optional(),
  queueId: z.string().uuid().optional(),
  orderType: z.enum(['PRE_ORDER', 'DINE_IN']),
  items: z.array(
    z.object({
      menuItemId: z.string().uuid('Invalid menu item ID'),
      quantity: z.number().int().min(1),
      customizations: z.any().optional(),
      notes: z.string().optional(),
    })
  ).min(1, 'At least one item is required'),
  specialInstructions: z.string().optional(),
});

// Update order status validation
export const updateOrderStatusSchema = z.object({
  status: z.enum(['CONFIRMED', 'PREPARING', 'READY', 'SERVED', 'COMPLETED', 'CANCELLED']),
});

// Update table status validation
export const updateTableStatusSchema = z.object({
  status: z.enum(['AVAILABLE', 'OCCUPIED', 'RESERVED', 'CLEANING']),
  customerId: z.string().uuid().optional(),
});
