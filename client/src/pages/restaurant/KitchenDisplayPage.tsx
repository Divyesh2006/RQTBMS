import { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Clock,
  ChefHat,
  Check,
  AlertTriangle,
  Timer,
  Filter,
} from 'lucide-react';
import {
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Badge,
  Skeleton,
} from '@/components/ui';
import { restaurantService } from '@/services/restaurantService';
import { useAuthStore } from '@/store/authStore';
import { useSocket } from '@/hooks/useSocket';
import type { Order } from '@/types';

type FilterStatus = 'all' | 'PENDING' | 'CONFIRMED' | 'PREPARING' | 'READY';

export function KitchenDisplayPage() {
  const user = useAuthStore((state) => state.user);
  const restaurantId = user?.restaurantId;
  const { socket, joinKitchen, joinRestaurantManagement, on } = useSocket();
  const queryClient = useQueryClient();

  const [filter, setFilter] = useState<FilterStatus>('all');

  const { data: orders, isLoading } = useQuery({
    queryKey: ['kitchenOrders', restaurantId],
    queryFn: () => restaurantService.getOrders(restaurantId!, { status: 'active' }),
    enabled: !!restaurantId,
    refetchInterval: 5000,
  });

  const updateOrderMutation = useMutation({
    mutationFn: ({ orderId, status }: { orderId: string; status: Order['status'] }) =>
      restaurantService.updateOrderStatus(restaurantId!, orderId, status),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['kitchenOrders', restaurantId] });
    },
  });

  useEffect(() => {
    if (socket && restaurantId) {
      // Join kitchen room
      joinKitchen(restaurantId);
      // Also join restaurant management for general updates
      joinRestaurantManagement(restaurantId);

      // Listen for new orders
      const unsubscribe1 = on('new-order', () => {
        queryClient.invalidateQueries({ queryKey: ['kitchenOrders', restaurantId] });
      });

      const unsubscribe2 = on('order:new', () => {
        queryClient.invalidateQueries({ queryKey: ['kitchenOrders', restaurantId] });
      });

      const unsubscribe3 = on('order:updated', () => {
        queryClient.invalidateQueries({ queryKey: ['kitchenOrders', restaurantId] });
      });

      return () => {
        unsubscribe1?.();
        unsubscribe2?.();
        unsubscribe3?.();
      };
    }
  }, [socket, restaurantId, queryClient, joinKitchen, joinRestaurantManagement, on]);

  const orderList: Order[] = orders?.data || [];
  
  const filteredOrders =
    filter === 'all'
      ? orderList.filter((o) => ['PENDING', 'CONFIRMED', 'PREPARING', 'READY'].includes(o.status))
      : orderList.filter((o) => o.status === filter);

  const pendingOrders = orderList.filter((o) => o.status === 'PENDING');
  const preparingOrders = orderList.filter((o) => o.status === 'PREPARING');
  const readyOrders = orderList.filter((o) => o.status === 'READY');

  const getNextStatus = (currentStatus: Order['status']): Order['status'] | null => {
    const flow: Record<Order['status'], Order['status'] | null> = {
      PENDING: 'CONFIRMED',
      CONFIRMED: 'PREPARING',
      PREPARING: 'READY',
      READY: 'COMPLETED',
      COMPLETED: null,
      CANCELLED: null,
    };
    return flow[currentStatus];
  };

  const getStatusColor = (status: Order['status']) => {
    switch (status) {
      case 'PENDING':
        return 'border-warning bg-warning/5';
      case 'CONFIRMED':
        return 'border-secondary bg-secondary/5';
      case 'PREPARING':
        return 'border-primary bg-primary/5';
      case 'READY':
        return 'border-success bg-success/5';
      default:
        return 'border-neutral-200';
    }
  };

  const getTimeSinceOrder = (createdAt: string) => {
    const minutes = Math.round(
      (Date.now() - new Date(createdAt).getTime()) / 60000
    );
    return minutes;
  };

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <Skeleton className="h-8 w-48" />
          <Skeleton className="h-10 w-64" />
        </div>
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
          {[...Array(6)].map((_, i) => (
            <Skeleton key={i} className="h-64 rounded-xl" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-heading font-bold text-neutral-900">
            Kitchen Display
          </h1>
          <p className="text-neutral-600">
            {pendingOrders.length} pending • {preparingOrders.length} preparing •{' '}
            {readyOrders.length} ready
          </p>
        </div>

        {/* Filters */}
        <div className="flex gap-2 flex-wrap">
          {(['all', 'PENDING', 'CONFIRMED', 'PREPARING', 'READY'] as const).map(
            (status) => (
              <button
                key={status}
                onClick={() => setFilter(status)}
                className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
                  filter === status
                    ? 'bg-primary text-white'
                    : 'bg-neutral-100 text-neutral-600 hover:bg-neutral-200'
                }`}
              >
                {status === 'all' ? 'All' : status}
              </button>
            )
          )}
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-4 gap-4">
        <Card className="border-l-4 border-l-warning">
          <CardContent className="p-4">
            <p className="text-3xl font-bold text-warning">{pendingOrders.length}</p>
            <p className="text-sm text-neutral-500">New Orders</p>
          </CardContent>
        </Card>
        <Card className="border-l-4 border-l-secondary">
          <CardContent className="p-4">
            <p className="text-3xl font-bold text-secondary">
              {orderList.filter((o) => o.status === 'CONFIRMED').length}
            </p>
            <p className="text-sm text-neutral-500">Confirmed</p>
          </CardContent>
        </Card>
        <Card className="border-l-4 border-l-primary">
          <CardContent className="p-4">
            <p className="text-3xl font-bold text-primary">{preparingOrders.length}</p>
            <p className="text-sm text-neutral-500">Preparing</p>
          </CardContent>
        </Card>
        <Card className="border-l-4 border-l-success">
          <CardContent className="p-4">
            <p className="text-3xl font-bold text-success">{readyOrders.length}</p>
            <p className="text-sm text-neutral-500">Ready</p>
          </CardContent>
        </Card>
      </div>

      {/* Orders Grid */}
      {filteredOrders.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center">
            <ChefHat className="w-16 h-16 text-neutral-300 mx-auto mb-4" />
            <h2 className="text-xl font-semibold text-neutral-900 mb-2">
              No active orders
            </h2>
            <p className="text-neutral-600">
              New orders will appear here automatically
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
          <AnimatePresence>
            {filteredOrders.map((order) => {
              const timeSince = getTimeSinceOrder(order.createdAt);
              const isUrgent = timeSince > 15 && order.status !== 'READY';

              return (
                <motion.div
                  key={order.id}
                  initial={{ opacity: 0, scale: 0.9 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.9 }}
                  layout
                >
                  <Card
                    className={`${getStatusColor(order.status)} border-2 ${
                      isUrgent ? 'animate-pulse' : ''
                    }`}
                  >
                    <CardHeader className="pb-2">
                      <div className="flex items-start justify-between">
                        <div>
                          <CardTitle className="text-lg">
                            Order #{order.id.slice(-6).toUpperCase()}
                          </CardTitle>
                          <p className="text-sm text-neutral-500">
                            Table {order.tableId || 'N/A'}
                          </p>
                        </div>
                        <div className="text-right">
                          <Badge
                            variant={
                              order.status === 'PENDING'
                                ? 'warning'
                                : order.status === 'READY'
                                ? 'success'
                                : 'default'
                            }
                          >
                            {order.status}
                          </Badge>
                          <div
                            className={`flex items-center gap-1 mt-2 text-sm ${
                              isUrgent ? 'text-error' : 'text-neutral-500'
                            }`}
                          >
                            {isUrgent ? (
                              <AlertTriangle className="w-4 h-4" />
                            ) : (
                              <Timer className="w-4 h-4" />
                            )}
                            <span>{timeSince} min</span>
                          </div>
                        </div>
                      </div>
                    </CardHeader>
                    <CardContent>
                      <div className="space-y-2 mb-4">
                        {order.items?.map((item) => (
                          <div
                            key={item.id}
                            className="flex items-center justify-between py-2 border-b border-neutral-100 last:border-0"
                          >
                            <div className="flex items-center gap-2">
                              <span className="w-6 h-6 bg-neutral-100 rounded text-center text-sm font-medium">
                                {item.quantity}
                              </span>
                              <span className="font-medium">
                                {item.menuItem?.name || 'Item'}
                              </span>
                            </div>
                          </div>
                        ))}
                      </div>

                      {order.specialInstructions && (
                        <div className="bg-warning/10 text-warning-dark p-2 rounded-lg text-sm mb-4">
                          <strong>Note:</strong> {order.specialInstructions}
                        </div>
                      )}

                      <div className="flex gap-2">
                        {getNextStatus(order.status) && (
                          <Button
                            className="flex-1"
                            onClick={() =>
                              updateOrderMutation.mutate({
                                orderId: order.id,
                                status: getNextStatus(order.status)!,
                              })
                            }
                            isLoading={updateOrderMutation.isPending}
                          >
                            {order.status === 'PENDING'
                              ? 'Accept'
                              : order.status === 'CONFIRMED'
                              ? 'Start Preparing'
                              : order.status === 'PREPARING'
                              ? 'Mark Ready'
                              : 'Complete'}
                          </Button>
                        )}
                        {order.status !== 'READY' && (
                          <Button
                            variant="outline"
                            onClick={() =>
                              updateOrderMutation.mutate({
                                orderId: order.id,
                                status: 'CANCELLED',
                              })
                            }
                          >
                            Cancel
                          </Button>
                        )}
                      </div>
                    </CardContent>
                  </Card>
                </motion.div>
              );
            })}
          </AnimatePresence>
        </div>
      )}
    </div>
  );
}
