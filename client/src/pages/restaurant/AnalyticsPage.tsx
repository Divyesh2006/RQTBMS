import { useQuery } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import {
  TrendingUp,
  TrendingDown,
  Users,
  ShoppingBag,
  DollarSign,
  Clock,
  Star,
  Calendar,
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle, Skeleton } from '@/components/ui';
import { restaurantService } from '@/services/restaurantService';
import { useAuthStore } from '@/store/authStore';

export function AnalyticsPage() {
  const user = useAuthStore((state) => state.user);
  const restaurantId = user?.restaurantId;

  const { data: stats, isLoading } = useQuery({
    queryKey: ['restaurantStats', restaurantId],
    queryFn: () => restaurantService.getDashboardStats(restaurantId!),
    enabled: !!restaurantId,
  });

  const analyticsData = stats?.data || {};

  const metrics = [
    {
      title: 'Total Revenue',
      value: `₹${analyticsData.totalRevenue?.toFixed(2) || '0.00'}`,
      change: '+12.5%',
      changeType: 'positive' as const,
      icon: DollarSign,
      color: 'bg-success/10 text-success',
    },
    {
      title: 'Total Orders',
      value: analyticsData.totalOrders || 0,
      change: '+8.2%',
      changeType: 'positive' as const,
      icon: ShoppingBag,
      color: 'bg-primary/10 text-primary',
    },
    {
      title: 'Total Customers',
      value: analyticsData.totalCustomers || 0,
      change: '+15.3%',
      changeType: 'positive' as const,
      icon: Users,
      color: 'bg-secondary/10 text-secondary',
    },
    {
      title: 'Avg Wait Time',
      value: `${analyticsData.avgWaitTime || 25} min`,
      change: '-3.1%',
      changeType: 'positive' as const,
      icon: Clock,
      color: 'bg-warning/10 text-warning',
    },
    {
      title: 'Today\'s Revenue',
      value: `₹${analyticsData.todayRevenue?.toFixed(2) || '0.00'}`,
      change: '+5.7%',
      changeType: 'positive' as const,
      icon: TrendingUp,
      color: 'bg-success/10 text-success',
    },
    {
      title: 'Today\'s Orders',
      value: analyticsData.todayOrders || 0,
      change: '+4.2%',
      changeType: 'positive' as const,
      icon: ShoppingBag,
      color: 'bg-primary/10 text-primary',
    },
    {
      title: 'Today\'s Bookings',
      value: analyticsData.todayBookings || 0,
      change: '+12%',
      changeType: 'positive' as const,
      icon: Calendar,
      color: 'bg-secondary/10 text-secondary',
    },
    {
      title: 'Rating',
      value: analyticsData.rating?.toFixed(1) || '4.5',
      change: '+0.2',
      changeType: 'positive' as const,
      icon: Star,
      color: 'bg-warning/10 text-warning',
    },
  ];

  if (isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-12 w-64" />
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[...Array(8)].map((_, i) => (
            <Skeleton key={i} className="h-32 rounded-xl" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-3xl font-heading font-bold text-neutral-900 mb-2">
          Analytics
        </h1>
        <p className="text-neutral-600">Track your restaurant's performance</p>
      </div>

      {/* Metrics Grid */}
      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {metrics.map((metric, index) => (
          <motion.div
            key={metric.title}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: index * 0.05 }}
          >
            <Card>
              <CardContent className="p-4">
                <div className="flex items-start justify-between mb-4">
                  <div className={`p-2 rounded-lg ${metric.color}`}>
                    <metric.icon className="w-5 h-5" />
                  </div>
                  <div
                    className={`flex items-center gap-1 text-sm ${
                      metric.changeType === 'positive' ? 'text-success' : 'text-error'
                    }`}
                  >
                    {metric.changeType === 'positive' ? (
                      <TrendingUp className="w-4 h-4" />
                    ) : (
                      <TrendingDown className="w-4 h-4" />
                    )}
                    <span>{metric.change}</span>
                  </div>
                </div>
                <div>
                  <p className="text-2xl font-bold text-neutral-900">{metric.value}</p>
                  <p className="text-sm text-neutral-500">{metric.title}</p>
                </div>
              </CardContent>
            </Card>
          </motion.div>
        ))}
      </div>

      {/* Additional Analytics Sections */}
      <div className="grid lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle>Performance Overview</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              <div>
                <div className="flex justify-between text-sm mb-1">
                  <span className="text-neutral-600">Order Completion Rate</span>
                  <span className="font-medium">95%</span>
                </div>
                <div className="h-2 bg-neutral-100 rounded-full overflow-hidden">
                  <div className="h-full bg-success w-[95%]" />
                </div>
              </div>
              <div>
                <div className="flex justify-between text-sm mb-1">
                  <span className="text-neutral-600">Customer Satisfaction</span>
                  <span className="font-medium">92%</span>
                </div>
                <div className="h-2 bg-neutral-100 rounded-full overflow-hidden">
                  <div className="h-full bg-primary w-[92%]" />
                </div>
              </div>
              <div>
                <div className="flex justify-between text-sm mb-1">
                  <span className="text-neutral-600">Table Utilization</span>
                  <span className="font-medium">78%</span>
                </div>
                <div className="h-2 bg-neutral-100 rounded-full overflow-hidden">
                  <div className="h-full bg-secondary w-[78%]" />
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Quick Insights</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              <div className="p-3 bg-success/5 border border-success/20 rounded-lg">
                <p className="text-sm font-medium text-success mb-1">
                  Peak Hours: 12 PM - 2 PM, 7 PM - 9 PM
                </p>
                <p className="text-xs text-neutral-600">
                  Most orders are placed during lunch and dinner times
                </p>
              </div>
              <div className="p-3 bg-primary/5 border border-primary/20 rounded-lg">
                <p className="text-sm font-medium text-primary mb-1">
                  Popular Items: 5 items account for 60% of orders
                </p>
                <p className="text-xs text-neutral-600">
                  Consider promoting your best sellers
                </p>
              </div>
              <div className="p-3 bg-warning/5 border border-warning/20 rounded-lg">
                <p className="text-sm font-medium text-warning mb-1">
                  Avg Preparation Time: {analyticsData.avgPrepTime || 20} minutes
                </p>
                <p className="text-xs text-neutral-600">
                  Slightly above industry average
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
