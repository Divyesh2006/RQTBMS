import { useEffect, useRef, useCallback } from 'react';
import { io, Socket } from 'socket.io-client';
import { useAuthStore } from '@/store/authStore';

const SOCKET_URL = import.meta.env.VITE_SOCKET_URL || '';

let socket: Socket | null = null;

export const useSocket = () => {
  const { accessToken, isAuthenticated } = useAuthStore();
  const socketRef = useRef<Socket | null>(null);

  useEffect(() => {
    if (!socket) {
      socket = io(SOCKET_URL, {
        autoConnect: false,
        auth: {
          token: accessToken,
        },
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
    socketRef.current?.on(event, callback);
    return () => {
      socketRef.current?.off(event, callback);
    };
  }, []);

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
