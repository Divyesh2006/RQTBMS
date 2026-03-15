import api from './api';
import { ApiResponse } from '@/types';

export interface AdminRestaurant {
  id: string;
  name: string;
  description?: string;
  cuisineType?: string;
  address: string;
  phone?: string;
  email?: string;
  coverImage?: string;
  isApproved: boolean;
  isActive: boolean;
  rejectionReason?: string | null;
  createdAt: string;
  owner: {
    fullName: string;
    email: string;
    phone?: string;
  };
  _count: {
    tables: number;
    orders: number;
    bookings: number;
  };
}

export interface AdminDashboardStats {
  totalRestaurants: number;
  pendingRestaurants: number;
  totalCustomers: number;
  todayBookings: number;
  todayOrders: number;
  todayRevenue: number;
  activeQueueEntries: number;
}

export const adminService = {
  // Dashboard stats
  async getDashboardStats(): Promise<AdminDashboardStats> {
    const res = await api.get<ApiResponse<AdminDashboardStats>>('/admin/dashboard');
    return res.data.data;
  },

  // Get all restaurants with optional filter
  async getRestaurants(status?: 'pending' | 'approved' | 'all', search?: string): Promise<AdminRestaurant[]> {
    const params: Record<string, string> = {};
    if (status && status !== 'all') params.status = status;
    if (search) params.search = search;
    const res = await api.get<ApiResponse<AdminRestaurant[]>>('/admin/restaurants', { params });
    return res.data.data;
  },

  // Approve a restaurant
  async approveRestaurant(id: string): Promise<AdminRestaurant> {
    const res = await api.put<ApiResponse<AdminRestaurant>>(`/admin/restaurants/${id}/approve`);
    return res.data.data;
  },

  // Reject a restaurant
  async rejectRestaurant(id: string, reason: string): Promise<AdminRestaurant> {
    const res = await api.put<ApiResponse<AdminRestaurant>>(`/admin/restaurants/${id}/reject`, { reason });
    return res.data.data;
  },

  // Suspend a restaurant
  async suspendRestaurant(id: string, reason?: string): Promise<AdminRestaurant> {
    const res = await api.put<ApiResponse<AdminRestaurant>>(`/admin/restaurants/${id}/suspend`, { reason });
    return res.data.data;
  },

  // Reactivate a restaurant
  async reactivateRestaurant(id: string): Promise<AdminRestaurant> {
    const res = await api.put<ApiResponse<AdminRestaurant>>(`/admin/restaurants/${id}/reactivate`);
    return res.data.data;
  },

  // Delete a restaurant permanently
  async deleteRestaurant(id: string): Promise<void> {
    await api.delete(`/admin/restaurants/${id}`);
  },
};
