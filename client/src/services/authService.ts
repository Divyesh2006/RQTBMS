import api from './api';
import {
  LoginCredentials,
  RegisterCustomerInput,
  RegisterRestaurantInput,
  AuthResponse,
  User,
  ApiResponse,
} from '@/types';

export const authService = {
  // Login
  async login(credentials: LoginCredentials): Promise<AuthResponse> {
    const response = await api.post<ApiResponse<AuthResponse>>('/auth/login', credentials);
    return response.data.data;
  },

  // Register customer
  async registerCustomer(data: RegisterCustomerInput): Promise<AuthResponse> {
    const response = await api.post<ApiResponse<AuthResponse>>('/auth/register/customer', data);
    return response.data.data;
  },

  // Register restaurant
  async registerRestaurant(data: RegisterRestaurantInput): Promise<AuthResponse> {
    const response = await api.post<ApiResponse<AuthResponse>>('/auth/register/restaurant', data);
    return response.data.data;
  },

  // Get current user
  async getCurrentUser(): Promise<User> {
    const response = await api.get<ApiResponse<User>>('/auth/me');
    return response.data.data;
  },

  // Logout
  async logout(refreshToken?: string, logoutAll = false): Promise<void> {
    await api.post('/auth/logout', { refreshToken, logoutAll });
  },

  // Refresh token
  async refreshToken(refreshToken: string): Promise<{ accessToken: string; refreshToken: string }> {
    const response = await api.post<ApiResponse<{ accessToken: string; refreshToken: string }>>(
      '/auth/refresh-token',
      { refreshToken }
    );
    return response.data.data;
  },
};
