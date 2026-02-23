import { useQuery } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import { Clock, CheckCircle, XCircle, AlertCircle } from 'lucide-react';
import { Card, CardContent, Badge, Skeleton } from '@/components/ui';
import { customerService } from '@/services/customerService';
import { useSocket } from '@/hooks/useSocket';
import type { Order } from '@/types';
import { useEffect } from 'react';
import { useQueryClient } from '@tanstack/react-query';

export function OrdersPage() {
  const queryClient = useQueryClient();
  const { socket, on } = useSocket();

  const { data: orders, isLoading } = useQuery({
    queryKey: ['myOrders'],
    queryFn: () => customerService.getOrderHistory(),
  });

  useEffect(() => {
    if (socket) {
      const unsubscribe = on('order:updated', () => {
        queryClient.invalidateQueries({ queryKey: ['myOrders'] });
      });
      return () => unsubscribe?.();
    }
  }, [socket, queryClient, on]);

  const getStatusIcon = (status: Order['status']) => {
    switch (status) {
      case 'COMPLETED':
        return <CheckCircle className="w-5 h-5 text-success" />;
      case 'CANCELLED':
        return <XCircle className="w-5 h-5 text-error" />;
      default:
        return <Clock className="w-5 h-5 text-warning" />;
    }
  };

  const getStatusBadge = (status: Order['status']) => {
    const variants: Record<Order['status'], 'success' | 'warning' | 'danger' | 'default'> = {
      PLACED: 'default',
      CONFIRMED: 'default',
      PREPARING: 'warning',
      READY: 'success',
      SERVED: 'success',
      COMPLETED: 'success',
      CANCELLED: 'danger',
    };
    return <Badge variant={variants[status]}>{status}</Badge>;
  };

  if (isLoading) {
    return (
      <div className="space-y-4">
        <h1 className="text-2xl font-heading font-bold text-neutral-900 mb-6">
          My Orders
        </h1>
        {[...Array(3)].map((_, i) => (
          <Skeleton key={i} className="h-40 rounded-xl" />
        ))}
      </div>
    );
  }

  const orderList = orders || [];

  return (
    <div className="pb-6">
      <h1 className="text-2xl font-heading font-bold text-neutral-900 mb-6">
        My Orders
      </h1>

      {orderList.length === 0 ? (
        <div className="text-center py-12">
          <div className="w-20 h-20 bg-neutral-100 rounded-full flex items-center justify-center mx-auto mb-4">
            <AlertCircle className="w-10 h-10 text-neutral-400" />
          </div>
          <h2 className="text-xl font-semibold text-neutral-900 mb-2">
            No orders yet
          </h2>
          <p className="text-neutral-600">
            Your order history will appear here
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {orderList.map((order: Order, index: number) => (
            <motion.div
              key={order.id}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: index * 0.05 }}
            >
              <Card>
                <CardContent className="p-4">
                  <div className="flex items-start justify-between mb-4">
                    <div className="flex items-center gap-3">
                      {getStatusIcon(order.status)}
                      <div>
                        <h3 className="font-medium text-neutral-900">
                          {order.restaurant?.name || 'Restaurant'}
                        </h3>
                        <p className="text-sm text-neutral-500">
                          Order #{order.id.slice(-6).toUpperCase()}
                        </p>
                      </div>
                    </div>
                    {getStatusBadge(order.status)}
                  </div>

                  <div className="border-t border-neutral-100 pt-4">
                    <div className="flex flex-wrap gap-2 mb-3">
                      {order.items?.map((item) => (
                        <span
                          key={item.id}
                          className="text-sm bg-neutral-100 px-2 py-1 rounded"
                        >
                          {item.quantity}x {item.menuItem?.name || 'Item'}
                        </span>
                      ))}
                    </div>

                    <div className="flex items-center justify-between text-sm">
                      <div className="flex items-center gap-1 text-neutral-500">
                        <Clock className="w-4 h-4" />
                        <span>
                          {new Date(order.createdAt).toLocaleDateString()} at{' '}
                          {new Date(order.createdAt).toLocaleTimeString([], {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </span>
                      </div>
                      <span className="font-semibold text-primary">
                        ₹{(order.totalAmount || 0).toFixed(2)}
                      </span>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </motion.div>
          ))}
        </div>
      )}
    </div>
  );
}
