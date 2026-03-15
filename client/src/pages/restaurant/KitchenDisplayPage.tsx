import { useEffect, useState, useCallback } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { motion, AnimatePresence } from 'framer-motion';
import {
  AlertTriangle, Timer, Zap, CheckCircle2, Circle, ChefHat, Utensils,
  Clock, CheckCheck, Square, CheckSquare,
} from 'lucide-react';
import { GlobalStateOverlay } from '@/components/ui';
import { restaurantService } from '@/services/restaurantService';
import { useAuthStore } from '@/store/authStore';
import { useSocket } from '@/hooks/useSocket';
import type { Order, OrderItem } from '@/types';
import { cn } from '@/utils/cn';
import { formatPortionLabel, isPortionSize } from '@/utils/portionPricing';

type ItemStatus = 'PENDING' | 'PREPARING' | 'READY' | 'SERVED';

const ITEM_STATUS_CONFIG: Record<ItemStatus, { label: string; color: string; bg: string; icon: React.ReactNode; next: ItemStatus | null; nextLabel: string }> = {
  PENDING:   { label: 'Pending',   color: 'text-white/40',    bg: 'bg-white/5',        icon: <Circle className="w-3.5 h-3.5" />,       next: 'PREPARING', nextLabel: 'Start' },
  PREPARING: { label: 'Preparing', color: 'text-amber-400',   bg: 'bg-amber-500/15',   icon: <ChefHat className="w-3.5 h-3.5" />,       next: 'READY',     nextLabel: 'Done'  },
  READY:     { label: 'Ready',     color: 'text-emerald-400', bg: 'bg-emerald-500/15', icon: <Utensils className="w-3.5 h-3.5" />,      next: 'SERVED',    nextLabel: 'Serve' },
  SERVED:    { label: 'Served',    color: 'text-white/30',    bg: 'bg-white/5',        icon: <CheckCircle2 className="w-3.5 h-3.5" />,  next: null,        nextLabel: 'Done'  },
};

function getOrderActionLabel(status: Order['status']) {
  const m: Record<string, string> = { PLACED: 'Confirm Order', CONFIRMED: 'Start Cooking', PREPARING: 'Mark All Ready', READY: 'Mark Served' };
  return m[status] ?? 'Advance';
}

function getNextOrderStatus(order: Order): Order['status'] | null {
  const m: Record<string, Order['status'] | null> = { PLACED: 'CONFIRMED', CONFIRMED: 'PREPARING', PREPARING: 'READY', READY: 'SERVED', SERVED: 'COMPLETED', COMPLETED: null, CANCELLED: null };
  return m[order.status] ?? null;
}

interface ItemRowProps { item: OrderItem; selected: boolean; onToggleSelect: () => void; onStatusChange: (s: ItemStatus) => void; disabled: boolean; }

function ItemRow({ item, selected, onToggleSelect, onStatusChange, disabled }: ItemRowProps) {
  const status = (item.itemStatus ?? 'PENDING') as ItemStatus;
  const cfg = ITEM_STATUS_CONFIG[status];
  const portionLabel = isPortionSize(item.customizations?.portionSize)
    ? formatPortionLabel(item.customizations.portionSize)
    : null;
  return (
    <motion.div layout initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }}
      className={cn('flex items-center gap-2.5 p-2.5 rounded-xl border transition-all group/item',
        selected ? 'border-primary/50 bg-primary/5' : 'border-white/5 bg-white/[0.02]',
        status === 'SERVED' && 'opacity-40')}
    >
      <button onClick={onToggleSelect} disabled={status === 'SERVED'} className="flex-shrink-0 text-white/30 hover:text-primary transition-colors disabled:opacity-30">
        {selected ? <CheckSquare className="w-4 h-4 text-primary" /> : <Square className="w-4 h-4" />}
      </button>
      <div className="w-9 h-9 rounded-lg overflow-hidden bg-white/5 flex-shrink-0 relative">
        {item.menuItem?.imageUrl
          ? <img src={item.menuItem.imageUrl} alt={item.menuItem.name} className="w-full h-full object-cover" />
          : <div className="w-full h-full flex items-center justify-center"><ChefHat className="w-4 h-4 text-white/20" /></div>}
        <div className="absolute -bottom-0.5 -right-0.5 w-4 h-4 bg-primary rounded-full flex items-center justify-center text-[8px] font-black text-white">{item.quantity}</div>
      </div>
      <div className="flex-1 min-w-0">
        <p className={cn('text-xs font-bold truncate', status === 'SERVED' ? 'line-through text-white/30' : 'text-white/90')}>
          {item.menuItem?.name ?? 'Item'}
          {portionLabel ? ` (${portionLabel})` : ''}
        </p>
        {item.menuItem?.preparationTime && (
          <div className="flex items-center gap-1 mt-0.5"><Clock className="w-2.5 h-2.5 text-white/30" /><span className="text-[9px] text-white/30">{item.menuItem.preparationTime}min</span></div>
        )}
        {item.notes && <p className="text-[9px] text-amber-400/70 mt-0.5 truncate"> {item.notes}</p>}
      </div>
      <div className={cn('flex items-center gap-1 px-2 py-1 rounded-lg text-[9px] font-black flex-shrink-0', cfg.bg, cfg.color)}>{cfg.icon}{cfg.label}</div>
      {cfg.next && !disabled && (
        <button onClick={() => onStatusChange(cfg.next!)}
          className="text-[9px] font-black uppercase px-2 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-white/60 hover:text-white transition-all flex-shrink-0 opacity-0 group-hover/item:opacity-100">
          {cfg.nextLabel} 
        </button>
      )}
    </motion.div>
  );
}

interface OrderCardProps { order: Order; restaurantId: string; onOrderAction: (o: Order) => void; isPending: boolean; }

function OrderCard({ order, restaurantId, onOrderAction, isPending }: OrderCardProps) {
  const queryClient = useQueryClient();
  const [selectedItems, setSelectedItems] = useState<Set<string>>(new Set());
  const timeSince = Math.round((Date.now() - new Date(order.createdAt).getTime()) / 60000);
  const isUrgent = timeSince > 15 && !['READY', 'SERVED'].includes(order.status);
  const items = order.items ?? [];

  const updateItemMut = useMutation({
    mutationFn: ({ itemId, itemStatus }: { itemId: string; itemStatus: ItemStatus }) =>
      restaurantService.updateOrderItemStatus(restaurantId, order.id, itemId, itemStatus),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['kitchenOrders', restaurantId] }),
  });

  const toggleItem = (id: string) => setSelectedItems(prev => { const n = new Set(prev); n.has(id) ? n.delete(id) : n.add(id); return n; });
  const eligibleItems = items.filter(i => i.itemStatus !== 'SERVED');
  const allSelected = selectedItems.size > 0 && selectedItems.size === eligibleItems.length;
  const selectAll = () => { if (allSelected) setSelectedItems(new Set()); else setSelectedItems(new Set(eligibleItems.map(i => i.id))); };

  const applyBulk = useCallback(async (status: ItemStatus) => {
    const targets = selectedItems.size > 0 ? items.filter(i => selectedItems.has(i.id)) : items;
    for (const item of targets) if (item.itemStatus !== 'SERVED') await updateItemMut.mutateAsync({ itemId: item.id, itemStatus: status });
    setSelectedItems(new Set());
  }, [selectedItems, items, updateItemMut]);

  const pendingCount   = items.filter(i => !i.itemStatus || i.itemStatus === 'PENDING').length;
  const preparingCount = items.filter(i => i.itemStatus === 'PREPARING').length;
  const readyCount     = items.filter(i => i.itemStatus === 'READY').length;
  const servedCount    = items.filter(i => i.itemStatus === 'SERVED').length;

  const accentColor = order.status === 'PREPARING' ? 'primary' : order.status === 'READY' ? 'emerald' : 'amber';
  const btnClass = accentColor === 'emerald' ? 'bg-emerald-500 shadow-emerald-500/20' : accentColor === 'primary' ? 'bg-primary shadow-primary/20' : 'bg-amber-500 shadow-amber-500/20';

  return (
    <motion.div layout initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, x: 30, scale: 0.95 }}
      className={cn('bg-[#111113] border rounded-2xl overflow-hidden', isUrgent ? 'border-red-500/40 shadow-[0_0_20px_-5px_rgba(239,68,68,0.3)]' : 'border-white/8 hover:border-white/15')}
    >
      <div className="px-4 py-3 border-b border-white/5 flex items-center justify-between">
        <div>
          <div className="flex items-center gap-2 mb-0.5">
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-black text-white/30 uppercase tracking-widest">Table {order.table?.tableNumber ?? 'N/A'}</span>
              {order.table?.tableNumber && (
                <span className="text-[8px] bg-primary/20 text-primary px-2 py-0.5 rounded-full font-black">T{order.table.tableNumber}</span>
              )}
            </div>
            {isUrgent && <span className="text-[8px] bg-red-500/20 text-red-400 px-1.5 py-0.5 rounded font-black animate-pulse">URGENT</span>}
          </div>
          <h3 className="text-xl font-black italic tracking-tighter">#{order.id.slice(-6).toUpperCase()}</h3>
          <p className="text-[10px] text-white/30 font-bold mt-0.5">{order.customer?.fullName?.split(' ')[0]?.toUpperCase() || 'CUSTOMER'}  {items.length} ITEM{items.length !== 1 ? 'S' : ''}</p>
        </div>
        <div className="flex flex-col items-end gap-2">
          <div className={cn('flex items-center gap-1 px-2.5 py-1 rounded-xl text-[10px] font-black', isUrgent ? 'bg-red-500/10 text-red-400' : 'bg-white/5 text-white/40')}>
            <Timer className="w-3 h-3" />{timeSince}m
          </div>
          <div className="flex gap-1">
            {pendingCount   > 0 && <div className="w-2 h-2 rounded-full bg-white/20" title={`${pendingCount} pending`} />}
            {preparingCount > 0 && <div className="w-2 h-2 rounded-full bg-amber-400" title={`${preparingCount} preparing`} />}
            {readyCount     > 0 && <div className="w-2 h-2 rounded-full bg-emerald-400" title={`${readyCount} ready`} />}
            {servedCount    > 0 && <div className="w-2 h-2 rounded-full bg-white/10" title={`${servedCount} served`} />}
          </div>
        </div>
      </div>

      <div className="px-4 py-2 border-b border-white/5 flex items-center gap-2 bg-white/[0.01]">
        <button onClick={selectAll} className="flex items-center gap-1.5 text-[10px] font-black text-white/40 hover:text-white/70 transition-colors">
          {allSelected ? <CheckSquare className="w-3.5 h-3.5 text-primary" /> : <Square className="w-3.5 h-3.5" />}
          {selectedItems.size > 0 ? `${selectedItems.size} selected` : 'Select all'}
        </button>
        <div className="flex items-center gap-1.5 ml-auto">
          {([
            { label: 'Prep',  status: 'PREPARING' as ItemStatus, cls: 'bg-amber-500/15 text-amber-400 hover:bg-amber-500/25',   icon: <ChefHat className="w-2.5 h-2.5" />    },
            { label: 'Ready', status: 'READY'     as ItemStatus, cls: 'bg-primary/15 text-primary hover:bg-primary/25',         icon: <CheckCircle2 className="w-2.5 h-2.5" /> },
            { label: 'Serve', status: 'SERVED'    as ItemStatus, cls: 'bg-emerald-500/15 text-emerald-400 hover:bg-emerald-500/25',icon: <CheckCheck className="w-2.5 h-2.5" />},
          ] as const).map(btn => (
            <button key={btn.label} onClick={() => applyBulk(btn.status)} disabled={updateItemMut.isPending}
              className={cn('text-[9px] font-black uppercase px-2 py-1 rounded-lg transition-colors disabled:opacity-40 flex items-center gap-1', btn.cls)}>
              {btn.icon}{selectedItems.size > 0 ? `${btn.label} ${selectedItems.size}` : btn.label}
            </button>
          ))}
        </div>
      </div>

      <div className="px-3 py-3 space-y-1.5">
        {(() => {
          const courses: Record<string, OrderItem[]> = {};
          items.forEach(item => { const c = item.menuItem?.courseType ?? 'Other'; if (!courses[c]) courses[c] = []; courses[c].push(item); });
          return Object.entries(courses).map(([course, cItems]) => (
            <div key={course}>
              {Object.keys(courses).length > 1 && (
                <div className="flex items-center gap-2 mb-1.5 mt-2">
                  <span className="text-[8px] font-black uppercase tracking-[0.3em] text-white/20">{course}</span>
                  <div className="h-px flex-1 bg-white/5" />
                </div>
              )}
              {cItems.map(item => (
                <ItemRow key={item.id} item={item} selected={selectedItems.has(item.id)}
                  onToggleSelect={() => toggleItem(item.id)}
                  onStatusChange={(s) => updateItemMut.mutate({ itemId: item.id, itemStatus: s })}
                  disabled={updateItemMut.isPending}
                />
              ))}
            </div>
          ));
        })()}
      </div>

      {order.specialInstructions && (
        <div className="mx-3 mb-3 bg-amber-500/10 border border-amber-500/20 text-amber-400 p-2.5 rounded-xl text-[10px] font-bold">
          <AlertTriangle className="w-3 h-3 inline mr-1" />{order.specialInstructions}
        </div>
      )}

      {getNextOrderStatus(order) && (
        <div className="px-3 pb-3">
          <button onClick={() => onOrderAction(order)} disabled={isPending}
            className={cn('w-full h-10 rounded-xl font-black uppercase tracking-[0.15em] text-[10px] flex items-center justify-center gap-2 shadow-lg text-white disabled:opacity-50 transition-all', btnClass)}>
            <CheckCheck className="w-3.5 h-3.5" />{getOrderActionLabel(order.status)}
          </button>
        </div>
      )}
    </motion.div>
  );
}

function OrderColumn({ title, accent, orders, restaurantId, onOrderAction, isPending }:
  { title: string; accent: 'amber' | 'primary' | 'emerald'; orders: Order[]; restaurantId: string; onOrderAction: (o: Order) => void; isPending: boolean }) {
  const colorMap = {
    amber:   { header: 'border-amber-500/30 text-amber-400',    dot: 'bg-amber-400'   },
    primary: { header: 'border-primary/30 text-primary',        dot: 'bg-primary'     },
    emerald: { header: 'border-emerald-400/30 text-emerald-400',dot: 'bg-emerald-400' },
  };
  const c = colorMap[accent];
  return (
    <div className="flex flex-col gap-3 min-h-0 h-full">
      <div className={cn('flex items-center justify-between px-4 py-3 rounded-2xl border bg-white/[0.02] sticky top-0 z-10 backdrop-blur-xl', c.header)}>
        <h2 className="font-black uppercase tracking-[0.2em] text-xs flex items-center gap-2">
          <span className={cn('w-2 h-2 rounded-full animate-pulse', c.dot)} />{title}
        </h2>
        <span className="font-black italic text-xl">{orders.length}</span>
      </div>
      <div className="flex-1 overflow-y-auto space-y-3 pr-1 pb-4 kitchen-scrollbar">
        <AnimatePresence mode="popLayout">
          {orders.map(order => (
            <OrderCard key={order.id} order={order} restaurantId={restaurantId} onOrderAction={onOrderAction} isPending={isPending} />
          ))}
          {orders.length === 0 && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="text-center py-12 text-white/20">
              <ChefHat className="w-10 h-10 mx-auto mb-3 opacity-30" />
              <p className="text-[11px] font-bold uppercase tracking-widest">All clear</p>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}

export function KitchenDisplayPage() {
  const user = useAuthStore((state) => state.user);
  const restaurantId = user?.restaurantId;
  const { socket, joinKitchen, joinRestaurantManagement, on } = useSocket();
  const queryClient = useQueryClient();

  const { data: orders, isLoading } = useQuery({
    queryKey: ['kitchenOrders', restaurantId],
    queryFn: () => restaurantService.getOrders(restaurantId!, { status: 'active' }),
    enabled: !!restaurantId,
    refetchInterval: 8000,
  });

  const updateOrderMutation = useMutation({
    mutationFn: ({ orderId, status }: { orderId: string; status: Order['status'] }) =>
      restaurantService.updateOrderStatus(restaurantId!, orderId, status),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['kitchenOrders', restaurantId] }),
  });

  useEffect(() => {
    if (socket && restaurantId) {
      joinKitchen(restaurantId); joinRestaurantManagement(restaurantId);
      const refresh = () => queryClient.invalidateQueries({ queryKey: ['kitchenOrders', restaurantId] });
      const u1 = on('order:new', refresh); const u2 = on('order:updated', refresh); const u3 = on('order:item:updated', refresh);
      return () => { u1?.(); u2?.(); u3?.(); };
    }
  }, [socket, restaurantId, queryClient, joinKitchen, joinRestaurantManagement, on]);

  const orderList: Order[] = orders?.data || [];
  const incoming  = orderList.filter(o => ['PLACED', 'CONFIRMED'].includes(o.status));
  const preparing = orderList.filter(o => o.status === 'PREPARING');
  const ready     = orderList.filter(o => o.status === 'READY');

  const handleOrderAction = (order: Order) => {
    const next = getNextOrderStatus(order);
    if (next) updateOrderMutation.mutate({ orderId: order.id, status: next });
  };

  const totalItems    = orderList.reduce((s, o) => s + (o.items?.length ?? 0), 0);
  const servedItems   = orderList.reduce((s, o) => s + (o.items?.filter(i => i.itemStatus === 'SERVED').length ?? 0), 0);
  const preparedItems = orderList.reduce((s, o) => s + (o.items?.filter(i => ['READY','SERVED'].includes(i.itemStatus ?? '')).length ?? 0), 0);

  if (isLoading) return <GlobalStateOverlay type="loading" className="bg-[#0A0A0B]" message="Initializing Kitchen Command Center..." />;

  return (
    <div className="min-h-screen bg-[#0A0A0B] text-white p-4 md:p-6 -m-4 md:-m-8">
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between mb-5 gap-4">
        <div>
          <h1 className="text-3xl md:text-4xl font-black tracking-tighter flex items-center gap-3">
            <span className="w-3 h-3 bg-primary rounded-full animate-pulse" />KITCHEN COMMAND
          </h1>
          <p className="text-white/30 font-bold uppercase tracking-[0.2em] text-[10px] mt-1">{orderList.length} Active Orders  {totalItems} Items</p>
        </div>
        <div className="flex gap-2">
          {([
            { label: 'Incoming', value: incoming.length,  color: 'text-amber-400',   bg: 'bg-amber-500/10'   },
            { label: 'Cooking',  value: preparing.length, color: 'text-primary',     bg: 'bg-primary/10'     },
            { label: 'Ready',    value: ready.length,     color: 'text-emerald-400', bg: 'bg-emerald-500/10' },
            { label: 'Served',   value: `${servedItems}/${totalItems}`, color: 'text-white/50', bg: 'bg-white/5' },
          ] as const).map(s => (
            <div key={s.label} className={cn('px-3 py-2 rounded-xl border border-white/5 text-center min-w-[52px]', s.bg)}>
              <p className={cn('text-lg font-black leading-none', s.color)}>{String(s.value)}</p>
              <p className="text-[8px] text-white/30 uppercase tracking-wider mt-0.5">{s.label}</p>
            </div>
          ))}
          <div className="bg-white/5 border border-white/5 px-3 py-2 rounded-xl flex items-center gap-2">
            <Zap className="w-4 h-4 text-amber-400" />
            <div><p className="text-[8px] text-white/30 uppercase">Load</p><p className="font-black">{(orderList.length * 15 / 60).toFixed(1)}h</p></div>
          </div>
        </div>
      </div>

      {totalItems > 0 && (
        <div className="mb-5 bg-white/5 rounded-xl p-3 border border-white/5">
          <div className="flex justify-between text-[10px] font-bold text-white/40 uppercase tracking-wider mb-1.5">
            <span>Kitchen Progress</span><span>{preparedItems}/{totalItems} ready  {servedItems} served</span>
          </div>
          <div className="flex h-1.5 rounded-full overflow-hidden gap-0.5">
            <motion.div className="bg-emerald-500 rounded-full transition-all" style={{ width: `${totalItems ? (servedItems / totalItems) * 100 : 0}%` }} />
            <motion.div className="bg-primary rounded-full transition-all" style={{ width: `${totalItems ? ((preparedItems - servedItems) / totalItems) * 100 : 0}%` }} />
            <div className="flex-1 bg-white/10 rounded-full" />
          </div>
        </div>
      )}

      {orderList.length > 0 ? (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 md:gap-5 h-[calc(100vh-17rem)] lg:h-[calc(100vh-15rem)]">
          <OrderColumn title="Incoming"  accent="amber"   orders={incoming}  restaurantId={restaurantId!} onOrderAction={handleOrderAction} isPending={updateOrderMutation.isPending} />
          <OrderColumn title="Preparing" accent="primary" orders={preparing} restaurantId={restaurantId!} onOrderAction={handleOrderAction} isPending={updateOrderMutation.isPending} />
          <OrderColumn title="Ready"     accent="emerald" orders={ready}     restaurantId={restaurantId!} onOrderAction={handleOrderAction} isPending={updateOrderMutation.isPending} />
        </div>
      ) : (
        <GlobalStateOverlay type="empty" title="Silence in the Kitchen" message="No active orders. Enjoy the calm." className="bg-transparent text-white h-[60vh]" />
      )}
    </div>
  );
}
