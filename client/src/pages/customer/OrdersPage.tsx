import { useEffect, useState, useMemo } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  CheckCircle, XCircle, Clock, Search, Users, Utensils,
  RotateCcw, ChevronRight, Sparkles, Calendar, MapPin,
} from 'lucide-react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Skeleton } from '@/components/ui';
import { customerService } from '@/services/customerService';
import { useSocket } from '@/hooks/useSocket';
import { cn } from '@/utils/cn';
import type { Order, Booking } from '@/types';
import toast from 'react-hot-toast';

/* â”€â”€â”€ helpers â”€â”€â”€ */
type Tab = 'all' | 'bookings' | 'orders';

function fmtDateTime(dateStr: string, timeStr?: string) {
  const d = new Date(dateStr);
  const date = d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
  return timeStr ? `${date} â€¢ ${timeStr}` : date;
}

function orderProgress(status: Order['status']): number {
  if (['PLACED', 'CONFIRMED'].includes(status)) return 0;
  if (status === 'PREPARING') return 1;
  return 2; // READY / SERVED / COMPLETED
}

function bookingProgress(status: Booking['status']): number {
  if (status === 'PENDING') return 0;
  if (status === 'CONFIRMED') return 1;
  if (status === 'COMPLETED') return 2;
  return -1; // cancelled / no-show
}

/* â”€â”€â”€ Progress dots (3 steps) â”€â”€â”€ */
function StepDots({
  steps,
  active,
  cancelled = false,
}: {
  steps: string[];
  active: number;
  cancelled?: boolean;
}) {
  return (
    <div>
      <div className="flex items-center gap-1">
        {steps.map((_, i) => {
          const done = !cancelled && i <= active;
          const isActive = !cancelled && i === active;
          return (
            <div key={i} className="flex items-center flex-1 last:flex-none">
              <div
                className={cn(
                  'w-7 h-7 rounded-full flex items-center justify-center flex-shrink-0 transition-all',
                  cancelled
                    ? 'bg-neutral-100 text-neutral-400'
                    : done
                    ? 'bg-primary text-white shadow-[0_0_0_3px_rgba(40,48,214,0.15)]'
                    : 'bg-neutral-200 text-neutral-400',
                  isActive && !cancelled && 'ring-2 ring-primary ring-offset-1'
                )}
              >
                {done && !cancelled ? (
                  <CheckCircle className="w-3.5 h-3.5" />
                ) : (
                  <span className="w-2 h-2 rounded-full bg-current" />
                )}
              </div>
              {i < steps.length - 1 && (
                <div
                  className={cn(
                    'h-0.5 flex-1 mx-1 rounded-full',
                    !cancelled && i < active ? 'bg-primary' : 'bg-neutral-200'
                  )}
                />
              )}
            </div>
          );
        })}
      </div>
      <div className="flex justify-between mt-1.5">
        {steps.map((label, i) => (
          <span
            key={i}
            className={cn(
              'text-[9px] font-black uppercase tracking-wider',
              !cancelled && i <= active ? 'text-primary' : 'text-neutral-400'
            )}
          >
            {label}
          </span>
        ))}
      </div>
    </div>
  );
}

/* â”€â”€â”€ Status badge â”€â”€â”€ */
function StatusBadge({ status }: { status: string }) {
  const s = status.toUpperCase();
  const completed = ['COMPLETED', 'SERVED'].includes(s);
  const cancelled = ['CANCELLED', 'NO_SHOW'].includes(s);
  const inProgress = ['PREPARING', 'CONFIRMED', 'PENDING', 'PLACED'].includes(s);
  const ready = s === 'READY';

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 text-[10px] font-black px-2.5 py-1 rounded-full border',
        completed && 'bg-neutral-50 border-neutral-200 text-neutral-600',
        cancelled && 'bg-red-50 border-red-200 text-red-500',
        inProgress && 'bg-indigo-50 border-indigo-200 text-primary',
        ready && 'bg-accent/10 border-accent/20 text-accent',
        !completed && !cancelled && !inProgress && !ready && 'bg-neutral-50 border-neutral-200 text-neutral-500'
      )}
    >
      {completed && <CheckCircle className="w-3 h-3" />}
      {cancelled && <XCircle className="w-3 h-3" />}
      {inProgress && <Clock className="w-3 h-3" />}
      {ready && <Utensils className="w-3 h-3" />}
      {s === 'PLACED' || s === 'CONFIRMED' ? 'In Progress' : s.charAt(0) + s.slice(1).toLowerCase().replace('_', ' ')}
    </span>
  );
}

/* â”€â”€â”€ Booking card â”€â”€â”€ */
function BookingCard({ booking, index }: { booking: Booking; index: number }) {
  const navigate = useNavigate();
  const progress = bookingProgress(booking.status);
  const cancelled = ['CANCELLED', 'NO_SHOW'].includes(booking.status);

  return (
    <motion.div
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.04 }}
      className="bg-white rounded-2xl border border-neutral-100 shadow-sm overflow-hidden"
    >
      <div className="p-4">
        {/* Header */}
        <div className="flex items-start justify-between mb-3">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-full overflow-hidden bg-neutral-100 flex-shrink-0 border border-neutral-200">
              {booking.restaurant?.coverImage ? (
                <img src={booking.restaurant.coverImage} alt={booking.restaurant.name} className="w-full h-full object-cover" />
              ) : (
                <div className="w-full h-full flex items-center justify-center">
                  <MapPin className="w-5 h-5 text-neutral-400" />
                </div>
              )}
            </div>
            <div className="min-w-0">
              <h3 className="font-bold text-neutral-900 text-sm leading-tight truncate">
                {booking.restaurant?.name || 'Restaurant'}
              </h3>
              <div className="flex items-center gap-1 mt-0.5 text-neutral-400">
                <Calendar className="w-3 h-3 flex-shrink-0" />
                <span className="text-[10px]">
                  {fmtDateTime(booking.bookingDate, booking.bookingTime)}
                </span>
              </div>
            </div>
          </div>
          <StatusBadge status={booking.status} />
        </div>

        {/* Info row */}
        <div className="flex gap-2 mb-4">
          <div className="flex items-center gap-2 bg-neutral-50 border border-neutral-100 rounded-xl px-3 py-2 flex-1">
            <Users className="w-3.5 h-3.5 text-neutral-400 flex-shrink-0" />
            <div>
              <p className="text-[9px] font-black uppercase tracking-wider text-neutral-400">Party Size</p>
              <p className="text-xs font-bold text-neutral-900">{booking.partySize} People</p>
            </div>
          </div>
        </div>

        {/* Progress */}
        {!cancelled && (
          <div className="mb-4">
            <StepDots steps={['Booked', 'Seated', 'Paid']} active={progress} cancelled={cancelled} />
          </div>
        )}

        {/* Actions */}
        <div className="flex gap-2">
          <button
            onClick={() => navigate(`/restaurant/${booking.restaurantId}`)}
            className="flex-1 h-10 flex items-center justify-center gap-1.5 border border-neutral-200 rounded-xl text-xs font-bold text-neutral-700 hover:border-primary hover:text-primary transition-colors bg-white"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Re-book Table
          </button>
          <button className="w-10 h-10 rounded-xl border border-neutral-200 bg-neutral-50 flex items-center justify-center hover:border-primary hover:text-primary transition-colors">
            <ChevronRight className="w-4 h-4 text-neutral-500" />
          </button>
        </div>
      </div>
    </motion.div>
  );
}

/* â”€â”€â”€ Order card â”€â”€â”€ */
function OrderCard({ order, index }: { order: Order; index: number }) {
  const navigate = useNavigate();
  const progress = orderProgress(order.status);
  const cancelled = order.status === 'CANCELLED';
  const isActive = !['COMPLETED', 'CANCELLED', 'SERVED'].includes(order.status);
  const total = (order.totalAmount || 0) + (order.taxAmount || 0) - (order.discountAmount || 0);

  return (
    <motion.div
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.04 }}
      className="bg-white rounded-2xl border border-neutral-100 shadow-sm overflow-hidden"
    >
      <div className="p-4">
        {/* Header */}
        <div className="flex items-start justify-between mb-3">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-full overflow-hidden bg-neutral-100 flex-shrink-0 border border-neutral-200">
              {order.restaurant?.coverImage ? (
                <img src={order.restaurant.coverImage} alt={order.restaurant.name} className="w-full h-full object-cover" />
              ) : (
                <div className="w-full h-full flex items-center justify-center">
                  <Utensils className="w-5 h-5 text-neutral-400" />
                </div>
              )}
            </div>
            <div className="min-w-0">
              <h3 className="font-bold text-neutral-900 text-sm leading-tight truncate">
                {order.restaurant?.name || 'Restaurant'}
              </h3>
              <div className="flex items-center gap-1 mt-0.5 text-neutral-400">
                <Calendar className="w-3 h-3 flex-shrink-0" />
                <span className="text-[10px]">{fmtDateTime(order.createdAt)}</span>
              </div>
            </div>
          </div>
          <StatusBadge status={order.status} />
        </div>

        {/* Info row */}
        <div className="flex gap-2 mb-4">
          <div className="flex items-center gap-2 bg-neutral-50 border border-neutral-100 rounded-xl px-3 py-2 flex-1">
            <Utensils className="w-3.5 h-3.5 text-neutral-400 flex-shrink-0" />
            <div>
              <p className="text-[9px] font-black uppercase tracking-wider text-neutral-400">Total Paid</p>
              <p className="text-xs font-bold text-neutral-900">â‚¹{total.toFixed(2)}</p>
            </div>
          </div>
        </div>

        {/* Progress */}
        <div className="mb-4">
          <StepDots
            steps={['Ordered', 'Preparing', 'Ready']}
            active={progress}
            cancelled={cancelled}
          />
        </div>

        {/* Actions */}
        {isActive ? (
          <div className="flex gap-2">
            <button
              onClick={() => navigate('/queue')}
              className="flex-1 h-10 flex items-center justify-center gap-1.5 rounded-xl text-xs font-bold text-white bg-accent hover:brightness-105 transition-all shadow-sm"
            >
              <MapPin className="w-3.5 h-3.5" />
              Track Progress
            </button>
            <button className="w-10 h-10 rounded-xl border border-neutral-200 bg-neutral-50 flex items-center justify-center hover:border-accent hover:text-accent transition-colors">
              <ChevronRight className="w-4 h-4 text-neutral-500" />
            </button>
          </div>
        ) : !cancelled ? (
          <div className="flex gap-2">
            <button
              onClick={() => {
                if (order.restaurantId) navigate(`/restaurant/${order.restaurantId}`);
                else toast('Restaurant info unavailable');
              }}
              className="flex-1 h-10 flex items-center justify-center gap-1.5 border border-neutral-200 rounded-xl text-xs font-bold text-neutral-700 hover:border-primary hover:text-primary transition-colors bg-white"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Order Again
            </button>
            <button className="w-10 h-10 rounded-xl border border-neutral-200 bg-neutral-50 flex items-center justify-center hover:border-primary hover:text-primary transition-colors">
              <ChevronRight className="w-4 h-4 text-neutral-500" />
            </button>
          </div>
        ) : null}
      </div>
    </motion.div>
  );
}

/* â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•
   MAIN PAGE
â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â• */
export function OrdersPage() {
  const queryClient = useQueryClient();
  const { socket, on } = useSocket();
  const [searchParams, setSearchParams] = useSearchParams();
  const [activeTab, setActiveTab] = useState<Tab>((searchParams.get('tab') as Tab) || 'all');
  const [savedHours] = useState(() => (Math.random() * 15 + 8).toFixed(1));

  const { data: orders, isLoading: loadingOrders } = useQuery({
    queryKey: ['myOrders'],
    queryFn: () => customerService.getOrderHistory(),
  });

  const { data: bookings, isLoading: loadingBookings } = useQuery({
    queryKey: ['myBookings'],
    queryFn: () => customerService.getBookings(),
  });

  const isLoading = loadingOrders || loadingBookings;

  /* Live updates */
  useEffect(() => {
    if (!socket) return;
    const handlers = [
      on('order:updated', () => queryClient.invalidateQueries({ queryKey: ['myOrders'] })),
      on('booking:confirmed', () => queryClient.invalidateQueries({ queryKey: ['myBookings'] })),
      on('booking:rejected', () => queryClient.invalidateQueries({ queryKey: ['myBookings'] })),
      on('booking:updated', () => queryClient.invalidateQueries({ queryKey: ['myBookings'] })),
    ];
    return () => handlers.forEach((unsub) => unsub?.());
  }, [socket, queryClient, on]);

  /* Sync tab â†” search params */
  useEffect(() => {
    if (activeTab === 'all') setSearchParams({});
    else setSearchParams({ tab: activeTab });
  }, [activeTab, setSearchParams]);

  const orderList: Order[] = useMemo(() => orders || [], [orders]);
  const bookingList: Booking[] = useMemo(() => bookings || [], [bookings]);

  const totalEntries = useMemo(() => {
    if (activeTab === 'bookings') return bookingList.length;
    if (activeTab === 'orders') return orderList.length;
    return bookingList.length + orderList.length;
  }, [activeTab, bookingList, orderList]);

  /* Interleaved, sorted by date desc */
  type AnyEntry =
    | { kind: 'booking'; data: Booking; date: Date }
    | { kind: 'order'; data: Order; date: Date };

  const feed = useMemo<AnyEntry[]>(() => {
    const entries: AnyEntry[] = [];
    if (activeTab !== 'orders') {
      bookingList.forEach((b) =>
        entries.push({ kind: 'booking', data: b, date: new Date(b.createdAt || b.bookingDate) })
      );
    }
    if (activeTab !== 'bookings') {
      orderList.forEach((o) =>
        entries.push({ kind: 'order', data: o, date: new Date(o.createdAt) })
      );
    }
    return entries.sort((a, b) => b.date.getTime() - a.date.getTime());
  }, [activeTab, bookingList, orderList]);

  if (isLoading) {
    return (
      <div className="space-y-3 px-4 pt-4">
        <Skeleton className="h-8 w-32 rounded-xl" />
        <Skeleton className="h-36 rounded-2xl" />
        {[...Array(3)].map((_, i) => <Skeleton key={i} className="h-44 rounded-2xl" />)}
      </div>
    );
  }

  return (
    <div className="bg-[#f5f5f8] min-h-screen pb-24">

      {/* â”€â”€ HEADER â”€â”€ */}
      <div className="bg-[#f5f5f8] sticky top-0 z-20 px-4 pt-4 pb-3">
        <div className="flex items-center justify-between mb-3">
          <h1 className="text-2xl font-black text-neutral-900">History</h1>
          <button className="w-9 h-9 rounded-full bg-white border border-neutral-200 flex items-center justify-center shadow-sm">
            <Search className="w-4 h-4 text-neutral-500" />
          </button>
        </div>

        {/* Tabs */}
        <div className="flex gap-2">
          {(['all', 'bookings', 'orders'] as Tab[]).map((tab) => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={cn(
                'px-4 py-1.5 rounded-full text-xs font-bold border transition-all',
                activeTab === tab
                  ? 'bg-primary text-white border-primary shadow-sm'
                  : 'bg-white text-neutral-500 border-neutral-200 hover:border-primary hover:text-primary'
              )}
            >
              {tab === 'all' ? 'All Activity' : tab.charAt(0).toUpperCase() + tab.slice(1)}
            </button>
          ))}
        </div>
      </div>

      <div className="px-4 space-y-3">
        {/* â”€â”€ PREMIUM BANNER â”€â”€ */}
        <div className="bg-primary rounded-2xl p-5 relative overflow-hidden">
          {/* decorative clock */}
          <div className="absolute right-4 top-1/2 -translate-y-1/2 w-20 h-20 rounded-full border-[6px] border-white/10 flex items-center justify-center">
            <div className="w-14 h-14 rounded-full border-[5px] border-white/10" />
          </div>
          <div className="relative z-10">
            <span className="inline-flex items-center gap-1 bg-white/20 text-white text-[10px] font-bold px-2.5 py-1 rounded-full mb-2">
              <Sparkles className="w-3 h-3" />
              Premium Reward
            </span>
            <p className="text-white/80 text-xs font-semibold mb-1">You've saved {savedHours} hrs!</p>
            <h2 className="text-white font-black text-base leading-snug mb-1.5">
              Your AI-optimized dining history is growing.
            </h2>
            <p className="text-white/70 text-[11px] leading-relaxed mb-4">
              Keep booking through QueueDine to unlock VIP fast-track status at partner venues.
            </p>
            <button className="bg-white text-primary text-xs font-black px-4 py-2 rounded-xl hover:bg-neutral-50 transition-colors">
              View Analytics
            </button>
          </div>
        </div>

        {/* â”€â”€ SECTION HEADER â”€â”€ */}
        <div className="flex items-center justify-between pt-1">
          <span className="text-[10px] font-black uppercase tracking-[0.14em] text-neutral-500">
            Recent Activity
          </span>
          <span className="text-[10px] font-bold text-neutral-400">{totalEntries} Entries</span>
        </div>

        {/* â”€â”€ FEED â”€â”€ */}
        {feed.length === 0 ? (
          <div className="bg-white rounded-2xl border border-neutral-100 text-center py-12 shadow-sm">
            <div className="w-16 h-16 bg-neutral-100 rounded-full flex items-center justify-center mx-auto mb-4">
              <Utensils className="w-8 h-8 text-neutral-400" />
            </div>
            <p className="text-sm font-bold text-neutral-700 mb-1">No history yet</p>
            <p className="text-xs text-neutral-400">Your visits and orders will appear here</p>
          </div>
        ) : (
          <AnimatePresence>
            {feed.map((entry, i) =>
              entry.kind === 'booking' ? (
                <BookingCard key={`b-${entry.data.id}`} booking={entry.data} index={i} />
              ) : (
                <OrderCard key={`o-${entry.data.id}`} order={entry.data} index={i} />
              )
            )}
          </AnimatePresence>
        )}

        {/* â”€â”€ BOTTOM SUGGESTIVE BANNER â”€â”€ */}
        {feed.length > 0 && (
          <div className="bg-[#e4f9f9] border border-[#a8e6e6] rounded-2xl p-4 flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-accent/10 flex items-center justify-center flex-shrink-0">
              <RotateCcw className="w-4 h-4 text-accent" />
            </div>
            <div>
              <p className="text-sm font-black text-neutral-900">Craving something familiar?</p>
              <p className="text-xs text-neutral-500 mt-0.5">Quickly re-order from your favorites with one tap.</p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
