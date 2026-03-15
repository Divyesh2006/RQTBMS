import { Request, Response, NextFunction } from 'express';
import { AuthRequest } from '../middleware/auth';
import * as customerService from '../services/customer.service';
import { personalizationService } from '../services/ai/personalization.service';
import { prepSyncService } from '../services/ai/prep-sync.service';
import { whatsappService } from '../services/whatsapp.service';
import { prisma } from '../lib/prisma';

// Get nearby restaurants
export const getNearbyRestaurants = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    const { latitude, longitude, radius, cuisineType, priceRange, sortBy } = req.query;

    const lat = latitude ? parseFloat(latitude as string) : undefined;
    const lng = longitude ? parseFloat(longitude as string) : undefined;

    const restaurants = await customerService.getNearbyRestaurants(
      lat,
      lng,
      parseFloat(radius as string) || 10,
      {
        cuisineType: cuisineType as string,
        priceRange: priceRange ? parseInt(priceRange as string) : undefined,
        sortBy: sortBy as 'distance' | 'rating' | 'waitTime',
      }
    );

    res.json({
      success: true,
      data: restaurants,
    });
  } catch (error) {
    next(error);
  }
};

// Get restaurant details
export const getRestaurantDetails = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  const { id } = req.params;
  try {
    console.log(`[CustomerController] getRestaurantDetails hit for ID: ${id}`);
    const restaurant = await customerService.getRestaurantDetails(id);
    console.log(`[CustomerController] Details found for ${id}`);
    res.json({
      success: true,
      data: restaurant,
    });
  } catch (error) {
    console.error(`[CustomerController] Error for ID ${id}:`, error);
    next(error);
  }
};

// Get live table status
export const getLiveTableStatus = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    const { id } = req.params;
    const tables = await customerService.getLiveTableStatus(id);
    res.json({
      success: true,
      data: tables,
    });
  } catch (error) {
    next(error);
  }
};

// Get restaurant menu
export const getRestaurantMenu = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    const { id } = req.params;
    const menu = await customerService.getRestaurantMenu(id);

    // AI Feature 4: Log menu browsing for Prep-Sync
    if (req.user) {
      prepSyncService.logInteraction(id, req.user.userId, 'ROOT', 'VIEW').catch(console.error);
    }

    res.json({
      success: true,
      data: menu,
    });
  } catch (error) {
    next(error);
  }
};

// Join queue
export const joinQueue = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    const { restaurantId, partySize, specialRequests } = req.body;
    const queueEntry = await customerService.joinQueue(
      req.user!.userId,
      restaurantId,
      partySize,
      specialRequests
    );
    res.status(201).json({
      success: true,
      message: 'Successfully joined queue',
      data: queueEntry,
      // AI Feature 7: Personalized Order-Ahead Recommendation
      recommendations: await personalizationService.getOrderAheadRecommendations(req.user!.userId, restaurantId).catch(() => []),
    });
  } catch (error) {
    next(error);
  }
};

// Get queue status
export const getQueueStatus = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    const { id } = req.params;
    const status = await customerService.getQueueStatus(id, req.user!.userId);
    res.json({
      success: true,
      data: status,
    });
  } catch (error) {
    next(error);
  }
};

// Get my queue status
export const getMyQueueStatus = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    const status = await customerService.getMyQueueStatus(req.user!.userId);
    res.json({
      success: true,
      data: status,
    });
  } catch (error) {
    next(error);
  }
};

// Leave queue
export const leaveQueue = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    const { id } = req.params;
    await customerService.leaveQueue(id, req.user!.userId);
    res.json({
      success: true,
      message: 'Successfully left queue',
    });
  } catch (error) {
    next(error);
  }
};

// Create booking
export const createBooking = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    const {
      restaurantId,
      bookingDate,
      bookingTime,
      partySize,
      tablePreference,
      specialRequests,
    } = req.body;

    const booking = await customerService.createBooking(
      req.user!.userId,
      restaurantId,
      bookingDate,
      bookingTime,
      partySize,
      tablePreference,
      specialRequests
    );

    res.status(201).json({
      success: true,
      message: 'Booking created successfully',
      data: booking,
    });
  } catch (error) {
    next(error);
  }
};

// Get customer bookings
export const getBookings = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    const bookings = await customerService.getCustomerBookings(req.user!.userId);
    res.json({
      success: true,
      data: bookings,
    });
  } catch (error) {
    next(error);
  }
};

// Cancel booking
export const cancelBooking = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    const { id } = req.params;
    await customerService.cancelBooking(id, req.user!.userId);
    res.json({
      success: true,
      message: 'Booking cancelled successfully',
    });
  } catch (error) {
    next(error);
  }
};

// Create order
export const createOrder = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    const {
      restaurantId,
      orderType,
      items,
      bookingId,
      queueId,
      specialInstructions,
    } = req.body;

    const order = await customerService.createOrder(
      req.user!.userId,
      restaurantId,
      orderType,
      items,
      bookingId,
      queueId,
      specialInstructions
    );

    res.status(201).json({
      success: true,
      message: 'Order placed successfully',
      data: order,
    });
  } catch (error) {
    next(error);
  }
};

// Get order status
export const getOrderStatus = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    const { id } = req.params;
    const order = await customerService.getOrderStatus(id, req.user!.userId);
    res.json({
      success: true,
      data: order,
    });
  } catch (error) {
    next(error);
  }
};

// Get order history
export const getOrderHistory = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    const orders = await customerService.getOrderHistory(req.user!.userId);
    res.json({
      success: true,
      data: orders,
    });
  } catch (error) {
    next(error);
  }
};

// Update notification preferences
export const updateNotificationPreferences = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    const { whatsappNotifications, emailNotifications, smsNotifications } = req.body;
    const userId = req.user!.userId;

    const updatedUser = await prisma.user.update({
      where: { id: userId },
      data: {
        whatsappNotifications: whatsappNotifications ?? undefined,
        emailNotifications: emailNotifications ?? undefined,
        smsNotifications: smsNotifications ?? undefined,
      },
      select: {
        id: true,
        fullName: true,
        email: true,
        phone: true,
        whatsappNotifications: true,
        emailNotifications: true,
        smsNotifications: true,
      },
    });

    // Send welcome message if enabling WhatsApp for the first time
    if (whatsappNotifications && updatedUser.phone) {
      whatsappService.sendWelcomeMessage(
        updatedUser.phone,
        updatedUser.fullName
      ).catch(err => console.error('Failed to send WhatsApp welcome message:', err));
    }

    res.json({
      success: true,
      message: 'Notification preferences updated successfully',
      data: updatedUser,
    });
  } catch (error) {
    next(error);
  }
};

// Get notification preferences
export const getNotificationPreferences = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    const userId = req.user!.userId;

    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        fullName: true,
        email: true,
        phone: true,
        whatsappNotifications: true,
        emailNotifications: true,
        smsNotifications: true,
      },
    });

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found',
      });
    }

    res.json({
      success: true,
      data: {
        ...user,
        whatsappAvailable: whatsappService.isServiceEnabled() && !!user.phone,
      },
    });
  } catch (error) {
    next(error);
  }
};

// Test WhatsApp connection
export const testWhatsAppConnection = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    const userId = req.user!.userId;

    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: {
        fullName: true,
        phone: true,
        whatsappNotifications: true,
      },
    });

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found',
      });
    }

    if (!user.phone) {
      return res.status(400).json({
        success: false,
        message: 'Phone number not found. Please add a phone number to your profile.',
      });
    }

    if (!whatsappService.isServiceEnabled()) {
      return res.status(503).json({
        success: false,
        message: 'WhatsApp service is currently unavailable',
      });
    }

    const sent = await whatsappService.sendMessage({
      to: user.phone,
      message: `🎉 Test message from QueueDine!\n\nHi ${user.fullName}! Your WhatsApp notifications are working perfectly. You're all set to receive real-time updates!\n\nTest sent at: ${new Date().toLocaleString()}`,
    });

    if (sent) {
      res.json({
        success: true,
        message: 'Test message sent successfully! Check your WhatsApp.',
      });
    } else {
      res.status(500).json({
        success: false,
        message: 'Failed to send test message. Please try again.',
      });
    }
  } catch (error) {
    next(error);
  }
};

// Get AI-powered menu recommendations
export const getMenuRecommendations = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    const { restaurantId } = req.query;

    if (!restaurantId) {
      return res.status(400).json({
        success: false,
        message: 'Restaurant ID is required',
      });
    }

    // Get popular menu items from the restaurant
    const menuItems = await prisma.menuItem.findMany({
      where: {
        restaurantId: restaurantId as string,
        isAvailable: true,
      },
      orderBy: {
        price: 'asc',
      },
      take: 6,
    });

    // Simple recommendation logic: return items from different categories
    const recommendations = menuItems.slice(0, 5);

    res.json({
      success: true,
      data: recommendations,
    });
  } catch (error) {
    next(error);
  }
};

// Get current bill for customer's table
export const getCurrentBill = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    const userId = req.user!.userId;
    const { restaurantId } = req.params;

    const bill = await customerService.getCurrentBill(userId, restaurantId);
    
    res.json({
      success: true,
      data: bill,
    });
  } catch (error) {
    next(error);
  }
};

// Get completed bills/payments
export const getCompletedBills = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    const userId = req.user!.userId;
    const bills = await customerService.getCompletedBills(userId);
    
    res.json({
      success: true,
      data: bills,
    });
  } catch (error) {
    next(error);
  }
};
