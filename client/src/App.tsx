import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useAuthStore } from '@/store/authStore';

// Layouts
import { CustomerLayout } from '@/layouts/CustomerLayout';
import { RestaurantLayout } from '@/layouts/RestaurantLayout';

// Pages
import { LandingPage } from '@/pages/LandingPage';
import { LoginPage } from '@/pages/auth/LoginPage';
import { RegisterCustomerPage } from '@/pages/auth/RegisterCustomerPage';
import { RegisterRestaurantPage } from '@/pages/auth/RegisterRestaurantPage';

// Customer Pages
import { HomePage } from '@/pages/customer/HomePage';
import { RestaurantDetailPage } from '@/pages/customer/RestaurantDetailPage';
import { QueueStatusPage } from '@/pages/customer/QueueStatusPage';
import { CartPage } from '@/pages/customer/CartPage';
import { OrdersPage } from '@/pages/customer/OrdersPage';
import { BookingsPage } from '@/pages/customer/BookingsPage';

// Restaurant Pages
import { RestaurantDashboard } from '@/pages/restaurant/RestaurantDashboard';
import { TablesPage } from '@/pages/restaurant/TablesPage';
import { MenuPage } from '@/pages/restaurant/MenuPage';
import { QueueManagementPage } from '@/pages/restaurant/QueueManagementPage';
import { KitchenDisplayPage } from '@/pages/restaurant/KitchenDisplayPage';
import { BookingsPage as RestaurantBookingsPage } from '@/pages/restaurant/BookingsPage';
import { OrdersPage as RestaurantOrdersPage } from '@/pages/restaurant/OrdersPage';
import { AnalyticsPage } from '@/pages/restaurant/AnalyticsPage';
import { SettingsPage } from '@/pages/restaurant/SettingsPage';
import { NetworkStatus } from '@/components/ui';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 1000 * 60, // 1 minute
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
});

// Protected Route Component
function ProtectedRoute({
  children,
  allowedRoles,
}: {
  children: React.ReactNode;
  allowedRoles?: string[];
}) {
  const { isAuthenticated, user } = useAuthStore();

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  if (allowedRoles && user && !allowedRoles.includes(user.role)) {
    // Redirect based on role
    switch (user.role) {
      case 'ADMIN':
        return <Navigate to="/admin" replace />;
      case 'RESTAURANT_OWNER':
      case 'MANAGER':
      case 'KITCHEN_STAFF':
        return <Navigate to="/restaurant" replace />;
      default:
        return <Navigate to="/home" replace />;
    }
  }

  return <>{children}</>;
}

// Public Route (redirect if authenticated)
function PublicRoute({ children }: { children: React.ReactNode }) {
  const { isAuthenticated, user } = useAuthStore();

  if (isAuthenticated && user) {
    switch (user.role) {
      case 'ADMIN':
        return <Navigate to="/admin" replace />;
      case 'RESTAURANT_OWNER':
      case 'MANAGER':
      case 'KITCHEN_STAFF':
        return <Navigate to="/restaurant" replace />;
      default:
        return <Navigate to="/home" replace />;
    }
  }

  return <>{children}</>;
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter
        future={{
          v7_startTransition: true,
          v7_relativeSplatPath: true,
        }}
      >
        <Routes>
          {/* Public Routes */}
          <Route
            path="/"
            element={
              <PublicRoute>
                <LandingPage />
              </PublicRoute>
            }
          />
          <Route
            path="/login"
            element={
              <PublicRoute>
                <LoginPage />
              </PublicRoute>
            }
          />
          <Route
            path="/register"
            element={
              <PublicRoute>
                <RegisterCustomerPage />
              </PublicRoute>
            }
          />
          <Route
            path="/register/restaurant"
            element={
              <PublicRoute>
                <RegisterRestaurantPage />
              </PublicRoute>
            }
          />

          {/* Customer Routes */}
          <Route
            path="/home"
            element={
              <ProtectedRoute allowedRoles={['CUSTOMER']}>
                <CustomerLayout />
              </ProtectedRoute>
            }
          >
            <Route index element={<HomePage />} />
          </Route>

          <Route
            path="/restaurant/:id"
            element={
              <ProtectedRoute allowedRoles={['CUSTOMER']}>
                <CustomerLayout />
              </ProtectedRoute>
            }
          >
            <Route index element={<RestaurantDetailPage />} />
          </Route>

          <Route
            path="/queue"
            element={
              <ProtectedRoute allowedRoles={['CUSTOMER']}>
                <CustomerLayout />
              </ProtectedRoute>
            }
          >
            <Route index element={<QueueStatusPage />} />
          </Route>

          <Route
            path="/cart"
            element={
              <ProtectedRoute allowedRoles={['CUSTOMER']}>
                <CustomerLayout />
              </ProtectedRoute>
            }
          >
            <Route index element={<CartPage />} />
          </Route>

          <Route
            path="/orders"
            element={
              <ProtectedRoute allowedRoles={['CUSTOMER']}>
                <CustomerLayout />
              </ProtectedRoute>
            }
          >
            <Route index element={<OrdersPage />} />
          </Route>

          <Route
            path="/bookings"
            element={
              <ProtectedRoute allowedRoles={['CUSTOMER']}>
                <CustomerLayout />
              </ProtectedRoute>
            }
          >
            <Route index element={<BookingsPage />} />
          </Route>

          {/* Restaurant Routes */}
          <Route
            path="/restaurant"
            element={
              <ProtectedRoute
                allowedRoles={['RESTAURANT_OWNER', 'MANAGER', 'KITCHEN_STAFF']}
              >
                <RestaurantLayout />
              </ProtectedRoute>
            }
          >
            <Route index element={<RestaurantDashboard />} />
            <Route path="tables" element={<TablesPage />} />
            <Route path="menu" element={<MenuPage />} />
            <Route path="queue" element={<QueueManagementPage />} />
            <Route path="kitchen" element={<KitchenDisplayPage />} />
            <Route path="bookings" element={<RestaurantBookingsPage />} />
            <Route path="orders" element={<RestaurantOrdersPage />} />
            <Route path="analytics" element={<AnalyticsPage />} />
            <Route path="settings" element={<SettingsPage />} />
          </Route>

          {/* Admin Routes */}
          <Route
            path="/admin"
            element={
              <ProtectedRoute allowedRoles={['ADMIN']}>
                <div className="p-8">
                  <h1 className="text-2xl font-bold">Admin Dashboard</h1>
                  <p className="text-neutral-600">Admin panel coming soon...</p>
                </div>
              </ProtectedRoute>
            }
          />

          {/* 404 */}
          <Route
            path="*"
            element={
              <div className="min-h-screen flex items-center justify-center">
                <div className="text-center">
                  <h1 className="text-6xl font-bold text-neutral-900">404</h1>
                  <p className="text-neutral-600 mt-2">Page not found</p>
                  <a href="/" className="text-primary mt-4 inline-block">
                    Go home
                  </a>
                </div>
              </div>
            }
          />
        </Routes>
        <NetworkStatus />
      </BrowserRouter>
    </QueryClientProvider>
  );
}

export default App;
