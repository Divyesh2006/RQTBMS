import api from './api';
import type { PortionSize } from '@/types';

export const restaurantService = {
  // Dashboard
  getDashboardStats: async (restaurantId: string) => {
    const response = await api.get(`/restaurant/${restaurantId}/stats`);
    return response.data;
  },

  // Tables
  getTables: async (restaurantId: string) => {
    const response = await api.get(`/restaurant/${restaurantId}/tables`);
    return response.data;
  },

  addTable: async (
    restaurantId: string,
    data: { number: string; capacity: number; section?: string }
  ) => {
    const { number, section, ...rest } = data;
    const payload = {
      tableNumber: number,
      ...rest,
      ...(section && { tableType: 'INDOOR' as const })
    };
    const response = await api.post(`/restaurant/${restaurantId}/tables`, payload);
    return response.data;
  },

  updateTable: async (
    restaurantId: string,
    tableId: string,
    data: Partial<{ number: string; capacity: number; section: string; status: string }>
  ) => {
    const { number, section, ...rest } = data;
    const payload = {
      ...(number !== undefined && { tableNumber: number }),
      ...rest,
      ...(section && { tableType: 'INDOOR' as const })
    };
    const response = await api.put(
      `/restaurant/${restaurantId}/tables/${tableId}`,
      payload
    );
    return response.data;
  },

  deleteTable: async (restaurantId: string, tableId: string) => {
    const response = await api.delete(
      `/restaurant/${restaurantId}/tables/${tableId}`
    );
    return response.data;
  },

  createWalkInCustomer: async (
    restaurantId: string,
    name: string,
    phone: string,
    partySize: number,
    tableId: string
  ) => {
    const response = await api.post(`/restaurant/${restaurantId}/walk-in-customer`, {
      name,
      phone,
      partySize,
      tableId,
    });
    return response.data;
  },

  // Menu
  getMenu: async (restaurantId: string) => {
    const response = await api.get(`/restaurant/${restaurantId}/menu`);
    return response.data;
  },

  addCategory: async (
    restaurantId: string,
    data: { name: string; description?: string }
  ) => {
    const response = await api.post(`/restaurant/${restaurantId}/menu/categories`, data);
    return response.data;
  },

  updateCategory: async (
    restaurantId: string,
    categoryId: string,
    data: { name?: string; description?: string; order?: number }
  ) => {
    const response = await api.put(
      `/restaurant/${restaurantId}/menu/categories/${categoryId}`,
      data
    );
    return response.data;
  },

  deleteCategory: async (restaurantId: string, categoryId: string) => {
    const response = await api.delete(
      `/restaurant/${restaurantId}/menu/categories/${categoryId}`
    );
    return response.data;
  },

  addMenuItem: async (
    restaurantId: string,
    data: {
      categoryId: string;
      name: string;
      description?: string;
      price: number;
      portionPrices?: {
        quarter?: number;
        half?: number;
        full?: number;
      };
      imageUrl?: string;
      preparationTime?: number;
      dietaryTags?: string[];
      allergens?: string[];
      isAvailable?: boolean;
      isPopular?: boolean;
      courseType?: string;
      displayOrder?: number;
    }
  ) => {
    const response = await api.post(`/restaurant/${restaurantId}/menu/items`, data);
    return response.data;
  },

  updateMenuItem: async (
    restaurantId: string,
    itemId: string,
    data: Partial<{
      name: string;
      description: string;
      price: number;
      portionPrices: {
        quarter?: number;
        half?: number;
        full?: number;
      };
      imageUrl: string;
      preparationTime: number;
      dietaryTags: string[];
      allergens: string[];
      isAvailable: boolean;
      isPopular: boolean;
      courseType: string;
      displayOrder: number;
    }>
  ) => {
    const response = await api.put(
      `/restaurant/${restaurantId}/menu/items/${itemId}`,
      data
    );
    return response.data;
  },

  deleteMenuItem: async (restaurantId: string, itemId: string) => {
    const response = await api.delete(
      `/restaurant/${restaurantId}/menu/items/${itemId}`
    );
    return response.data;
  },

  // Queue
  getQueue: async (restaurantId: string) => {
    const response = await api.get(`/restaurant/${restaurantId}/queue`);
    return response.data;
  },

  addWalkIn: async (
    restaurantId: string,
    data: { name: string; phone?: string; partySize: number }
  ) => {
    const response = await api.post(`/restaurant/${restaurantId}/queue/walk-in`, data);
    return response.data;
  },

  notifyQueueGuest: async (restaurantId: string, queueId: string) => {
    const response = await api.post(
      `/restaurant/${restaurantId}/queue/${queueId}/notify`
    );
    return response.data;
  },

  seatGuest: async (restaurantId: string, queueId: string, tableId?: string) => {
    const response = await api.post(`/restaurant/${restaurantId}/queue/${queueId}/seat`, {
      tableId,
    });
    return response.data;
  },

  removeFromQueue: async (restaurantId: string, queueId: string) => {
    const response = await api.delete(
      `/restaurant/${restaurantId}/queue/${queueId}`
    );
    return response.data;
  },

  // Bookings
  getBookings: async (
    restaurantId: string,
    params?: { date?: string; status?: string }
  ) => {
    const response = await api.get(`/restaurant/${restaurantId}/bookings`, {
      params,
    });
    return response.data;
  },

  updateBookingStatus: async (
    restaurantId: string,
    bookingId: string,
    status: string
  ) => {
    const response = await api.put(
      `/restaurant/${restaurantId}/bookings/${bookingId}/status`,
      { status }
    );
    return response.data;
  },

  // Orders
  getOrders: async (
    restaurantId: string,
    params?: { status?: string; limit?: number; date?: string; tableId?: string }
  ) => {
    const response = await api.get(`/restaurant/${restaurantId}/orders`, {
      params,
    });
    return response.data;
  },

  updateOrderStatus: async (
    restaurantId: string,
    orderId: string,
    status: string
  ) => {
    const response = await api.put(
      `/restaurant/${restaurantId}/orders/${orderId}/status`,
      { status }
    );
    return response.data;
  },

  updateOrderItemStatus: async (
    restaurantId: string,
    orderId: string,
    itemId: string,
    itemStatus: 'PENDING' | 'PREPARING' | 'READY' | 'SERVED'
  ) => {
    const response = await api.put(
      `/restaurant/${restaurantId}/orders/${orderId}/items/${itemId}/status`,
      { itemStatus }
    );
    return response.data;
  },

  createOrder: async (
    restaurantId: string,
    tableId: string,
    items: {
      menuItemId: string;
      quantity: number;
      customizations?: {
        portionSize?: PortionSize;
        [key: string]: any;
      };
      notes?: string;
    }[]
  ) => {
    const response = await api.post(`/restaurant/${restaurantId}/orders`, { tableId, items });
    return response.data;
  },

  generateBill: async (restaurantId: string, tableId: string) => {
    const response = await api.post(`/restaurant/${restaurantId}/tables/${tableId}/bill`);
    return response.data;
  },

  // Analytics
  getAnalytics: async (
    restaurantId: string,
    params?: { startDate?: string; endDate?: string; period?: string }
  ) => {
    const response = await api.get(`/restaurant/${restaurantId}/analytics`, {
      params,
    });
    return response.data;
  },

  // Settings
  getSettings: async (restaurantId: string) => {
    const response = await api.get(`/restaurant/${restaurantId}/settings`);
    return response.data;
  },

  updateSettings: async (
    restaurantId: string,
    data: Partial<{
      name: string;
      description: string;
      address: string;
      phone: string;
      cuisineType: string;
      openTime: string;
      closeTime: string;
      averageWaitTime: number;
      imageUrl: string;
      isOpen: boolean;
    }>
  ) => {
    const response = await api.put(`/restaurant/${restaurantId}/settings`, data);
    return response.data;
  },

  // AI Features
  getStaffingRecommendations: async (restaurantId: string) => {
    const response = await api.get(`/restaurant/${restaurantId}/ai/staffing`);
    return response.data;
  },

  getPrepAlerts: async (restaurantId: string) => {
    const response = await api.get(`/restaurant/${restaurantId}/ai/prep-sync`);
    return response.data;
  },
};
