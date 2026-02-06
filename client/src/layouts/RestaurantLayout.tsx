import { Outlet, Link, useNavigate, useLocation } from 'react-router-dom';
import { useState } from 'react';
import {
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
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { useAuthStore } from '@/store/authStore';
import { authService } from '@/services/authService';
import { cn } from '@/utils/cn';

const sidebarItems = [
  { path: '/restaurant', icon: LayoutDashboard, label: 'Dashboard', exact: true },
  { path: '/restaurant/tables', icon: TableProperties, label: 'Tables' },
  { path: '/restaurant/menu', icon: UtensilsCrossed, label: 'Menu' },
  { path: '/restaurant/queue', icon: Users, label: 'Queue' },
  { path: '/restaurant/bookings', icon: CalendarDays, label: 'Bookings' },
  { path: '/restaurant/orders', icon: ClipboardList, label: 'Orders' },
  { path: '/restaurant/kitchen', icon: ChefHat, label: 'Kitchen' },
  { path: '/restaurant/analytics', icon: BarChart3, label: 'Analytics' },
  { path: '/restaurant/settings', icon: Settings, label: 'Settings' },
];

export function RestaurantLayout() {
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const { user, logout } = useAuthStore();
  const navigate = useNavigate();
  const location = useLocation();

  const handleLogout = async () => {
    try {
      await authService.logout();
    } catch (error) {
      // Ignore errors
    }
    logout();
    navigate('/login');
  };

  const isActive = (path: string, exact = false) => {
    if (exact) return location.pathname === path;
    return location.pathname.startsWith(path);
  };

  return (
    <div className="min-h-screen bg-neutral-50">
      {/* Mobile Header */}
      <header className="lg:hidden sticky top-0 z-40 bg-white border-b border-neutral-200">
        <div className="flex items-center justify-between h-16 px-4">
          <button
            onClick={() => setIsSidebarOpen(true)}
            className="p-2 rounded-lg hover:bg-neutral-100"
          >
            <Menu className="w-6 h-6" />
          </button>
          <Link to="/restaurant" className="flex items-center gap-2">
            <div className="w-8 h-8 bg-primary rounded-lg flex items-center justify-center">
              <span className="text-white font-bold">Q</span>
            </div>
            <span className="font-heading font-bold text-lg">QueueDine</span>
          </Link>
          <div className="w-10" /> {/* Spacer */}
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
          'fixed top-0 left-0 z-50 h-full w-64 bg-white border-r border-neutral-200 transform transition-transform duration-200 ease-in-out lg:translate-x-0',
          isSidebarOpen ? 'translate-x-0' : '-translate-x-full'
        )}
      >
        {/* Sidebar Header */}
        <div className="flex items-center justify-between h-16 px-4 border-b border-neutral-200">
          <Link to="/restaurant" className="flex items-center gap-2">
            <div className="w-10 h-10 bg-primary rounded-xl flex items-center justify-center">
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
          <p className="text-sm text-neutral-500">Managing</p>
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
                'flex items-center gap-3 px-3 py-2.5 rounded-lg transition-colors',
                isActive(item.path, item.exact)
                  ? 'bg-primary text-white'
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
            className="flex items-center gap-2 w-full px-3 py-2 rounded-lg text-danger hover:bg-red-50 transition-colors"
          >
            <LogOut className="w-5 h-5" />
            <span>Logout</span>
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="lg:ml-64 min-h-screen">
        <div className="p-4 lg:p-6">
          <Outlet />
        </div>
      </main>
    </div>
  );
}
