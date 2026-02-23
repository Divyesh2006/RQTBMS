import { Server, Socket } from 'socket.io';
import jwt from 'jsonwebtoken';
import { JwtPayload } from '../middleware/auth';

// Track connected users by their user ID
const connectedUsers = new Map<string, Set<string>>(); // userId -> Set<socketId>

export const setupSocketHandlers = (io: Server) => {
  // Authentication middleware for socket connections
  io.use((socket, next) => {
    const token = socket.handshake.auth.token;

    if (!token) {
      // Allow anonymous connections for viewing public data
      return next();
    }

    try {
      const decoded = jwt.verify(
        token,
        process.env.JWT_SECRET || 'secret'
      ) as JwtPayload;
      socket.data.user = decoded;
      next();
    } catch (error) {
      next(new Error('Authentication error'));
    }
  });

  io.on('connection', (socket: Socket) => {
    console.log(`Socket connected: ${socket.id}`);

    const userId = socket.data.user?.userId;

    // Track user's socket connections for cross-device sync
    if (userId) {
      if (!connectedUsers.has(userId)) {
        connectedUsers.set(userId, new Set());
      }
      connectedUsers.get(userId)!.add(socket.id);

      // Join user-specific room for cross-device sync
      socket.join(`user:${userId}`);
    }

    // Join restaurant room (for customers viewing a restaurant)
    socket.on('join-restaurant', (restaurantId: string) => {
      socket.join(`restaurant:${restaurantId}`);
      console.log(`Socket ${socket.id} joined restaurant:${restaurantId}`);
    });

    // Leave restaurant room
    socket.on('leave-restaurant', (restaurantId: string) => {
      socket.leave(`restaurant:${restaurantId}`);
      console.log(`Socket ${socket.id} left restaurant:${restaurantId}`);
    });

    // Join queue room (for customers in queue)
    socket.on('join-queue', (queueId: string) => {
      socket.join(`queue:${queueId}`);
      console.log(`Socket ${socket.id} joined queue:${queueId}`);
    });

    // Join restaurant management room (for restaurant staff)
    socket.on('join-restaurant-management', (restaurantId: string) => {
      socket.join(`restaurant-management:${restaurantId}`);
      console.log(`Socket ${socket.id} joined restaurant-management:${restaurantId}`);
    });

    // Join kitchen room
    socket.on('join-kitchen', (restaurantId: string) => {
      socket.join(`kitchen:${restaurantId}`);
      console.log(`Socket ${socket.id} joined kitchen:${restaurantId}`);
    });

    // Join admin room
    socket.on('join-admin', () => {
      if (socket.data.user?.role === 'ADMIN') {
        socket.join('admin');
        console.log(`Socket ${socket.id} joined admin room`);
      }
    });

    // Handle disconnection
    socket.on('disconnect', () => {
      console.log(`Socket disconnected: ${socket.id}`);

      if (userId) {
        const userSockets = connectedUsers.get(userId);
        if (userSockets) {
          userSockets.delete(socket.id);
          if (userSockets.size === 0) {
            connectedUsers.delete(userId);
          }
        }
      }
    });
  });
};

// Helper function to emit to all sockets of a user (cross-device sync)
export const emitToUser = (io: Server, userId: string, event: string, data: any) => {
  io.to(`user:${userId}`).emit(event, data);
};

// Helper function to emit to restaurant room
export const emitToRestaurant = (io: Server, restaurantId: string, event: string, data: any) => {
  io.to(`restaurant:${restaurantId}`).emit(event, data);
};

// Helper function to emit to restaurant management with optional ACK
export const emitToRestaurantManagement = async (io: Server, restaurantId: string, event: string, data: any) => {
  try {
    // We use a 5s timeout for critical management events
    await io.to(`restaurant-management:${restaurantId}`).timeout(5000).emit(event, data);
  } catch (e) {
    console.warn(`[Socket] ACK timeout for event ${event} in restaurant-management:${restaurantId}`);
  }
};

// Helper function to emit to kitchen with strict ACK tracking
export const emitToKitchen = async (io: Server, restaurantId: string, event: string, data: any) => {
  try {
    // Kitchen events are top priority - 5s timeout
    const responses = (await io.to(`kitchen:${restaurantId}`).timeout(5000).emit(event, data)) as unknown as any[];

    if (responses.length === 0) {
      console.warn(`[Socket] No kitchen screens active to receive ${event} for restaurant:${restaurantId}`);
    } else {
      console.log(`[Socket] Event ${event} delivered to ${responses.length} kitchen nodes`);
    }
  } catch (e) {
    console.warn(`[Socket] Delivery verification failed for kitchen event ${event}`);
  }
};

// Helper function to emit to admin
export const emitToAdmin = (io: Server, event: string, data: any) => {
  io.to('admin').emit(event, data);
};

// Specialized Helper: System announcements
export const emitSystemAnnouncement = (io: Server, restaurantId: string, message: string) => {
  io.to(`restaurant:${restaurantId}`).emit('system:announcement', { message, timestamp: new Date() });
};

// Specialized Helper: Analytics sync
export const emitAnalyticsUpdate = (io: Server, restaurantId: string, data: any) => {
  io.to(`restaurant-management:${restaurantId}`).emit('analytics:updated', data);
};

// Specialized Helper: Mission-critical alerts
export const emitStaffAlert = async (io: Server, restaurantId: string, severity: 'warn' | 'error', message: string) => {
  await emitToRestaurantManagement(io, restaurantId, 'staff:alert', { severity, message, timestamp: new Date() });
};
