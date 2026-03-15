import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Bell,
  CheckCircle2,
  LogOut,
  MapPin,
  Sparkles,
  Users,
  ChefHat,
} from 'lucide-react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import confetti from 'canvas-confetti';

import { Badge, Button, Card, CardContent, Modal } from '@/components/ui';
import { customerService } from '@/services/customerService';
import { useSocket } from '@/hooks/useSocket';
import type { Order } from '@/types';
import { formatPortionLabel, isPortionSize } from '@/utils/portionPricing';

interface LiveQueueUpdate {
  currentPosition: number;
  peopleAhead: number;
  totalInQueue: number;
  estimatedWaitTime: number;
  availableTables: number;
  canLeave: boolean;
}

interface BillPaidData {
  redirect: boolean;
  tableNumber: string;
  subtotal: number;
  tax: number;
  total: number;
  paymentStatus: string;
  message: string;
  orders: any[];
}

export function QueueStatusPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { socket, on } = useSocket();

  const [showLeaveConfirm, setShowLeaveConfirm] = useState(false);
  const [arrivalTimeLeft, setArrivalTimeLeft] = useState<number | null>(null);
  const [showCelebration, setShowCelebration] = useState(false);
  const [liveUpdate, setLiveUpdate] = useState<LiveQueueUpdate | null>(null);
  const [showBillPaidSuccess, setShowBillPaidSuccess] = useState(false);
  const [billData, setBillData] = useState<BillPaidData | null>(null);

  const { data: queueData, isLoading } = useQuery({
    queryKey: ['myQueue'],
    queryFn: () => customerService.getMyQueueStatus(),
    refetchInterval: 10000,
  });

  const { data: activeOrders } = useQuery<Order[]>({
    queryKey: ['myOrders'],
    queryFn: () => customerService.getOrderHistory(),
    enabled: queueData?.status === 'SEATED',
    select: (orders) => orders.filter((o: Order) => !['COMPLETED', 'CANCELLED'].includes(o.status)),
    refetchInterval: 6000,
  });

  const { data: recommendations } = useQuery({
    queryKey: ['aiRecommendations', queueData?.restaurantId],
    queryFn: () => customerService.getOrderAheadRecommendations(queueData!.restaurantId!),
    enabled: !!queueData?.restaurantId,
  });

  const leaveQueueMutation = useMutation({
    mutationFn: (queueId: string) => customerService.leaveQueue(queueId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['myQueue'] });
      navigate('/home');
    },
  });

  useEffect(() => {
    if (!socket) return;

    const refresh = () => {
      queryClient.invalidateQueries({ queryKey: ['myQueue'] });
      queryClient.invalidateQueries({ queryKey: ['myOrders'] });
    };

    const u1 = on('queue:called', () => {
      refresh();
      setShowCelebration(true);
      confetti({
        particleCount: 180,
        spread: 70,
        origin: { y: 0.65 },
        colors: ['#2830D6', '#16D9DD', '#10B981', '#FFFFFF'],
      });
    });
    const u2 = on('queue:seated', refresh);
    const u3 = on('queue:updated', refresh);
    const u4 = on('order:updated', () => queryClient.invalidateQueries({ queryKey: ['myOrders'] }));
    const u5 = on('order:item:updated', () => queryClient.invalidateQueries({ queryKey: ['myOrders'] }));
    const u6 = on('queue:live-update', (data: LiveQueueUpdate) => setLiveUpdate(data));
    const u7 = on('bill:paid', (data: BillPaidData) => {
      setBillData(data);
      setShowBillPaidSuccess(true);
      confetti({
        particleCount: 260,
        spread: 90,
        origin: { y: 0.6 },
        colors: ['#10B981', '#22C55E', '#16D9DD', '#2830D6'],
      });
      refresh();
      setTimeout(() => {
        setShowBillPaidSuccess(false);
        navigate('/orders');
      }, 5000);
    });

    return () => {
      u1?.();
      u2?.();
      u3?.();
      u4?.();
      u5?.();
      u6?.();
      u7?.();
    };
  }, [socket, on, navigate, queryClient]);

  useEffect(() => {
    let interval: NodeJS.Timeout;

    if (queueData?.status === 'CALLED' && queueData.arrivalDeadlineAt) {
      const deadline = new Date(queueData.arrivalDeadlineAt).getTime();
      interval = setInterval(() => {
        const diff = Math.max(0, Math.floor((deadline - Date.now()) / 1000));
        setArrivalTimeLeft(diff);
        if (diff === 0) clearInterval(interval);
      }, 1000);
    }

    return () => clearInterval(interval);
  }, [queueData]);

  const formatCountdown = (seconds: number) => {
    const m = Math.floor(seconds / 60);
    const s = (seconds % 60).toString().padStart(2, '0');
    return `${m}:${s}`;
  };

  const queue = queueData;
  const isWaiting = queue?.status === 'WAITING';
  const isNearBy = queue?.status === 'NEAR_BY';
  const isCalled = queue?.status === 'CALLED';
  const isSeated = queue?.status === 'SEATED';
  const isCompleted = queue?.status === 'COMPLETED';

  const displayPosition =
    liveUpdate?.currentPosition ??
    queue?.currentPosition ??
    queue?.position ??
    queue?.queuePosition ??
    0;
  const displayEta = liveUpdate?.estimatedWaitTime ?? queue?.estimatedWaitTime ?? 15;
  const displayAhead = liveUpdate?.peopleAhead ?? Math.max(0, displayPosition - 1);
  const canLeaveQueue = liveUpdate?.canLeave ?? queue?.canLeave ?? (isWaiting || isNearBy);
  const queueStatusLabel = isCalled
    ? 'Called'
    : isSeated
      ? 'Seated'
      : isNearBy
        ? 'Nearby'
        : isCompleted
          ? 'Completed'
          : 'In Queue';

  const steps = useMemo(() => {
    const currentStep = isSeated || isCompleted ? 3 : isCalled ? 2 : queue ? 1 : 0;
    return [
      { label: 'Joined', done: currentStep >= 0 },
      { label: 'Waiting', done: currentStep >= 1 },
      { label: 'Called', done: currentStep >= 2 },
      { label: 'Seated', done: currentStep >= 3 },
    ];
  }, [isCalled, isSeated, isCompleted, queue]);

  if (isLoading) {
    return (
      <div className="min-h-[70vh] flex items-center justify-center">
        <Card className="w-full max-w-md text-center">
          <CardContent className="p-10 space-y-4">
            <div className="w-16 h-16 mx-auto rounded-3xl bg-primary-50 border border-primary-100 flex items-center justify-center animate-pulse">
              <Users className="w-8 h-8 text-primary" />
            </div>
            <p className="text-sm font-semibold text-neutral-500 uppercase tracking-[0.14em]">Loading Queue Status</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (!queue) {
    return (
      <div className="min-h-[70vh] flex items-center justify-center">
        <Card className="w-full max-w-lg text-center border-neutral-200">
          <CardContent className="p-10">
            <div className="w-20 h-20 mx-auto rounded-3xl bg-neutral-100 border border-neutral-200 flex items-center justify-center mb-5">
              <ChefHat className="w-10 h-10 text-neutral-400" />
            </div>
            <h2 className="text-3xl font-heading font-bold text-neutral-900 tracking-tight mb-2">Not in any queue</h2>
            <p className="text-neutral-500 mb-8">Find a restaurant and join a queue to track your live position here.</p>
            <Button size="lg" onClick={() => navigate('/home')}>Find a Restaurant</Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="pb-28 space-y-5">
      <Card className="overflow-hidden p-0 border-neutral-200">
        <div className="bg-gradient-to-r from-primary to-primary-700 text-white p-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-[11px] uppercase tracking-[0.14em] text-white/75 font-semibold">Live ETA</p>
              <h2 className="text-2xl font-heading font-bold tracking-tight">{queue.restaurant?.name || 'Restaurant'}</h2>
              <p className="text-xs text-white/80 mt-1 inline-flex items-center gap-1">
                <MapPin className="w-3 h-3" /> {queue.restaurant?.address || 'Location updating'}
              </p>
            </div>
            <Badge className="bg-white/15 text-white border-white/30">{queueStatusLabel}</Badge>
          </div>
        </div>

        <CardContent className="p-5 bg-white">
          <div className="grid grid-cols-3 gap-3 mb-5">
            <div className="rounded-2xl border border-neutral-200 p-3 text-center bg-neutral-50">
              <p className="text-3xl font-heading font-bold text-primary">#{displayPosition}</p>
              <p className="text-xs text-neutral-500 uppercase tracking-[0.1em] font-semibold">Position</p>
            </div>
            <div className="rounded-2xl border border-neutral-200 p-3 text-center bg-neutral-50">
              <p className="text-3xl font-heading font-bold text-neutral-900">{displayAhead}</p>
              <p className="text-xs text-neutral-500 uppercase tracking-[0.1em] font-semibold">Ahead</p>
            </div>
            <div className="rounded-2xl border border-neutral-200 p-3 text-center bg-neutral-50">
              <p className="text-3xl font-heading font-bold text-neutral-900">{displayEta}</p>
              <p className="text-xs text-neutral-500 uppercase tracking-[0.1em] font-semibold">Mins</p>
            </div>
          </div>

          <div className="rounded-2xl border border-primary-100 bg-primary-50 p-4 flex items-start gap-3">
            <div className="w-8 h-8 rounded-xl bg-white flex items-center justify-center border border-primary-100">
              <Sparkles className="w-4 h-4 text-primary" />
            </div>
            <div>
              <p className="text-sm font-bold text-primary">Queue Intelligence</p>
              <p className="text-xs text-primary/80 mt-0.5">
                {liveUpdate
                  ? `Real-time tracking active • ${liveUpdate.totalInQueue} in queue • ${liveUpdate.availableTables} tables available`
                  : `AI confidence: ${queue.aiConfidence || 'medium'} • likely table: ${queue.aiLikelyTable || 'auto-assigned'}`}
              </p>
            </div>
          </div>

          <div className="mt-6">
            <div className="flex items-center justify-between mb-3">
              <p className="text-xs uppercase tracking-[0.12em] text-neutral-500 font-semibold">Queue Journey</p>
              <Badge size="sm">Step {isSeated || isCompleted ? 4 : isCalled ? 3 : 2} of 4</Badge>
            </div>
            <div className="grid grid-cols-4 gap-2">
              {steps.map((step) => (
                <div key={step.label} className="text-center">
                  <div className={`w-8 h-8 mx-auto rounded-full flex items-center justify-center border ${step.done ? 'bg-primary border-primary text-white' : 'bg-white border-neutral-200 text-neutral-400'}`}>
                    {step.done ? <CheckCircle2 className="w-4 h-4" /> : <span className="text-[10px] font-bold">•</span>}
                  </div>
                  <p className="text-[10px] mt-1.5 text-neutral-500 font-semibold">{step.label}</p>
                </div>
              ))}
            </div>
          </div>
        </CardContent>
      </Card>

      {isCalled && arrivalTimeLeft !== null && (
        <Card className="border-amber-200 bg-amber-50">
          <CardContent className="p-5 text-center">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-100 text-amber-800 border border-amber-200 text-xs font-semibold uppercase tracking-[0.1em]">
              <Bell className="w-3.5 h-3.5" /> Called Now
            </div>
            <h3 className="text-4xl font-heading font-bold text-amber-700 mt-3 tabular-nums">{formatCountdown(arrivalTimeLeft)}</h3>
            <p className="text-sm text-amber-800 mt-1">Please arrive at the host stand soon.</p>
          </CardContent>
        </Card>
      )}

      {isNearBy && (
        <Card className="border-sky-200 bg-sky-50">
          <CardContent className="p-5 text-center">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-sky-100 text-sky-800 border border-sky-200 text-xs font-semibold uppercase tracking-[0.1em]">
              <MapPin className="w-3.5 h-3.5" /> You&apos;re Nearby
            </div>
            <p className="text-sm text-sky-800 mt-2">Stay close to the host stand. Your table may be called soon.</p>
          </CardContent>
        </Card>
      )}

      {(isWaiting || isNearBy) && recommendations?.data?.length > 0 && (
        <Card className="border-neutral-200">
          <CardContent className="p-5">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-lg font-heading font-bold text-neutral-900">AI Smart Picks</h3>
              <Badge variant="secondary">Order Ahead</Badge>
            </div>
            <div className="grid sm:grid-cols-2 gap-3">
              {recommendations.data.slice(0, 4).map((item: any) => (
                <div key={item.id} className="rounded-2xl border border-neutral-200 p-3 bg-white">
                  <p className="font-bold text-sm text-neutral-900">{item.name}</p>
                  <p className="text-xs text-neutral-500 mt-1 line-clamp-2">{item.recommendationReason}</p>
                  <div className="mt-2 flex items-center justify-between">
                    <span className="font-bold text-primary">₹{item.price}</span>
                    <Button size="sm" variant="outline" onClick={() => navigate(`/restaurant/${queue.restaurantId}`)}>Add</Button>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {isSeated && activeOrders && activeOrders.length > 0 && (
        <Card className="border-neutral-200">
          <CardContent className="p-5 space-y-4">
            <h3 className="text-lg font-heading font-bold text-neutral-900">Active Dishes</h3>
            {activeOrders.map((order: Order) => (
              <div key={order.id} className="rounded-2xl border border-neutral-200 p-3 bg-white">
                <div className="flex items-center justify-between mb-2">
                  <p className="font-bold text-neutral-900">Order #{order.id.slice(-6).toUpperCase()}</p>
                  <Badge>{order.status}</Badge>
                </div>
                <div className="space-y-2">
                  {order.items?.map((item) => (
                    <div key={item.id} className="flex items-center justify-between text-sm">
                      <span className="text-neutral-600">
                        {item.quantity}x {item.menuItem?.name || 'Item'}
                        {isPortionSize(item.customizations?.portionSize)
                          ? ` (${formatPortionLabel(item.customizations.portionSize)})`
                          : ''}
                      </span>
                      <Badge size="sm">{item.itemStatus || 'PENDING'}</Badge>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      <div className="fixed bottom-0 left-0 right-0 z-30 bg-white/90 backdrop-blur-xl border-t border-neutral-200 px-4 py-3">
        <Button
          fullWidth
          variant="danger"
          onClick={() => setShowLeaveConfirm(true)}
          disabled={!canLeaveQueue}
          leftIcon={<LogOut className="w-4 h-4" />}
        >
          {canLeaveQueue ? 'Leave Queue' : 'Cannot Leave Right Now'}
        </Button>
      </div>

      <Modal isOpen={showLeaveConfirm} onClose={() => setShowLeaveConfirm(false)} title="Leave queue?">
        <div className="space-y-4">
          <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">
            <p className="font-semibold">You will lose your current position.</p>
            <p className="text-red-600 mt-1">If you leave now, you need to rejoin from the end of the queue.</p>
          </div>
          <div className="flex gap-3">
            <Button variant="outline" fullWidth onClick={() => setShowLeaveConfirm(false)}>Stay</Button>
            <Button
              variant="danger"
              fullWidth
              onClick={() => queue.id && leaveQueueMutation.mutate(queue.id)}
              isLoading={leaveQueueMutation.isPending}
            >
              Leave
            </Button>
          </div>
        </div>
      </Modal>

      <Modal isOpen={showCelebration} onClose={() => setShowCelebration(false)} title="Your table is ready!">
        <div className="text-center space-y-4">
          <div className="w-16 h-16 mx-auto rounded-2xl bg-amber-100 border border-amber-200 flex items-center justify-center">
            <Bell className="w-8 h-8 text-amber-600" />
          </div>
          <p className="text-neutral-700 font-medium">
            Head to the host stand at <span className="font-bold">{queue.restaurant?.name}</span>.
          </p>
          <Button fullWidth onClick={() => setShowCelebration(false)}>I&apos;m on my way</Button>
        </div>
      </Modal>

      <Modal isOpen={showBillPaidSuccess && !!billData} onClose={() => setShowBillPaidSuccess(false)} title="Payment Successful">
        {billData && (
          <div className="space-y-4">
            <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4">
              <p className="text-sm text-emerald-700 font-semibold">Thank you for dining with us.</p>
              <p className="text-xs text-emerald-600 mt-1">{billData.message}</p>
            </div>
            <div className="space-y-2 text-sm">
              <div className="flex justify-between"><span className="text-neutral-500">Table</span><span className="font-semibold">{billData.tableNumber}</span></div>
              <div className="flex justify-between"><span className="text-neutral-500">Subtotal</span><span className="font-semibold">₹{billData.subtotal.toFixed(2)}</span></div>
              <div className="flex justify-between"><span className="text-neutral-500">Tax</span><span className="font-semibold">₹{billData.tax.toFixed(2)}</span></div>
              <div className="flex justify-between pt-2 border-t border-neutral-200"><span className="font-semibold">Total Paid</span><span className="font-bold text-primary">₹{billData.total.toFixed(2)}</span></div>
            </div>
            <Button fullWidth onClick={() => navigate('/orders')}>View Order History</Button>
          </div>
        )}
      </Modal>
    </div>
  );
}
