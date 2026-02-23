import api from './api';
import {
  Restaurant,
  Table,
  MenuCategory,
  QueueEntry,
  Booking,
  Order,
  CreateBookingInput,
  JoinQueueInput,
  CreateOrderInput,
  ApiResponse,
} from '@/types';

export const customerService = {
  // Get nearby restaurants
  async getNearbyRestaurants(params?: {
    latitude?: number;
    longitude?: number;
    radius?: number;
    cuisineType?: string;
    priceRange?: number;
    sortBy?: 'distance' | 'rating' | 'waitTime';
  }): Promise<Restaurant[]> {
    const response = await api.get<ApiResponse<Restaurant[]>>('/customer/restaurants', { params: params || {} });
    return response.data.data;
  },

  // Get restaurant details
  async getRestaurantDetails(restaurantId: string): Promise<Restaurant> {
    const response = await api.get<ApiResponse<Restaurant>>(`/customer/restaurants/${restaurantId}`);
    return response.data.data;
  },

  // Get live table status
  async getLiveTableStatus(restaurantId: string): Promise<Table[]> {
    const response = await api.get<ApiResponse<Table[]>>(`/customer/restaurants/${restaurantId}/tables`);
    return response.data.data;
  },

  // Get restaurant menu
  async getRestaurantMenu(restaurantId: string): Promise<MenuCategory[]> {
    const response = await api.get<ApiResponse<MenuCategory[]>>(`/customer/restaurants/${restaurantId}/menu`);
    return response.data.data;
  },

  // Join queue
  async joinQueue(data: JoinQueueInput): Promise<QueueEntry> {
    const response = await api.post<ApiResponse<QueueEntry>>('/customer/queue/join', data);
    return response.data.data;
  },

  // Get my queue status
  async getMyQueueStatus(): Promise<QueueEntry | null> {
    const response = await api.get<ApiResponse<QueueEntry | null>>('/customer/queue/my-status');
    return response.data.data;
  },

  // Get queue status
  async getQueueStatus(queueId: string): Promise<QueueEntry> {
    const response = await api.get<ApiResponse<QueueEntry>>(`/customer/queue/${queueId}`);
    return response.data.data;
  },

  // Leave queue
  async leaveQueue(queueId: string): Promise<void> {
    await api.delete(`/customer/queue/${queueId}`);
  },

  // Create booking
  async createBooking(data: CreateBookingInput): Promise<Booking> {
    const response = await api.post<ApiResponse<Booking>>('/customer/bookings', data);
    return response.data.data;
  },

  // Get customer bookings
  async getBookings(): Promise<Booking[]> {
    const response = await api.get<ApiResponse<Booking[]>>('/customer/bookings');
    return response.data.data;
  },

  // Cancel booking
  async cancelBooking(bookingId: string): Promise<void> {
    await api.delete(`/customer/bookings/${bookingId}`);
  },

  // Create order
  async createOrder(data: CreateOrderInput): Promise<Order> {
    const response = await api.post<ApiResponse<Order>>('/customer/orders', data);
    return response.data.data;
  },

  // Get order status
  async getOrderStatus(orderId: string): Promise<Order> {
    const response = await api.get<ApiResponse<Order>>(`/customer/orders/${orderId}`);
    return response.data.data;
  },

  // Get order history
  async getOrderHistory(): Promise<Order[]> {
    const response = await api.get<ApiResponse<Order[]>>('/customer/orders');
    return response.data.data;
  },

  // AI Features
  async getOrderAheadRecommendations(restaurantId: string): Promise<any> {
    const response = await api.get<ApiResponse<any>>(`/customer/recommendations?restaurantId=${restaurantId}`);
    return response.data;
  },
};
