import { useEffect, forwardRef } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { motion, AnimatePresence, LayoutGroup } from 'framer-motion';
import {
  AlertTriangle,
  Timer,
  Zap,
  ChevronRight,
} from 'lucide-react';
import {
  Button,
  Badge,
  GlobalStateOverlay,
} from '@/components/ui';
import { restaurantService } from '@/services/restaurantService';
import { useAuthStore } from '@/store/authStore';
import { useSocket } from '@/hooks/useSocket';
import type { Order, OrderItem } from '@/types';
import { cn } from '@/utils/cn';

type ColumnID = 'incoming' | 'preparing' | 'ready';

export function KitchenDisplayPage() {
  const user = useAuthStore((state) => state.user);
  const restaurantId = user?.restaurantId;
  const { socket, joinKitchen, joinRestaurantManagement, on } = useSocket();
  const queryClient = useQueryClient();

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
      joinKitchen(restaurantId);
      joinRestaurantManagement(restaurantId);

      const refresh = () => queryClient.invalidateQueries({ queryKey: ['kitchenOrders', restaurantId] });

      const unsubscribe1 = on('order:new', refresh);
      const unsubscribe2 = on('order:updated', refresh);

      return () => {
        unsubscribe1?.();
        unsubscribe2?.();
      };
    }
  }, [socket, restaurantId, queryClient, joinKitchen, joinRestaurantManagement, on]);

  const orderList: Order[] = orders?.data || [];

  const columns = {
    incoming: orderList.filter(o => ['PLACED', 'CONFIRMED'].includes(o.status)),
    preparing: orderList.filter(o => o.status === 'PREPARING'),
    ready: orderList.filter(o => o.status === 'READY'),
  };

  const getNextStatus = (currentStatus: Order['status']): Order['status'] | null => {
    const flow: Record<Order['status'], Order['status'] | null> = {
      PLACED: 'CONFIRMED',
      CONFIRMED: 'PREPARING',
      PREPARING: 'READY',
      READY: 'SERVED',
      SERVED: 'COMPLETED',
      COMPLETED: null,
      CANCELLED: null,
    };
    return flow[currentStatus];
  };

  if (isLoading) {
    return (
      <GlobalStateOverlay
        type="loading"
        className="bg-[#0A0A0B]"
        message="Initializing Kitchen Command Center..."
      />
    );
  }

  return (
    <div className="min-h-screen bg-[#0A0A0B] text-white p-6 -m-4 md:-m-8">
      {/* Header */}
      <div className="flex items-center justify-between mb-8 px-2">
        <div>
          <h1 className="text-4xl font-black tracking-tighter flex items-center gap-3">
            <span className="w-3 h-3 bg-primary rounded-full animate-pulse" />
            KITCHEN COMMAND
          </h1>
          <p className="text-white/40 font-bold uppercase tracking-[0.2em] text-xs mt-1">
            {orderList.length} Active Sequences • AI Optimized Flow
          </p>
        </div>
        <div className="flex gap-4">
          <div className="bg-white/5 border border-white/10 px-6 py-3 rounded-2xl flex items-center gap-4">
            <div className="text-right">
              <p className="text-[10px] font-black text-white/40 uppercase tracking-widest leading-none mb-1">Kitchen Load</p>
              <p className="text-xl font-black leading-none italic">{(orderList.length * 15 / 60).toFixed(1)}H</p>
            </div>
            <Zap className="w-6 h-6 text-amber-400" />
          </div>
        </div>
      </div>

      {/* Kanban Pillars */}
      <LayoutGroup>
        {orderList.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 h-[calc(100vh-12rem)] min-h-[600px]">
            <OrderColumn
              id="incoming"
              title="Incoming"
              orders={columns.incoming}
              color="amber"
              onAction={(order) => updateOrderMutation.mutate({ orderId: order.id, status: getNextStatus(order.status)! })}
            />
            <OrderColumn
              id="preparing"
              title="Preparing"
              orders={columns.preparing}
              color="primary"
              onAction={(order) => updateOrderMutation.mutate({ orderId: order.id, status: getNextStatus(order.status)! })}
            />
            <OrderColumn
              id="ready"
              title="Ready"
              orders={columns.ready}
              color="emerald"
              onAction={(order) => updateOrderMutation.mutate({ orderId: order.id, status: getNextStatus(order.status)! })}
            />
          </div>
        ) : (
          <GlobalStateOverlay
            type="empty"
            title="Silence in the Kitchen"
            message="No active orders at the moment. The calm before the storm."
            className="bg-transparent text-white h-[60vh]"
          />
        )}
      </LayoutGroup>
    </div>
  );
}

interface OrderColumnProps {
  id: ColumnID;
  title: string;
  orders: Order[];
  color: 'amber' | 'primary' | 'emerald';
  onAction: (order: Order) => void;
}

function OrderColumn({ title, orders, color, onAction }: OrderColumnProps) {
  const colorMap = {
    amber: 'border-amber-500/50 bg-amber-500/10 text-amber-500',
    primary: 'border-primary/50 bg-primary/10 text-primary',
    emerald: 'border-emerald-500/50 bg-emerald-500/10 text-emerald-500',
  };

  const glowMap = {
    amber: 'shadow-[0_0_40px_-15px_rgba(245,158,11,0.3)]',
    primary: 'shadow-[0_0_40px_-15px_rgba(var(--primary-rgb),0.3)]',
    emerald: 'shadow-[0_0_40px_-15px_rgba(16,185,129,0.3)]',
  };

  return (
    <div className="flex flex-col h-full gap-4">
      <div className={cn(
        "flex items-center justify-between px-6 py-4 rounded-2xl border backdrop-blur-xl",
        colorMap[color]
      )}>
        <h2 className="font-black uppercase tracking-widest text-sm flex items-center gap-2">
          {title}
          <div className="w-2 h-2 rounded-full bg-current animate-pulse" />
        </h2>
        <span className="font-black italic">{orders.length}</span>
      </div>

      <div className="flex-1 overflow-y-auto pr-2 space-y-4 custom-scrollbar">
        <AnimatePresence mode="popLayout">
          {orders.map((order) => (
            <OrderCard
              key={order.id}
              order={order}
              color={color}
              onAction={onAction}
              className={glowMap[color]}
            />
          ))}
        </AnimatePresence>
      </div>
    </div>
  );
}

const OrderCard = forwardRef<HTMLDivElement, { order: Order; color: string; onAction: (order: Order) => void; className?: string }>(
  ({ order, color, onAction, className }, ref) => {
    const timeSince = Math.round((Date.now() - new Date(order.createdAt).getTime()) / 60000);
    const isUrgent = timeSince > 15 && order.status !== 'READY';

    const groupedItems = order.items?.reduce((acc, item) => {
      const course = item.menuItem?.courseType || 'Other';
      if (!acc[course]) acc[course] = [];
      acc[course].push(item);
      return acc;
    }, {} as Record<string, OrderItem[]>) || {};

    return (
      <motion.div
        ref={ref}
        layout
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, x: 20 }}
        className={cn(
          "group relative bg-[#121214] border border-white/5 rounded-3xl p-5 hover:border-white/20 transition-all",
          isUrgent ? 'border-red-500/50 animate-pulse ring-2 ring-red-500/20' : '',
          className
        )}
      >
        <div className="flex justify-between items-start mb-4">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="text-[10px] font-black text-white/30 uppercase tracking-[0.2em]">Order Sequence</span>
              <Badge variant="secondary" className="bg-white/5 text-white/60 border-none text-[8px] tracking-tighter">
                {order.orderType}
              </Badge>
            </div>
            <h3 className="text-xl font-black italic tracking-tighter">
              #{order.id.slice(-6).toUpperCase()}
            </h3>
            <p className="text-xs font-bold text-white/40 mt-1">
              TABLE <span className="text-white">{order.table?.tableNumber || 'N/A'}</span> • {order.customer?.fullName.split(' ')[0].toUpperCase()}
            </p>
          </div>
          <div className="flex flex-col items-end gap-2">
            <div className={cn(
              "flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[10px] font-black tracking-widest uppercase",
              isUrgent ? "bg-red-500/10 text-red-500" : "bg-white/5 text-white/40"
            )}>
              <Timer className="w-3.5 h-3.5" />
              {timeSince}M
            </div>
          </div>
        </div>

        {/* Grouped Items */}
        <div className="space-y-4 mb-6">
          {Object.entries(groupedItems).map(([course, items]) => (
            <div key={course} className="space-y-2">
              <div className="flex items-center gap-2 mb-2">
                <span className="text-[9px] font-black uppercase tracking-[0.3em] text-white/20">
                  {course}
                </span>
                <div className="h-px flex-1 bg-white/5" />
              </div>
              {items.map((item) => (
                <div key={item.id} className="flex items-center justify-between group/item">
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-xl bg-white/5 flex items-center justify-center text-xs font-black italic group-hover/item:bg-primary group-hover/item:text-white transition-colors">
                      {item.quantity}
                    </div>
                    <span className="text-sm font-bold text-white/80 group-hover/item:text-white transition-colors">
                      {item.menuItem?.name || 'Item'}
                    </span>
                  </div>
                  {item.notes && (
                    <Badge variant="warning" className="bg-amber-500/10 text-amber-500 text-[8px] py-0">NOTE</Badge>
                  )}
                </div>
              ))}
            </div>
          ))}
        </div>

        {order.specialInstructions && (
          <div className="bg-amber-500/10 text-amber-500 p-3 rounded-2xl text-[10px] font-bold mb-4 border border-amber-500/20">
            <AlertTriangle className="w-3.5 h-3.5 inline mr-1.5 align-text-top" />
            {order.specialInstructions}
          </div>
        )}

        {/* Action Button */}
        <Button
          className={cn(
            "w-full h-12 rounded-2xl font-black uppercase tracking-[0.2em] text-[10px] group/btn transition-all",
            color === 'amber' ? "bg-white/5 hover:bg-amber-500 hover:text-white" :
              color === 'primary' ? "bg-primary text-white shadow-lg shadow-primary/20" :
                "bg-emerald-500 text-white shadow-lg shadow-emerald-500/20"
          )}
          onClick={() => onAction(order)}
        >
          <span className="flex items-center gap-2">
            {order.status === 'PLACED' ? 'Confirm Sequence' :
              order.status === 'CONFIRMED' ? 'Ignite Prep' :
                order.status === 'PREPARING' ? 'Ready for Service' :
                  'Finalize Order'}
            <ChevronRight className="w-4 h-4 group-hover/btn:translate-x-1 transition-transform" />
          </span>
        </Button>
      </motion.div>
    );
  }
);
