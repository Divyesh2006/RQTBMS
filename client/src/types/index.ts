// User types
export type UserRole = 'CUSTOMER' | 'RESTAURANT_OWNER' | 'MANAGER' | 'KITCHEN_STAFF' | 'ADMIN';

export interface User {
  id: string;
  email: string;
  phone?: string;
  fullName: string;
  role: UserRole;
  profileImage?: string;
  preferredLatitude?: number;
  preferredLongitude?: number;
  dietaryPreferences?: string[];
  createdAt: string;
  restaurants?: RestaurantSummary[];
  restaurantId?: string; // Helper property for first restaurant ID
}

export interface RestaurantSummary {
  id: string;
  name: string;
  isApproved: boolean;
  isActive: boolean;
  rejectionReason?: string | null;
  coverImage?: string;
}

// Auth types
export interface LoginCredentials {
  emailOrPhone: string;
  password: string;
}

export interface RegisterCustomerInput {
  email: string;
  phone?: string;
  password: string;
  fullName: string;
  preferredLatitude?: number;
  preferredLongitude?: number;
}

export interface RegisterRestaurantInput {
  email: string;
  phone?: string;
  password: string;
  name?: string;
  fullName?: string;
  restaurantName: string;
  description?: string;
  cuisineType?: string;
  address: string;
  latitude?: number;
  longitude?: number;
  restaurantPhone?: string;
  restaurantEmail?: string;
  openingHours?: Record<string, { open: string; close: string }>;
  openTime?: string;
  closeTime?: string;
  averageWaitTime?: number;
  coverImage?: string;
}

export interface AuthResponse {
  user: User;
  accessToken: string;
  refreshToken: string;
}

// Restaurant types
export type TableStatus = 'AVAILABLE' | 'OCCUPIED' | 'RESERVED' | 'CLEANING';
export type TableType = 'INDOOR' | 'OUTDOOR' | 'PRIVATE';

export interface Restaurant {
  id: string;
  name: string;
  description?: string;
  cuisineType?: string;
  address: string;
  latitude: number;
  longitude: number;
  phone: string;
  email?: string;
  coverImage?: string;
  imageUrl?: string; // Frontend-friendly field mapped from coverImage
  images?: string[];
  openingHours: Record<string, { open: string; close: string }>;
  openTime?: string; // Simple time string for display
  closeTime?: string; // Simple time string for display
  isOpen?: boolean; // Current open/closed status
  rating: number;
  totalReviews: number;
  avgWaitTime?: number; // Deprecated, use averageWaitTime
  averageWaitTime?: number; // Average wait time in minutes
  priceRange?: number;
  isApproved: boolean;
  isActive: boolean;
  tables?: Table[];
  menuCategories?: MenuCategory[];
  queueLength?: number; // Total queue length
  queueCount?: number; // Number of people waiting in queue
  estimatedWaitTime?: number;
  distance?: number;
}

export interface Table {
  id: string;
  restaurantId: string;
  tableNumber: string;
  capacity: number;
  positionX?: number;
  positionY?: number;
  tableType: TableType;
  status: TableStatus;
  section?: string;
  number?: string; // Legacy/Helper for templates
  currentCustomerId?: string;
  currentCustomer?: {
    id: string;
    fullName: string;
    phone?: string;
  };
  aiCurrentStage?: string;
  estimatedFreeAt?: string;
  seatedAt?: string;
  notes?: string;
}

export interface CreateTableInput {
  tableNumber: string;
  capacity: number;
  positionX?: number;
  positionY?: number;
  tableType?: TableType;
}

// Menu types
export interface MenuCategory {
  id: string;
  restaurantId: string;
  name: string;
  description?: string;
  displayOrder: number;
  isActive: boolean;
  items?: MenuItem[];
}

export type PortionSize = 'quarter' | 'half' | 'full';

export interface PortionPrices {
  quarter?: number;
  half?: number;
  full?: number;
}

export interface MenuItem {
  id: string;
  restaurantId: string;
  categoryId: string;
  name: string;
  description?: string;
  price: number;
  portionPrices?: PortionPrices | null;
  imageUrl?: string;
  preparationTime?: number;
  dietaryTags?: string[];
  allergens?: string[];
  isAvailable: boolean;
  isPopular: boolean;
  displayOrder: number;
}

export interface CreateMenuItemInput {
  categoryId: string;
  name: string;
  description?: string;
  price: number;
  portionPrices?: PortionPrices;
  imageUrl?: string;
  preparationTime?: number;
  dietaryTags?: string[];
  allergens?: string[];
  displayOrder?: number;
}

// Queue types
export type QueueStatus =
  | 'WAITING'
  | 'NEAR_BY'
  | 'CALLED'
  | 'SEATED'
  | 'COMPLETED'
  | 'CANCELLED'
  | 'NO_SHOW';

export interface QueueEntry {
  id: string;
  restaurantId: string;
  customerId: string;
  partySize: number;
  queuePosition: number;
  status: QueueStatus;
  estimatedWaitTime?: number;
  erlang_c_estimate_mins?: number;
  aiConfidence?: string;
  aiLikelyTable?: string;
  has_accessibility_needs?: boolean;
  is_vip?: boolean;
  join_channel?: string;
  fairnessScore?: number;
  specialRequests?: string;
  arrivalDeadlineAt?: string;
  joinedAt: string;
  calledAt?: string;
  seatedAt?: string;
  tableId?: string;
  restaurant?: {
    name: string;
    phone: string;
    address?: string;
    averageWaitTime?: number;
    avgWaitTime?: number;
  };
  user?: {
    id: string;
    fullName: string;
    name?: string;
    phone?: string;
  };
  customer?: {
    id: string;
    fullName: string;
    phone?: string;
  };
  table?: {
    id: string;
    tableNumber: string;
    number?: string;
  };
  guestName?: string;
  guestPhone?: string;
  currentPosition?: number;
  position?: number;
  canLeave?: boolean;
}

export interface JoinQueueInput {
  restaurantId: string;
  partySize: number;
  specialRequests?: string;
}

// Booking types
export type BookingStatus = 'PENDING' | 'CONFIRMED' | 'CANCELLED' | 'COMPLETED' | 'NO_SHOW';

export interface Booking {
  id: string;
  restaurantId: string;
  customerId: string;
  tableId?: string;
  bookingDate: string;
  bookingTime: string;
  partySize: number;
  status: BookingStatus;
  specialRequests?: string;
  tablePreference?: string;
  confirmationCode: string;
  createdAt: string;
  restaurant?: {
    id: string;
    name: string;
    address: string;
    coverImage?: string;
    phone: string;
  };
  table?: {
    tableNumber: string;
    capacity: number;
  };
  customer?: {
    id: string;
    fullName: string;
    phone?: string;
    email?: string;
  };
}

export interface CreateBookingInput {
  restaurantId: string;
  bookingDate: string;
  bookingTime: string;
  partySize: number;
  tablePreference?: string;
  specialRequests?: string;
}

// Order types
export type OrderType = 'PRE_ORDER' | 'DINE_IN';
export type OrderStatus = 'PLACED' | 'CONFIRMED' | 'PREPARING' | 'READY' | 'SERVED' | 'COMPLETED' | 'CANCELLED';
export type PaymentStatus = 'PENDING' | 'PAID' | 'FAILED' | 'REFUNDED';

export interface Order {
  id: string;
  orderNumber: string;
  restaurantId: string;
  customerId: string;
  tableId?: string;
  bookingId?: string;
  queueId?: string;
  orderType: OrderType;
  status: OrderStatus;
  totalAmount: number;
  taxAmount: number;
  discountAmount: number;
  specialInstructions?: string;
  paymentStatus: PaymentStatus;
  paymentMethod?: string;
  estimatedReadyAt?: string;
  preparedAt?: string;
  servedAt?: string;
  createdAt: string;
  items: OrderItem[];
  restaurant?: {
    name: string;
    phone: string;
    coverImage?: string;
  };
  table?: {
    tableNumber: string;
  };
  customer?: {
    id: string;
    fullName: string;
    phone?: string;
  };
}

export interface OrderItem {
  id: string;
  orderId: string;
  menuItemId: string;
  quantity: number;
  priceAtOrder: number;
  customizations?: {
    portionSize?: PortionSize;
    [key: string]: any;
  };
  notes?: string;
  itemStatus?: 'PENDING' | 'PREPARING' | 'READY' | 'SERVED';
  preparedAt?: string;
  servedAt?: string;
  menuItem?: {
    name: string;
    imageUrl?: string;
    preparationTime?: number;
    dietaryTags?: string[];
    courseType?: string;
  };
}

export interface CreateOrderInput {
  restaurantId: string;
  orderType: OrderType;
  items: {
    menuItemId: string;
    quantity: number;
    customizations?: {
      portionSize?: PortionSize;
      [key: string]: any;
    };
    notes?: string;
  }[];
  bookingId?: string;
  queueId?: string;
  specialInstructions?: string;
}

// Cart types
export interface CartItem {
  id: string;
  menuItem: MenuItem;
  quantity: number;
  portionSize?: PortionSize;
  unitPrice: number;
  customizations?: {
    portionSize?: PortionSize;
    [key: string]: any;
  };
  notes?: string;
}

// Notification types
export interface Notification {
  id: string;
  userId: string;
  type: string;
  title: string;
  message: string;
  isRead: boolean;
  relatedEntityType?: string;
  relatedEntityId?: string;
  createdAt: string;
}

// Analytics types
export interface RestaurantAnalytics {
  todayOrders: number;
  todayRevenue: number;
  currentQueueLength: number;
  occupancyRate: number;
  occupiedTables: number;
  totalTables: number;
  todayBookings: number;
}

export interface AdminDashboard {
  totalRestaurants: number;
  pendingRestaurants: number;
  totalCustomers: number;
  todayBookings: number;
  todayOrders: number;
  todayRevenue: number;
  activeQueueEntries: number;
}

// API response types
export interface ApiResponse<T> {
  success: boolean;
  message?: string;
  data: T;
}

export interface ApiError {
  success: false;
  message: string;
  errors?: { field: string; message: string }[];
}
