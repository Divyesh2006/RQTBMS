import { Outlet, Link, useNavigate, useLocation } from 'react-router-dom';
import { useState } from 'react';
import { PendingApprovalPage } from '@/pages/restaurant/PendingApprovalPage';
import {
  Bell,
  Menu,
  X,
  LayoutDashboard,
  UtensilsCrossed,
  CalendarDays,
  ClipboardList,
  Users,
  Settings,
  LogOut,
  ChefHat,
  BarChart3,
  TableProperties,
  Receipt,
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { useAuthStore } from '@/store/authStore';
import { authService } from '@/services/authService';
import { cn } from '@/utils/cn';

const sidebarItems = [
  { path: '/manage', icon: LayoutDashboard, label: 'Dashboard', exact: true },
  { path: '/manage/tables', icon: TableProperties, label: 'Floor Plan' },
  { path: '/manage/queue', icon: Users, label: 'Queue' },
  { path: '/manage/kitchen', icon: ChefHat, label: 'Kitchen' },
  { path: '/manage/menu', icon: UtensilsCrossed, label: 'Menu' },
  { path: '/manage/billing', icon: Receipt, label: 'Billing' },
  { path: '/manage/bookings', icon: CalendarDays, label: 'Bookings' },
  { path: '/manage/orders', icon: ClipboardList, label: 'Orders' },
  { path: '/manage/analytics', icon: BarChart3, label: 'Analytics' },
  { path: '/manage/settings', icon: Settings, label: 'Settings' },
];

const mobileQuickNav = [
  { path: '/manage', icon: LayoutDashboard, label: 'Dash', exact: true },
  { path: '/manage/tables', icon: TableProperties, label: 'Floor' },
  { path: '/manage/queue', icon: Users, label: 'Queue' },
  { path: '/manage/kitchen', icon: ChefHat, label: 'Kitchen' },
  { path: '/manage/billing', icon: Receipt, label: 'Billing' },
];

export function RestaurantLayout() {
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const { user, logout } = useAuthStore();
  const navigate = useNavigate();
  const location = useLocation();

  // Guard: if restaurant is not yet approved, show pending/rejected screen
  const restaurant = user?.restaurants?.[0];
  if (restaurant && !restaurant.isApproved) {
    return <PendingApprovalPage />;
  }

  const handleLogout = async () => {
    try {
      await authService.logout();
    } catch (error) {
      // Ignore errors
    }
    logout();
    navigate('/login/restaurant');
  };

  const isActive = (path: string, exact = false) => {
    if (exact) return location.pathname === path;
    return location.pathname.startsWith(path);
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-neutral-50 via-white to-primary-50/20">
      {/* Mobile Header */}
      <header className="lg:hidden sticky top-0 z-40 bg-white/90 backdrop-blur-xl border-b border-neutral-200 shadow-[0_8px_20px_-16px_rgba(17,24,39,0.35)]">
        <div className="flex items-center justify-between h-16 px-4">
          <button
            onClick={() => setIsSidebarOpen(true)}
            className="p-2 rounded-lg hover:bg-neutral-100"
          >
            <Menu className="w-6 h-6" />
          </button>
          <Link to="/manage" className="flex items-center gap-2">
            <div className="w-8 h-8 bg-gradient-to-br from-primary to-primary-700 rounded-lg flex items-center justify-center shadow-glow">
              <span className="text-white font-bold">Q</span>
            </div>
            <span className="font-heading font-bold text-lg">QueueDine</span>
          </Link>
          <div className="flex items-center gap-2">
            <button className="w-9 h-9 rounded-xl border border-neutral-200 bg-white flex items-center justify-center">
              <Bell className="w-4 h-4 text-neutral-600" />
            </button>
            <div className="w-9 h-9 rounded-xl bg-neutral-100 flex items-center justify-center text-sm font-semibold text-neutral-700">
              {user?.fullName?.charAt(0) || 'U'}
            </div>
          </div>
        </div>
      </header>

      {/* Sidebar Overlay (Mobile) */}
      <AnimatePresence>
        {isSidebarOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="lg:hidden fixed inset-0 bg-black/50 z-50"
            onClick={() => setIsSidebarOpen(false)}
          />
        )}
      </AnimatePresence>

      {/* Sidebar */}
      <aside
        className={cn(
          'fixed top-0 left-0 z-50 h-full w-64 bg-white/95 backdrop-blur-xl border-r border-neutral-200 transform transition-transform duration-200 ease-in-out lg:translate-x-0',
          isSidebarOpen ? 'translate-x-0' : '-translate-x-full'
        )}
      >
        {/* Sidebar Header */}
        <div className="flex items-center justify-between h-16 px-4 border-b border-neutral-200">
          <Link to="/manage" className="flex items-center gap-2">
            <div className="w-10 h-10 bg-gradient-to-br from-primary to-primary-700 rounded-xl flex items-center justify-center shadow-glow">
              <span className="text-white font-bold text-xl">Q</span>
            </div>
            <span className="font-heading font-bold text-xl">QueueDine</span>
          </Link>
          <button
            onClick={() => setIsSidebarOpen(false)}
            className="lg:hidden p-2 rounded-lg hover:bg-neutral-100"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Restaurant Info */}
        <div className="p-4 border-b border-neutral-200">
          <p className="text-xs text-neutral-400 uppercase tracking-[0.12em] font-semibold">Managing</p>
          <p className="font-semibold text-neutral-900 truncate">
            {user?.restaurants?.[0]?.name || 'Your Restaurant'}
          </p>
        </div>

        {/* Navigation */}
        <nav className="p-4 space-y-1">
          {sidebarItems.map((item) => (
            <Link
              key={item.path}
              to={item.path}
              onClick={() => setIsSidebarOpen(false)}
              className={cn(
                'flex items-center gap-3 px-3 py-2.5 rounded-xl transition-colors font-medium',
                isActive(item.path, item.exact)
                  ? 'bg-gradient-to-r from-primary to-primary-700 text-white shadow-[0_12px_24px_-16px_rgba(40,48,214,0.9)]'
                  : 'text-neutral-600 hover:bg-neutral-100'
              )}
            >
              <item.icon className="w-5 h-5" />
              <span>{item.label}</span>
            </Link>
          ))}
        </nav>

        {/* User Section */}
        <div className="absolute bottom-0 left-0 right-0 p-4 border-t border-neutral-200">
          <div className="flex items-center gap-3 mb-3">
            <div className="w-10 h-10 bg-neutral-200 rounded-full flex items-center justify-center">
              <span className="text-neutral-600 font-medium">
                {user?.fullName?.charAt(0) || 'U'}
              </span>
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium text-neutral-900 truncate">
                {user?.fullName}
              </p>
              <p className="text-xs text-neutral-500 truncate">{user?.email}</p>
            </div>
          </div>
          <button
            onClick={handleLogout}
            className="flex items-center gap-2 w-full px-3 py-2 rounded-xl text-error hover:bg-red-50 transition-colors font-medium"
          >
            <LogOut className="w-5 h-5" />
            <span>Logout</span>
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="lg:ml-64 min-h-screen pb-20 lg:pb-0">
        <div className="p-4 lg:p-6">
          <Outlet />
        </div>
      </main>

      <nav className="lg:hidden fixed bottom-0 left-0 right-0 z-40 border-t border-neutral-200 bg-white/95 backdrop-blur-xl safe-area-pb">
        <div className="grid grid-cols-5 gap-1 px-2 py-2">
          {mobileQuickNav.map((item) => (
            <Link
              key={item.path}
              to={item.path}
              className={cn(
                'rounded-xl py-2 px-1 flex flex-col items-center justify-center gap-1 transition-colors',
                isActive(item.path, item.exact)
                  ? 'text-primary bg-primary-50'
                  : 'text-neutral-500 hover:text-primary'
              )}
            >
              <item.icon className="w-4 h-4" />
              <span className="text-[10px] font-semibold tracking-wide">{item.label}</span>
            </Link>
          ))}
        </div>
      </nav>
    </div>
  );
}
