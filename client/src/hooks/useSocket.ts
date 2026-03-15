import { useEffect, useRef, useCallback } from 'react';
import { io, Socket } from 'socket.io-client';
import { useQueryClient } from '@tanstack/react-query';
import { useAuthStore } from '@/store/authStore';

const SOCKET_URL = import.meta.env.VITE_SOCKET_URL || '';

let socket: Socket | null = null;

export const useSocket = () => {
  const { accessToken, isAuthenticated, user } = useAuthStore();
  const socketRef = useRef<Socket | null>(null);
  const queryClient = useQueryClient();

  useEffect(() => {
    if (!socket) {
      socket = io(SOCKET_URL, {
        autoConnect: false,
        auth: {
          token: accessToken,
        },
        transports: ['polling', 'websocket'],
        withCredentials: true,
        reconnection: true,
        reconnectionDelay: 1000,
        reconnectionDelayMax: 5000,
        reconnectionAttempts: 5,
      });

      // Add connection error handlers
      socket.on('connect_error', (error) => {
        console.error('Socket connection error:', error.message);
      });

      socket.on('connect', () => {
        console.log('Socket connected successfully');
      });

      socket.on('disconnect', (reason) => {
        console.log('Socket disconnected:', reason);
      });
    }

    socketRef.current = socket;

    // Connect when authenticated
    if (isAuthenticated && accessToken) {
      socket.auth = { token: accessToken };
      if (!socket.connected) {
        socket.connect();
      }
    }

    return () => {
      // Don't disconnect on component unmount, keep connection alive
    };
  }, [isAuthenticated, accessToken]);

  const joinRestaurant = useCallback((restaurantId: string) => {
    socketRef.current?.emit('join-restaurant', restaurantId);
  }, []);

  const leaveRestaurant = useCallback((restaurantId: string) => {
    socketRef.current?.emit('leave-restaurant', restaurantId);
  }, []);

  const joinQueue = useCallback((queueId: string) => {
    socketRef.current?.emit('join-queue', queueId);
  }, []);

  const joinRestaurantManagement = useCallback((restaurantId: string) => {
    socketRef.current?.emit('join-restaurant-management', restaurantId);
  }, []);

  const joinKitchen = useCallback((restaurantId: string) => {
    socketRef.current?.emit('join-kitchen', restaurantId);
  }, []);

  const joinAdmin = useCallback(() => {
    socketRef.current?.emit('join-admin');
  }, []);

  const on = useCallback((event: string, callback: (...args: any[]) => void) => {
    const wrappedCallback = (...args: any[]) => {
      // Check if the last argument is a function (ACK callback)
      const lastArg = args[args.length - 1];
      if (typeof lastArg === 'function') {
        // Automatically call the ACK callback
        lastArg({ received: true, timestamp: Date.now() });
        // Call the original callback with the data (excluding the ACK function)
        callback(...args.slice(0, -1));
      } else {
        callback(...args);
      }
    };

    socketRef.current?.on(event, wrappedCallback);
    return () => {
      socketRef.current?.off(event, wrappedCallback);
    };
  }, []);

  // Set up global cross-tab sync listener
  useEffect(() => {
    if (socket && user) {
      const handleSync = () => {
        // Invalidate all queries on any device/tab update
        queryClient.invalidateQueries();
      };

      socket.on('order:updated', handleSync);
      socket.on('queue:updated', handleSync);
      socket.on('table:status-changed', handleSync);
      socket.on('table:layout-updated', handleSync);
      socket.on('menu:updated', handleSync);

      return () => {
        socket?.off('order:updated', handleSync);
        socket?.off('queue:updated', handleSync);
        socket?.off('table:status-changed', handleSync);
        socket?.off('table:layout-updated', handleSync);
        socket?.off('menu:updated', handleSync);
      };
    }
  }, [user, queryClient]);

  const off = useCallback((event: string, callback?: (...args: any[]) => void) => {
    socketRef.current?.off(event, callback);
  }, []);

  return {
    socket: socketRef.current,
    joinRestaurant,
    leaveRestaurant,
    joinQueue,
    joinRestaurantManagement,
    joinKitchen,
    joinAdmin,
    on,
    off,
    isConnected: socketRef.current?.connected ?? false,
  };
};

export { socket };
