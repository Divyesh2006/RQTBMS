import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import { ShoppingBag, Clock, Check, Filter } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle, Badge, Skeleton, Button } from '@/components/ui';
import { restaurantService } from '@/services/restaurantService';
import { useAuthStore } from '@/store/authStore';
import type { Order } from '@/types';
import { formatPortionLabel, isPortionSize } from '@/utils/portionPricing';

type FilterStatus = 'all' | 'PLACED' | 'CONFIRMED' | 'PREPARING' | 'READY' | 'COMPLETED';

export function OrdersPage() {
  const user = useAuthStore((state) => state.user);
  const restaurantId = user?.restaurantId;
  const [filter, setFilter] = useState<FilterStatus>('all');

  const { data: orders, isLoading } = useQuery({
    queryKey: ['restaurantOrders', restaurantId],
    queryFn: () => restaurantService.getOrders(restaurantId!),
    enabled: !!restaurantId,
    refetchInterval: 10000,
  });

  const ordersList: Order[] = orders?.data || [];
  
  const filteredOrders = filter === 'all' 
    ? ordersList 
    : ordersList.filter((o) => o.status === filter);

  const getStatusColor = (status: Order['status']) => {
    switch (status) {
      case 'PLACED':
        return 'warning';
      case 'CONFIRMED':
        return 'secondary';
      case 'PREPARING':
        return 'primary';
      case 'READY':
        return 'success';
      case 'COMPLETED':
        return 'default';
      case 'CANCELLED':
        return 'danger';
      default:
        return 'default';
    }
  };

  const stats = {
    pending: ordersList.filter((o) => o.status === 'PLACED').length,
    preparing: ordersList.filter((o) => o.status === 'PREPARING').length,
    ready: ordersList.filter((o) => o.status === 'READY').length,
    completed: ordersList.filter((o) => o.status === 'COMPLETED').length,
  };

  if (isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-12 w-64" />
        <div className="grid sm:grid-cols-4 gap-4">
          {[...Array(4)].map((_, i) => (
            <Skeleton key={i} className="h-24 rounded-xl" />
          ))}
        </div>
        <Skeleton className="h-96 rounded-xl" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-3xl font-heading font-bold text-neutral-900 mb-2">
          Orders
        </h1>
        <p className="text-neutral-600">View and manage all orders</p>
      </div>

      {/* Stats */}
      <div className="grid sm:grid-cols-4 gap-4">
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-warning/10 rounded-lg">
                <Clock className="w-5 h-5 text-warning" />
              </div>
              <div>
                <p className="text-2xl font-bold text-neutral-900">{stats.pending}</p>
                <p className="text-sm text-neutral-500">Pending</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-primary/10 rounded-lg">
                <ShoppingBag className="w-5 h-5 text-primary" />
              </div>
              <div>
                <p className="text-2xl font-bold text-neutral-900">{stats.preparing}</p>
                <p className="text-sm text-neutral-500">Preparing</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-success/10 rounded-lg">
                <Check className="w-5 h-5 text-success" />
              </div>
              <div>
                <p className="text-2xl font-bold text-neutral-900">{stats.ready}</p>
                <p className="text-sm text-neutral-500">Ready</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-neutral-200 rounded-lg">
                <Check className="w-5 h-5 text-neutral-600" />
              </div>
              <div>
                <p className="text-2xl font-bold text-neutral-900">{stats.completed}</p>
                <p className="text-sm text-neutral-500">Completed</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Filter */}
      <div className="flex items-center gap-2 flex-wrap">
        <Filter className="w-5 h-5 text-neutral-500" />
        {(['all', 'PLACED', 'CONFIRMED', 'PREPARING', 'READY', 'COMPLETED'] as FilterStatus[]).map(
          (status) => (
            <Button
              key={status}
              variant={filter === status ? 'primary' : 'outline'}
              size="sm"
              onClick={() => setFilter(status)}
            >
              {status === 'all' ? 'All' : status}
            </Button>
          )
        )}
      </div>

      {/* Orders List */}
      <Card>
        <CardHeader>
          <CardTitle>Order History</CardTitle>
        </CardHeader>
        <CardContent>
          {filteredOrders.length === 0 ? (
            <p className="text-neutral-500 text-center py-8">No orders found</p>
          ) : (
            <div className="space-y-3">
              {filteredOrders.map((order, index) => (
                <motion.div
                  key={order.id}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: index * 0.05 }}
                  className="p-4 bg-neutral-50 rounded-lg"
                >
                  <div className="flex items-start justify-between mb-3">
                    <div>
                      <div className="flex items-center gap-2 mb-1">
                        <h3 className="font-medium text-neutral-900">
                          Order #{order.orderNumber}
                        </h3>
                        <Badge variant={getStatusColor(order.status)}>
                          {order.status}
                        </Badge>
                      </div>
                      <p className="text-sm text-neutral-500">
                        {order.customer?.fullName || 'Guest'} • {order.orderType}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="font-semibold text-primary">
                        ₹{order.totalAmount.toFixed(2)}
                      </p>
                      <p className="text-xs text-neutral-500">
                        {new Date(order.createdAt).toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </p>
                    </div>
                  </div>
                  <div className="space-y-1">
                    {order.items.map((item) => (
                      <div
                        key={item.id}
                        className="flex justify-between text-sm text-neutral-600"
                      >
                        <span>
                          {item.quantity}x {item.menuItem?.name || 'Item'}
                          {isPortionSize(item.customizations?.portionSize)
                            ? ` (${formatPortionLabel(item.customizations.portionSize)})`
                            : ''}
                        </span>
                        <span>₹{(item.priceAtOrder * item.quantity).toFixed(2)}</span>
                      </div>
                    ))}
                  </div>
                  {order.specialInstructions && (
                    <p className="text-sm text-neutral-500 mt-2">
                      Note: {order.specialInstructions}
                    </p>
                  )}
                </motion.div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
