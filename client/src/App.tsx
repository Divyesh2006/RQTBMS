import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { Suspense, lazy, type ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useAuthStore } from '@/store/authStore';

// Layouts
import { CustomerLayout } from '@/layouts/CustomerLayout';
import { RestaurantLayout } from '@/layouts/RestaurantLayout';

import { NetworkStatus } from '@/components/ui';

// Pages (lazy-loaded for route-level code splitting)
const LandingPage = lazy(() =>
  import('@/pages/LandingPage').then((module) => ({ default: module.LandingPage }))
);
const RestaurantPartnerLanding = lazy(() =>
  import('@/pages/RestaurantPartnerLanding').then((module) => ({ default: module.RestaurantPartnerLanding }))
);
const AdminPortalLanding = lazy(() =>
  import('@/pages/AdminPortalLanding').then((module) => ({ default: module.AdminPortalLanding }))
);

const LoginPage = lazy(() =>
  import('@/pages/auth/LoginPage').then((module) => ({ default: module.LoginPage }))
);
const LoginCustomerPage = lazy(() =>
  import('@/pages/auth/LoginCustomerPage').then((module) => ({ default: module.LoginCustomerPage }))
);
const LoginRestaurantPage = lazy(() =>
  import('@/pages/auth/LoginRestaurantPage').then((module) => ({ default: module.LoginRestaurantPage }))
);
const LoginAdminPage = lazy(() =>
  import('@/pages/auth/LoginAdminPage').then((module) => ({ default: module.LoginAdminPage }))
);
const RegisterCustomerPage = lazy(() =>
  import('@/pages/auth/RegisterCustomerPage').then((module) => ({ default: module.RegisterCustomerPage }))
);
const RegisterRestaurantPage = lazy(() =>
  import('@/pages/auth/RegisterRestaurantPage').then((module) => ({ default: module.RegisterRestaurantPage }))
);

const HomePage = lazy(() =>
  import('@/pages/customer/HomePage').then((module) => ({ default: module.HomePage }))
);
const RestaurantDetailPage = lazy(() =>
  import('@/pages/customer/RestaurantDetailPage').then((module) => ({ default: module.RestaurantDetailPage }))
);
const QueueStatusPage = lazy(() =>
  import('@/pages/customer').then((module) => ({ default: module.QueueStatusPage }))
);
const CartPage = lazy(() =>
  import('@/pages/customer/CartPage').then((module) => ({ default: module.CartPage }))
);
const CustomerOrdersPage = lazy(() =>
  import('@/pages/customer/OrdersPage').then((module) => ({ default: module.OrdersPage }))
);
const CustomerBookingsPage = lazy(() =>
  import('@/pages/customer/BookingsPage').then((module) => ({ default: module.BookingsPage }))
);

const AdminDashboard = lazy(() =>
  import('@/pages/admin/AdminDashboard').then((module) => ({ default: module.AdminDashboard }))
);

const RestaurantDashboard = lazy(() =>
  import('@/pages/restaurant/RestaurantDashboard').then((module) => ({ default: module.RestaurantDashboard }))
);
const TablesPage = lazy(() =>
  import('@/pages/restaurant/TablesPage').then((module) => ({ default: module.TablesPage }))
);
const MenuPage = lazy(() =>
  import('@/pages/restaurant/MenuPage').then((module) => ({ default: module.MenuPage }))
);
const QueueManagementPage = lazy(() =>
  import('@/pages/restaurant/QueueManagementPage').then((module) => ({ default: module.QueueManagementPage }))
);
const KitchenDisplayPage = lazy(() =>
  import('@/pages/restaurant/KitchenDisplayPage').then((module) => ({ default: module.KitchenDisplayPage }))
);
const RestaurantBookingsPage = lazy(() =>
  import('@/pages/restaurant/BookingsPage').then((module) => ({ default: module.BookingsPage }))
);
const RestaurantOrdersPage = lazy(() =>
  import('@/pages/restaurant/OrdersPage').then((module) => ({ default: module.OrdersPage }))
);
const BillingPage = lazy(() =>
  import('@/pages/restaurant/BillingPage').then((module) => ({ default: module.BillingPage }))
);
const AnalyticsPage = lazy(() =>
  import('@/pages/restaurant/AnalyticsPage').then((module) => ({ default: module.AnalyticsPage }))
);
const SettingsPage = lazy(() =>
  import('@/pages/restaurant/SettingsPage').then((module) => ({ default: module.SettingsPage }))
);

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
  loginPath = '/login/customer',
}: {
  children: ReactNode;
  allowedRoles?: string[];
  loginPath?: string;
}) {
  const { isAuthenticated, user, _hasHydrated } = useAuthStore();

  // Wait for store hydration to complete
  if (!_hasHydrated) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary mx-auto mb-4"></div>
          <p className="text-neutral-600">Loading...</p>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to={loginPath} replace />;
  }

  if (allowedRoles && user && !allowedRoles.includes(user.role)) {
    // Redirect based on role
    switch (user.role) {
      case 'ADMIN':
        return <Navigate to="/admin" replace />;
      case 'RESTAURANT_OWNER':
      case 'MANAGER':
      case 'KITCHEN_STAFF':
        return <Navigate to="/manage" replace />;
      default:
        return <Navigate to="/home" replace />;
    }
  }

  return <>{children}</>;
}

function RouteLoader() {
  return (
    <div className="min-h-screen flex items-center justify-center">
      <div className="text-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary mx-auto mb-4"></div>
        <p className="text-neutral-600">Loading page...</p>
      </div>
    </div>
  );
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
        <Suspense fallback={<RouteLoader />}>
          <Routes>
            {/* Landing Pages - accessible to everyone */}
            <Route path="/" element={<LandingPage />} />
            <Route path="/partner" element={<RestaurantPartnerLanding />} />
            <Route path="/admin-portal" element={<AdminPortalLanding />} />

            {/* Login/Register Routes - accessible to everyone */}
            <Route path="/login" element={<LoginPage />} />
            <Route path="/login/customer" element={<LoginCustomerPage />} />
            <Route path="/login/restaurant" element={<LoginRestaurantPage />} />
            <Route path="/login/admin" element={<LoginAdminPage />} />
            <Route path="/register" element={<RegisterCustomerPage />} />
            <Route path="/register/restaurant" element={<RegisterRestaurantPage />} />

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
              <Route index element={<CustomerOrdersPage />} />
            </Route>

            <Route
              path="/bookings"
              element={
                <ProtectedRoute allowedRoles={['CUSTOMER']}>
                  <CustomerLayout />
                </ProtectedRoute>
              }
            >
              <Route index element={<CustomerBookingsPage />} />
            </Route>

            {/* Restaurant Staff Dashboard Routes */}
            <Route
              path="/manage"
              element={
                <ProtectedRoute
                  allowedRoles={['RESTAURANT_OWNER', 'MANAGER', 'KITCHEN_STAFF']}
                  loginPath="/login/restaurant"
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
              <Route path="billing" element={<BillingPage />} />
              <Route path="analytics" element={<AnalyticsPage />} />
              <Route path="settings" element={<SettingsPage />} />
            </Route>

            {/* Admin Routes */}
            <Route
              path="/admin"
              element={
                <ProtectedRoute allowedRoles={['ADMIN']} loginPath="/login/admin">
                  <AdminDashboard />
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
        </Suspense>
        <NetworkStatus />
      </BrowserRouter>
    </QueryClientProvider>
  );
}

export default App;
