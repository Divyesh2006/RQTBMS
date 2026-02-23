import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { motion } from 'framer-motion';
import {
  Users,
  Clock,
  Calendar,
  ShoppingBag,
  TrendingUp,
  ArrowUpRight,
  ArrowDownRight,
  AlertCircle,
  Thermometer,
  Zap,
  Layout,
  Sparkles,
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle, Skeleton, Badge } from '@/components/ui';
import { useState } from 'react';
import { restaurantService } from '@/services/restaurantService';
import { useAuthStore } from '@/store/authStore';
import { useSocket } from '@/hooks/useSocket';
import toast from 'react-hot-toast';

export function RestaurantDashboard() {
  const user = useAuthStore((state) => state.user);
  const restaurantId = user?.restaurantId;
  const queryClient = useQueryClient();
  const { socket, joinRestaurantManagement, on, off } = useSocket();
  const [atRiskCustomers, setAtRiskCustomers] = useState<any[]>([]);

  const { data: aiStaffing } = useQuery({
    queryKey: ['aiStaffing', restaurantId],
    queryFn: () => restaurantService.getStaffingRecommendations(restaurantId!),
    enabled: !!restaurantId,
  });

  const { data: prepAlerts } = useQuery({
    queryKey: ['prepAlerts', restaurantId],
    queryFn: () => restaurantService.getPrepAlerts(restaurantId!),
    enabled: !!restaurantId,
    refetchInterval: 30000,
  });

  const { data: stats, isLoading } = useQuery({
    queryKey: ['restaurantStats', restaurantId],
    queryFn: () => restaurantService.getDashboardStats(restaurantId!),
    enabled: !!restaurantId,
  });

  const { data: recentOrders } = useQuery({
    queryKey: ['recentOrders', restaurantId],
    queryFn: () => restaurantService.getOrders(restaurantId!, { limit: 5 }),
    enabled: !!restaurantId,
  });

  const { data: currentQueue } = useQuery({
    queryKey: ['currentQueue', restaurantId],
    queryFn: () => restaurantService.getQueue(restaurantId!),
    enabled: !!restaurantId,
    refetchInterval: 10000,
  });

  const { data: tables, isLoading: isTablesLoading } = useQuery({
    queryKey: ['tables', restaurantId],
    queryFn: () => restaurantService.getTables(restaurantId!),
    enabled: !!restaurantId,
    refetchInterval: 10000,
  });

  // Listen for real-time updates via WebSocket
  useEffect(() => {
    if (socket && restaurantId) {
      // Join restaurant management room
      joinRestaurantManagement(restaurantId);

      // Listen for table status changes
      const unsubscribeTable = on('table:status-changed', () => {
        queryClient.invalidateQueries({ queryKey: ['tables', restaurantId] });
        queryClient.invalidateQueries({ queryKey: ['restaurantStats', restaurantId] });
      });

      // Listen for new orders
      const unsubscribeOrder = on('new-order', (data) => {
        toast.success(`New order received: ${data.orderNumber}`);
        // Invalidate queries to refetch data
        queryClient.invalidateQueries({ queryKey: ['restaurantStats', restaurantId] });
        queryClient.invalidateQueries({ queryKey: ['recentOrders', restaurantId] });
        queryClient.invalidateQueries({ queryKey: ['tables', restaurantId] });
      });

      // Listen for new bookings
      const unsubscribeBooking = on('new-booking', (data) => {
        toast.success(`New booking: ${data.confirmationCode}`);
        queryClient.invalidateQueries({ queryKey: ['restaurantStats', restaurantId] });
      });

      // Listen for queue updates
      const unsubscribeQueue = on('queue:updated', () => {
        queryClient.invalidateQueries({ queryKey: ['currentQueue', restaurantId] });
      });

      // Listen for AI at-risk customers
      const unsubscribeAtRisk = on('at-risk-customers', (data: any) => {
        setAtRiskCustomers(data.customers);
        toast('⚠️ AI Detects At-Risk Customers!', { icon: '🤖' });
      });

      return () => {
        unsubscribeOrder?.();
        unsubscribeBooking?.();
        unsubscribeQueue?.();
        unsubscribeAtRisk?.();
        unsubscribeTable?.();
      };
    }
  }, [socket, restaurantId, queryClient, joinRestaurantManagement, on]);

  const statCards = [
    {
      title: 'Current Queue',
      value: currentQueue?.data?.length || 0,
      icon: Users,
      color: 'bg-primary-100 text-primary',
      change: '+5%',
      changeType: 'positive',
    },
    {
      title: 'Avg Wait Time',
      value: `${stats?.data?.avgWaitTime || 25} min`,
      icon: Clock,
      color: 'bg-secondary-100 text-secondary',
      change: '-2 min',
      changeType: 'positive',
    },
    {
      title: "Today's Bookings",
      value: stats?.data?.todayBookings || 0,
      icon: Calendar,
      color: 'bg-success/10 text-success',
      change: '+12%',
      changeType: 'positive',
    },
    {
      title: "Today's Revenue",
      value: `₹${stats?.data?.todayRevenue?.toFixed(2) || '0.00'}`,
      icon: ShoppingBag,
      color: 'bg-warning/10 text-warning',
      change: '+8%',
      changeType: 'positive',
    },
  ];

  if (isLoading || isTablesLoading) {
    return (
      <div className="space-y-6">
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[...Array(4)].map((_, i) => (
            <Skeleton key={i} className="h-32 rounded-xl" />
          ))}
        </div>
        <div className="grid lg:grid-cols-2 gap-6">
          <Skeleton className="h-80 rounded-xl" />
          <Skeleton className="h-80 rounded-xl" />
        </div>
      </div>
    );
  }

  const tableList = tables?.data || [];
  const freeTables = tableList.filter((t: any) => t.status === 'AVAILABLE');

  // Calculate next vacancy
  let nextVacancy: any = null;
  if (freeTables.length === 0) {
    const occupied = tableList
      .filter((t: any) => t.status === 'OCCUPIED' && t.estimatedFreeAt)
      .sort((a: any, b: any) => new Date(a.estimatedFreeAt).getTime() - new Date(b.estimatedFreeAt).getTime());

    if (occupied.length > 0) {
      const next = occupied[0];
      const mins = Math.max(1, Math.round((new Date(next.estimatedFreeAt).getTime() - Date.now()) / 60000));
      nextVacancy = {
        mins,
        tableNumber: next.tableNumber,
        stage: next.aiCurrentStage || 'Main'
      };
    }
  }

  return (
    <div className="space-y-6">
      {/* AI Intelligence Stats */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
        >
          <Card className="border-none shadow-xl bg-neutral-900 text-white overflow-hidden relative group">
            <div className="absolute top-0 right-0 p-6 opacity-10 group-hover:opacity-20 transition-opacity">
              <Zap className="w-16 h-16 text-primary" />
            </div>
            <CardContent className="p-8">
              <p className="text-xs font-black text-white/40 uppercase tracking-[0.2em] mb-4 flex items-center gap-2">
                <Sparkles className="w-3 h-3 text-primary animate-pulse" />
                Next Expected Vacancy
              </p>

              {freeTables.length > 0 ? (
                <div>
                  <p className="text-3xl font-black text-success mb-2">Free tables available</p>
                  <p className="text-sm font-medium text-white/60">Ready to seat {freeTables.length} guests immediately</p>
                </div>
              ) : nextVacancy ? (
                <div>
                  <p className="text-5xl font-black mb-3 tracking-tighter">
                    ~{nextVacancy.mins} <span className="text-xl text-white/40 font-bold">minutes</span>
                  </p>
                  <p className="text-sm font-medium text-white/70 bg-white/5 border border-white/10 rounded-xl px-4 py-2 inline-flex items-center gap-2">
                    <Layout className="w-4 h-4 text-primary" />
                    Based on Table {nextVacancy.tableNumber} ({nextVacancy.stage} stage)
                  </p>
                </div>
              ) : (
                <div>
                  <p className="text-3xl font-black text-white/40 mb-2">Analyzing Floor...</p>
                  <p className="text-sm font-medium text-white/50">Predicting turnovers in real-time</p>
                </div>
              )}
            </CardContent>
          </Card>
        </motion.div>
      </div>

      {/* Stats Cards */}
      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {statCards.map((stat, index) => (
          <motion.div
            key={stat.title}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: index * 0.1 }}
          >
            <Card>
              <CardContent className="p-4">
                <div className="flex items-start justify-between mb-4">
                  <div className={`p-2 rounded-lg ${stat.color}`}>
                    <stat.icon className="w-5 h-5" />
                  </div>
                  <div
                    className={`flex items-center gap-1 text-sm ${stat.changeType === 'positive' ? 'text-success' : 'text-error'
                      }`}
                  >
                    {stat.changeType === 'positive' ? (
                      <ArrowUpRight className="w-4 h-4" />
                    ) : (
                      <ArrowDownRight className="w-4 h-4" />
                    )}
                    <span>{stat.change}</span>
                  </div>
                </div>
                <div>
                  <p className="text-2xl font-bold text-neutral-900">{stat.value}</p>
                  <p className="text-sm text-neutral-500">{stat.title}</p>
                </div>
              </CardContent>
            </Card>
          </motion.div>
        ))}
      </div>

      <div className="grid lg:grid-cols-2 gap-6">
        {/* Current Queue */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Users className="w-5 h-5" />
              Current Queue
            </CardTitle>
          </CardHeader>
          <CardContent>
            {currentQueue?.data?.length === 0 ? (
              <p className="text-neutral-500 text-center py-8">
                No one in queue right now
              </p>
            ) : (
              <div className="space-y-3">
                {currentQueue?.data?.slice(0, 5).map((entry: any, index: number) => (
                  <div
                    key={entry.id}
                    className="flex items-center justify-between p-3 bg-neutral-50 rounded-lg"
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 bg-primary text-white rounded-full flex items-center justify-center text-sm font-medium">
                        {index + 1}
                      </div>
                      <div>
                        <p className="font-medium text-neutral-900">
                          {entry.user?.name || 'Guest'}
                        </p>
                        <p className="text-sm text-neutral-500">
                          Party of {entry.partySize}
                        </p>
                      </div>
                    </div>
                    <div className="text-right">
                      <p className="text-sm font-medium text-neutral-900">
                        ~{entry.estimatedWait || 15} min
                      </p>
                      <p className="text-xs text-neutral-500">
                        {new Date(entry.joinedAt).toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Recent Orders */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <ShoppingBag className="w-5 h-5" />
              Recent Orders
            </CardTitle>
          </CardHeader>
          <CardContent>
            {recentOrders?.data?.length === 0 ? (
              <p className="text-neutral-500 text-center py-8">
                No orders yet today
              </p>
            ) : (
              <div className="space-y-3">
                {recentOrders?.data?.slice(0, 5).map((order: any) => (
                  <div
                    key={order.id}
                    className="flex items-center justify-between p-3 bg-neutral-50 rounded-lg"
                  >
                    <div>
                      <p className="font-medium text-neutral-900">
                        Order #{order.id.slice(-6).toUpperCase()}
                      </p>
                      <p className="text-sm text-neutral-500">
                        {order.items?.length || 0} items
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="font-semibold text-primary">
                        ₹{order.total?.toFixed(2)}
                      </p>
                      <span
                        className={`text-xs px-2 py-0.5 rounded-full ${order.status === 'COMPLETED'
                          ? 'bg-success/10 text-success'
                          : order.status === 'PREPARING'
                            ? 'bg-warning/10 text-warning'
                            : 'bg-neutral-100 text-neutral-600'
                          }`}
                      >
                        {order.status}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* AI Action Center */}
      <div className="grid lg:grid-cols-3 gap-6">
        <Card className="lg:col-span-2 border-primary/20 bg-primary/5 outline outline-1 outline-primary/10">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-primary">
              <Sparkles className="w-5 h-5" />
              AI Action Center
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid md:grid-cols-2 gap-4">
              <div className="space-y-4">
                <h4 className="text-sm font-semibold flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 text-error" />
                  At-Risk Customers ({atRiskCustomers.length})
                </h4>
                {atRiskCustomers.length === 0 ? (
                  <p className="text-xs text-neutral-500">No customers currently flagged as at-risk.</p>
                ) : (
                  <div className="space-y-2">
                    {atRiskCustomers.map(c => (
                      <div key={c.customerId} className="p-2 bg-white rounded border border-error/20 flex justify-between items-center text-xs">
                        <span>{c.fullName} - {c.waitTime}m wait</span>
                        <Badge variant="danger" className="text-[10px]">{c.riskLevel}</Badge>
                      </div>
                    ))}
                  </div>
                )}
              </div>
              <div className="space-y-4">
                <h4 className="text-sm font-semibold flex items-center gap-2">
                  <Thermometer className="w-4 h-4 text-warning" />
                  Live Prep Heatmap
                </h4>
                {prepAlerts?.data?.length === 0 ? (
                  <p className="text-xs text-neutral-500">Insufficient interaction data for heatmap.</p>
                ) : (
                  <div className="space-y-2">
                    {prepAlerts?.data?.map((a: any) => (
                      <div key={a.itemName} className="p-2 bg-white rounded border border-warning/20 flex justify-between items-center text-xs">
                        <span>{a.itemName}</span>
                        <span className="text-warning font-medium">{a.recommendation}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-sm font-medium">Tomorrow's AI Staffing</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {aiStaffing?.data?.slice(0, 3).map((s: any) => (
                <div key={s.id} className="flex justify-between items-center text-xs">
                  <div>
                    <p className="font-semibold">{new Date(s.targetDate).getHours()}:00 - {s.predictedDemand}</p>
                    <p className="text-neutral-500">Rec: {s.recommendedStaffCount} staff</p>
                  </div>
                  <Sparkles className="w-3 h-3 text-primary" />
                </div>
              ))}
              <button className="w-full py-2 text-xs font-medium text-primary bg-primary/10 rounded-lg">
                View Full Forecast
              </button>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Quick Actions */}
      <Card>
        <CardHeader>
          <CardTitle>Quick Actions</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid sm:grid-cols-2 md:grid-cols-4 gap-4">
            <button className="p-4 bg-primary-50 rounded-xl text-left hover:bg-primary-100 transition-colors">
              <Users className="w-6 h-6 text-primary mb-2" />
              <p className="font-medium text-neutral-900">Call Next Guest</p>
              <p className="text-sm text-neutral-500">Notify queue</p>
            </button>
            <button className="p-4 bg-secondary-50 rounded-xl text-left hover:bg-secondary-100 transition-colors">
              <Calendar className="w-6 h-6 text-secondary mb-2" />
              <p className="font-medium text-neutral-900">View Bookings</p>
              <p className="text-sm text-neutral-500">Today's reservations</p>
            </button>
            <button className="p-4 bg-success/10 rounded-xl text-left hover:bg-success/20 transition-colors">
              <ShoppingBag className="w-6 h-6 text-success mb-2" />
              <p className="font-medium text-neutral-900">Kitchen View</p>
              <p className="text-sm text-neutral-500">Pending orders</p>
            </button>
            <button className="p-4 bg-warning/10 rounded-xl text-left hover:bg-warning/20 transition-colors">
              <TrendingUp className="w-6 h-6 text-warning mb-2" />
              <p className="font-medium text-neutral-900">Analytics</p>
              <p className="text-sm text-neutral-500">View reports</p>
            </button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
