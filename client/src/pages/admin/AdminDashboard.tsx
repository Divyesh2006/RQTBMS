import { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Store,
  Users,
  ClipboardList,
  TrendingUp,
  CheckCircle,
  XCircle,
  AlertCircle,
  Search,
  LogOut,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import { adminService, AdminRestaurant } from '@/services/adminService';
import { useAuthStore } from '@/store/authStore';
import { authService } from '@/services/authService';
import { useNavigate } from 'react-router-dom';
import { cn } from '@/utils/cn';
import { useSocket } from '@/hooks/useSocket';
import toast from 'react-hot-toast';

type Tab = 'overview' | 'pending' | 'approved' | 'all';

function StatCard({
  icon: Icon,
  label,
  value,
  color = 'primary',
}: {
  icon: React.ElementType;
  label: string;
  value: number | string;
  color?: string;
}) {
  const colors: Record<string, string> = {
    primary: 'bg-primary/10 text-primary',
    amber: 'bg-amber-100 text-amber-600',
    green: 'bg-green-100 text-green-600',
    blue: 'bg-blue-100 text-blue-600',
    purple: 'bg-purple-100 text-purple-600',
    red: 'bg-red-100 text-red-600',
  };
  return (
    <div className="bg-white rounded-xl p-5 shadow-sm border border-neutral-100">
      <div className={cn('w-10 h-10 rounded-lg flex items-center justify-center mb-3', colors[color] ?? colors.primary)}>
        <Icon className="w-5 h-5" />
      </div>
      <p className="text-2xl font-bold text-neutral-900">{value}</p>
      <p className="text-sm text-neutral-500 mt-0.5">{label}</p>
    </div>
  );
}

function RejectModal({
  restaurant,
  onConfirm,
  onClose,
}: {
  restaurant: AdminRestaurant;
  onConfirm: (reason: string) => void;
  onClose: () => void;
}) {
  const [reason, setReason] = useState('');
  return (
    <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
      <motion.div
        initial={{ scale: 0.95, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        className="bg-white rounded-2xl shadow-xl w-full max-w-md p-6"
      >
        <h3 className="text-lg font-bold text-neutral-900 mb-1">Reject Restaurant</h3>
        <p className="text-sm text-neutral-500 mb-4">
          Provide a reason for rejecting <span className="font-semibold">{restaurant.name}</span>. The owner will be notified.
        </p>
        <textarea
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          rows={4}
          placeholder="e.g. Incomplete information, duplicate listing, cannot verify address…"
          className="w-full border border-neutral-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-red-400 resize-none"
        />
        <div className="flex gap-3 mt-4">
          <button
            onClick={onClose}
            className="flex-1 px-4 py-2 rounded-lg border border-neutral-200 text-neutral-700 text-sm font-medium hover:bg-neutral-50"
          >
            Cancel
          </button>
          <button
            disabled={!reason.trim()}
            onClick={() => onConfirm(reason.trim())}
            className="flex-1 px-4 py-2 rounded-lg bg-red-500 text-white text-sm font-medium hover:bg-red-600 disabled:opacity-50"
          >
            Reject
          </button>
        </div>
      </motion.div>
    </div>
  );
}

function DeleteConfirmModal({
  restaurant,
  onConfirm,
  onClose,
}: {
  restaurant: AdminRestaurant;
  onConfirm: () => void;
  onClose: () => void;
}) {
  return (
    <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
      <motion.div
        initial={{ scale: 0.95, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        className="bg-white rounded-2xl shadow-xl w-full max-w-md p-6"
      >
        <div className="flex items-center gap-3 mb-4">
          <div className="w-12 h-12 rounded-full bg-red-100 flex items-center justify-center flex-shrink-0">
            <Trash2 className="w-6 h-6 text-red-600" />
          </div>
          <div>
            <h3 className="text-lg font-bold text-neutral-900">Delete Restaurant</h3>
            <p className="text-sm text-neutral-500">This action cannot be undone</p>
          </div>
        </div>
        <p className="text-sm text-neutral-600 mb-4">
          Are you sure you want to permanently delete <span className="font-semibold">{restaurant.name}</span>? 
          This will remove all restaurant data including orders, bookings, queue entries, tables, and menu items.
        </p>
        <div className="flex gap-3">
          <button
            onClick={onClose}
            className="flex-1 px-4 py-2 rounded-lg border border-neutral-200 text-neutral-700 text-sm font-medium hover:bg-neutral-50"
          >
            Cancel
          </button>
          <button
            onClick={onConfirm}
            className="flex-1 px-4 py-2 rounded-lg bg-red-500 text-white text-sm font-medium hover:bg-red-600"
          >
            Delete Permanently
          </button>
        </div>
      </motion.div>
    </div>
  );
}

function RestaurantCard({
  restaurant,
  onApprove,
  onReject,
  onSuspend,
  onReactivate,
  onDelete,
}: {
  restaurant: AdminRestaurant;
  onApprove: () => void;
  onReject: () => void;
  onSuspend: () => void;
  onReactivate: () => void;
  onDelete: () => void;
}) {
  const statusColor = restaurant.isApproved && restaurant.isActive
    ? 'text-green-600 bg-green-50'
    : !restaurant.isApproved && !restaurant.isActive
    ? 'text-red-600 bg-red-50'
    : 'text-amber-600 bg-amber-50';

  const statusLabel = restaurant.isApproved && restaurant.isActive
    ? 'Approved'
    : !restaurant.isApproved && !restaurant.isActive
    ? 'Rejected'
    : 'Pending';

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      className="bg-white rounded-xl border border-neutral-100 shadow-sm p-5"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <h3 className="font-semibold text-neutral-900 truncate">{restaurant.name}</h3>
            <span className={cn('text-xs font-medium px-2 py-0.5 rounded-full', statusColor)}>
              {statusLabel}
            </span>
          </div>
          <p className="text-sm text-neutral-500 mt-0.5 truncate">{restaurant.address}</p>
          {restaurant.cuisineType && (
            <p className="text-xs text-neutral-400 mt-0.5">{restaurant.cuisineType}</p>
          )}
        </div>
        {restaurant.coverImage && (
          <img
            src={restaurant.coverImage}
            alt={restaurant.name}
            className="w-14 h-14 rounded-lg object-cover flex-shrink-0"
          />
        )}
      </div>

      {/* Owner info */}
      <div className="mt-3 pt-3 border-t border-neutral-100">
        <p className="text-xs text-neutral-500">
          Owner: <span className="font-medium text-neutral-700">{restaurant.owner.fullName}</span>
          {' · '}
          <a href={`mailto:${restaurant.owner.email}`} className="text-primary hover:underline">
            {restaurant.owner.email}
          </a>
          {restaurant.owner.phone && <> · {restaurant.owner.phone}</>}
        </p>
        <p className="text-xs text-neutral-400 mt-0.5">
          Registered: {new Date(restaurant.createdAt).toLocaleDateString()}
          {' · '}{restaurant._count.tables} tables
        </p>
        {restaurant.rejectionReason && (
          <p className="text-xs text-red-500 mt-1">
            Rejection reason: {restaurant.rejectionReason}
          </p>
        )}
      </div>

      {/* Actions */}
      <div className="flex gap-2 mt-3 flex-wrap">
        {!restaurant.isApproved && (
          <button
            onClick={onApprove}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-green-500 text-white text-xs font-medium rounded-lg hover:bg-green-600 transition-colors"
          >
            <CheckCircle className="w-3.5 h-3.5" />
            Approve
          </button>
        )}
        {!restaurant.isApproved && restaurant.isActive && (
          <button
            onClick={onReject}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-red-500 text-white text-xs font-medium rounded-lg hover:bg-red-600 transition-colors"
          >
            <XCircle className="w-3.5 h-3.5" />
            Reject
          </button>
        )}
        {restaurant.isApproved && restaurant.isActive && (
          <button
            onClick={onSuspend}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-amber-500 text-white text-xs font-medium rounded-lg hover:bg-amber-600 transition-colors"
          >
            <AlertCircle className="w-3.5 h-3.5" />
            Suspend
          </button>
        )}
        {restaurant.isApproved && !restaurant.isActive && (
          <button
            onClick={onReactivate}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-blue-500 text-white text-xs font-medium rounded-lg hover:bg-blue-600 transition-colors"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Reactivate
          </button>
        )}
        {!restaurant.isApproved && !restaurant.isActive && (
          <button
            onClick={onApprove}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-green-500 text-white text-xs font-medium rounded-lg hover:bg-green-600 transition-colors"
          >
            <CheckCircle className="w-3.5 h-3.5" />
            Approve Anyway
          </button>
        )}
        <button
          onClick={onDelete}
          className="flex items-center gap-1.5 px-3 py-1.5 bg-neutral-700 text-white text-xs font-medium rounded-lg hover:bg-neutral-800 transition-colors ml-auto"
        >
          <Trash2 className="w-3.5 h-3.5" />
          Delete
        </button>
      </div>
    </motion.div>
  );
}

function PendingRestaurantsList({
  onApprove,
  onReject,
}: {
  onApprove: (id: string) => void;
  onReject: (restaurant: AdminRestaurant) => void;
}) {
  const { data: pendingRestaurants = [], isLoading } = useQuery({
    queryKey: ['admin-restaurants-pending-preview'],
    queryFn: () => adminService.getRestaurants('pending'),
  });

  if (isLoading) {
    return <div className="text-center py-8 text-neutral-400">Loading pending restaurants...</div>;
  }

  if (pendingRestaurants.length === 0) {
    return <div className="text-center py-8 text-neutral-400">No pending restaurants</div>;
  }

  return (
    <div className="space-y-3">
      {pendingRestaurants.slice(0, 5).map((restaurant) => (
        <div
          key={restaurant.id}
          className="flex items-center justify-between p-4 bg-neutral-50 rounded-lg hover:bg-neutral-100 transition-colors"
        >
          <div className="flex items-center gap-3 flex-1 min-w-0">
            {restaurant.coverImage && (
              <img
                src={restaurant.coverImage}
                alt={restaurant.name}
                className="w-12 h-12 rounded-lg object-cover flex-shrink-0"
              />
            )}
            <div className="flex-1 min-w-0">
              <h4 className="font-semibold text-neutral-900 truncate">{restaurant.name}</h4>
              <p className="text-sm text-neutral-500 truncate">{restaurant.address}</p>
              <p className="text-xs text-neutral-400 mt-0.5">
                Owner: {restaurant.owner.fullName} · {restaurant.owner.email}
              </p>
            </div>
          </div>
          <div className="flex gap-2 flex-shrink-0 ml-3">
            <button
              onClick={() => onApprove(restaurant.id)}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-green-500 text-white text-xs font-medium rounded-lg hover:bg-green-600 transition-colors"
              title="Approve"
            >
              <CheckCircle className="w-3.5 h-3.5" />
              Approve
            </button>
            <button
              onClick={() => onReject(restaurant)}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-red-500 text-white text-xs font-medium rounded-lg hover:bg-red-600 transition-colors"
              title="Reject"
            >
              <XCircle className="w-3.5 h-3.5" />
              Reject
            </button>
          </div>
        </div>
      ))}
    </div>
  );
}

export function AdminDashboard() {
  const [tab, setTab] = useState<Tab>('overview');
  const [search, setSearch] = useState('');
  const [rejectTarget, setRejectTarget] = useState<AdminRestaurant | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<AdminRestaurant | null>(null);
  const { logout } = useAuthStore();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { joinAdmin, on } = useSocket();

  // Join admin room for real-time updates
  useEffect(() => {
    joinAdmin();

    // Listen for new restaurant registrations
    const unsubscribeNewRestaurant = on('restaurant:registered', (data: any) => {
      toast.success(`New restaurant registered: ${data.name}`);
      qc.invalidateQueries({ queryKey: ['admin-restaurants'] });
      qc.invalidateQueries({ queryKey: ['admin-stats'] });
    });

    // Listen for restaurant updates
    const unsubscribeUpdated = on('restaurant:updated', () => {
      qc.invalidateQueries({ queryKey: ['admin-restaurants'] });
      qc.invalidateQueries({ queryKey: ['admin-stats'] });
    });

    return () => {
      unsubscribeNewRestaurant();
      unsubscribeUpdated();
    };
  }, [joinAdmin, on, qc]);

  const statusMap: Record<Tab, 'pending' | 'approved' | 'all' | undefined> = {
    overview: undefined,
    pending: 'pending',
    approved: 'approved',
    all: 'all',
  };

  const { data: stats } = useQuery({
    queryKey: ['admin-stats'],
    queryFn: () => adminService.getDashboardStats(),
    refetchInterval: 30_000,
  });

  const { data: restaurants = [], isLoading } = useQuery({
    queryKey: ['admin-restaurants', tab, search],
    queryFn: () => (tab !== 'overview' ? adminService.getRestaurants(statusMap[tab], search || undefined) : Promise.resolve([])),
    enabled: tab !== 'overview',
  });

  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ['admin-restaurants'] });
    qc.invalidateQueries({ queryKey: ['admin-stats'] });
  };

  const approveMutation = useMutation({
    mutationFn: (id: string) => adminService.approveRestaurant(id),
    onSuccess: invalidate,
  });

  const rejectMutation = useMutation({
    mutationFn: ({ id, reason }: { id: string; reason: string }) =>
      adminService.rejectRestaurant(id, reason),
    onSuccess: () => { invalidate(); setRejectTarget(null); },
  });

  const suspendMutation = useMutation({
    mutationFn: (id: string) => adminService.suspendRestaurant(id),
    onSuccess: invalidate,
  });

  const reactivateMutation = useMutation({
    mutationFn: (id: string) => adminService.reactivateRestaurant(id),
    onSuccess: invalidate,
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => adminService.deleteRestaurant(id),
    onSuccess: () => {
      invalidate();
      setDeleteTarget(null);
      toast.success('Restaurant deleted successfully');
    },
    onError: () => {
      toast.error('Failed to delete restaurant');
    },
  });

  const handleLogout = async () => {
    try { await authService.logout(); } catch {}
    logout();
    navigate('/login');
  };

  const tabs: { id: Tab; label: string; badge?: number }[] = [
    { id: 'overview', label: 'Overview' },
    { id: 'pending', label: 'Pending', badge: stats?.pendingRestaurants },
    { id: 'approved', label: 'Approved' },
    { id: 'all', label: 'All Restaurants' },
  ];

  return (
    <div className="min-h-screen bg-[#f4f5f9] lg:flex">
      <aside className="hidden lg:flex w-64 flex-col border-r border-neutral-200 bg-white">
        <div className="h-20 px-6 flex items-center border-b border-neutral-200">
          <div className="w-10 h-10 rounded-xl bg-primary text-white flex items-center justify-center font-bold text-lg">Q</div>
          <div className="ml-3">
            <p className="font-heading font-bold text-xl text-primary leading-none">QueueDine</p>
            <p className="text-[11px] text-neutral-500 font-semibold tracking-wide mt-1">ADMIN</p>
          </div>
        </div>

        <nav className="p-4 space-y-1">
          <button
            onClick={() => setTab('overview')}
            className={cn(
              'w-full text-left px-4 py-3 rounded-xl text-sm font-semibold transition-colors',
              tab === 'overview' ? 'bg-primary text-white' : 'text-neutral-600 hover:bg-neutral-100'
            )}
          >
            Platform Overview
          </button>
          <button
            onClick={() => setTab('pending')}
            className={cn(
              'w-full text-left px-4 py-3 rounded-xl text-sm font-semibold transition-colors',
              tab === 'pending' ? 'bg-primary text-white' : 'text-neutral-600 hover:bg-neutral-100'
            )}
          >
            Partner Moderation
          </button>
          <button
            onClick={() => setTab('all')}
            className={cn(
              'w-full text-left px-4 py-3 rounded-xl text-sm font-semibold transition-colors',
              tab === 'all' ? 'bg-primary text-white' : 'text-neutral-600 hover:bg-neutral-100'
            )}
          >
            System Settings
          </button>
        </nav>

        <div className="mt-auto p-4 border-t border-neutral-200">
          <button
            onClick={handleLogout}
            className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-neutral-900 text-white text-sm font-semibold hover:bg-black transition-colors"
          >
            <LogOut className="w-4 h-4" /> Logout
          </button>
        </div>
      </aside>

      <div className="flex-1 min-w-0">
        <header className="sticky top-0 z-30 bg-white/90 backdrop-blur-xl border-b border-neutral-200">
          <div className="px-4 md:px-6 h-16 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 bg-primary rounded-xl flex items-center justify-center lg:hidden">
                <span className="text-white font-bold text-lg">Q</span>
              </div>
              <div>
                <span className="font-heading font-bold text-lg text-neutral-900">Platform Control Center</span>
                <p className="text-xs text-neutral-500">Manage restaurant lifecycle and platform-wide health metrics.</p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button className="hidden md:flex items-center gap-2 h-10 px-4 rounded-xl border border-neutral-200 text-sm font-semibold text-neutral-700 hover:border-primary hover:text-primary transition-colors">
                <ClipboardList className="w-4 h-4" /> Export Audit Log
              </button>
              <button
                onClick={() => {
                  qc.invalidateQueries({ queryKey: ['admin-restaurants'] });
                  qc.invalidateQueries({ queryKey: ['admin-stats'] });
                  toast.success('Live data refreshed');
                }}
                className="h-10 px-4 rounded-xl bg-primary text-white text-sm font-semibold hover:bg-primary-700 transition-colors"
              >
                Refresh Live Data
              </button>
            </div>
        </div>
        </header>

        <main className="p-4 md:p-6 space-y-6">
          {stats && (
            <div className="grid md:grid-cols-2 xl:grid-cols-4 gap-4">
              <StatCard icon={TrendingUp} label="Total Revenue (Today)" value={`₹${(stats.todayRevenue ?? 0).toFixed(2)}`} color="primary" />
              <StatCard icon={Store} label="Partner Venues" value={stats.totalRestaurants} color="blue" />
              <StatCard icon={AlertCircle} label="Pending Moderation" value={stats.pendingRestaurants} color="amber" />
              <StatCard icon={Users} label="Avg. Queue Health" value={`${Math.max(80, 100 - Math.floor(stats.activeQueueEntries / 6))}%`} color="green" />
            </div>
          )}

          <div className="bg-white rounded-2xl border border-neutral-200 shadow-sm">
            <div className="p-5 border-b border-neutral-100">
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div>
                  <h2 className="text-2xl font-heading font-extrabold text-neutral-900">Partner Moderation</h2>
                  <p className="text-sm text-neutral-500 mt-1">Review and manage restaurant onboarding and compliance state.</p>
                </div>

                <div className="flex flex-wrap gap-2">
                  {tabs.map((t) => (
                    <button
                      key={t.id}
                      onClick={() => setTab(t.id)}
                      className={cn(
                        'h-9 px-3 rounded-lg text-sm font-semibold transition-colors',
                        tab === t.id ? 'bg-primary text-white' : 'bg-neutral-100 text-neutral-600 hover:bg-neutral-200'
                      )}
                    >
                      {t.label}
                      {t.badge !== undefined && t.badge > 0 && (
                        <span className={cn('ml-1.5 text-[11px] px-1.5 py-0.5 rounded-full', tab === t.id ? 'bg-white/25' : 'bg-amber-200 text-amber-800')}>
                          {t.badge}
                        </span>
                      )}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="p-5">
              {tab !== 'overview' && (
                <div className="relative mb-4 max-w-md">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-neutral-400" />
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search restaurants..."
                    className="w-full pl-9 pr-4 py-2.5 rounded-xl border border-neutral-200 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40"
                  />
                </div>
              )}

              {tab === 'overview' && (
                <div className="space-y-4">
                  {stats && stats.pendingRestaurants > 0 ? (
                    <PendingRestaurantsList
                      onApprove={(id) => approveMutation.mutate(id)}
                      onReject={(r) => setRejectTarget(r)}
                    />
                  ) : (
                    <div className="py-16 text-center text-neutral-500">
                      <CheckCircle className="w-10 h-10 mx-auto text-emerald-500 mb-3" />
                      <p className="font-semibold">All partner applications are up to date.</p>
                    </div>
                  )}

                  {stats && (
                    <div className="grid md:grid-cols-3 gap-4 pt-2">
                      <div className="rounded-xl border border-neutral-200 p-4">
                        <p className="text-xs uppercase tracking-[0.1em] text-neutral-500 font-semibold">Today Bookings</p>
                        <p className="text-2xl font-extrabold text-neutral-900 mt-1">{stats.todayBookings}</p>
                      </div>
                      <div className="rounded-xl border border-neutral-200 p-4">
                        <p className="text-xs uppercase tracking-[0.1em] text-neutral-500 font-semibold">Today Orders</p>
                        <p className="text-2xl font-extrabold text-neutral-900 mt-1">{stats.todayOrders}</p>
                      </div>
                      <div className="rounded-xl border border-neutral-200 p-4">
                        <p className="text-xs uppercase tracking-[0.1em] text-neutral-500 font-semibold">Active Queue Entries</p>
                        <p className="text-2xl font-extrabold text-neutral-900 mt-1">{stats.activeQueueEntries}</p>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {tab !== 'overview' && (
                <>
                  {isLoading ? (
                    <div className="flex items-center justify-center py-16 text-neutral-400">Loading…</div>
                  ) : restaurants.length === 0 ? (
                    <div className="flex flex-col items-center justify-center py-16 text-neutral-400">
                      <Store className="w-12 h-12 mb-3 opacity-30" />
                      <p className="text-sm">No restaurants found</p>
                    </div>
                  ) : (
                    <div className="grid md:grid-cols-2 gap-4">
                      <AnimatePresence>
                        {restaurants.map((r) => (
                          <RestaurantCard
                            key={r.id}
                            restaurant={r}
                            onApprove={() => approveMutation.mutate(r.id)}
                            onReject={() => setRejectTarget(r)}
                            onSuspend={() => suspendMutation.mutate(r.id)}
                            onReactivate={() => reactivateMutation.mutate(r.id)}
                            onDelete={() => setDeleteTarget(r)}
                          />
                        ))}
                      </AnimatePresence>
                    </div>
                  )}
                </>
              )}
            </div>
          </div>
        </main>
      </div>

      <AnimatePresence>
        {rejectTarget && (
          <RejectModal
            restaurant={rejectTarget}
            onClose={() => setRejectTarget(null)}
            onConfirm={(reason) => rejectMutation.mutate({ id: rejectTarget.id, reason })}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {deleteTarget && (
          <DeleteConfirmModal
            restaurant={deleteTarget}
            onClose={() => setDeleteTarget(null)}
            onConfirm={() => deleteMutation.mutate(deleteTarget.id)}
          />
        )}
      </AnimatePresence>
    </div>
  );
}
