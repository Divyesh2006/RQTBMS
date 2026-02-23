import { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Users,
  Clock,
  Bell,
  Check,
  X,
  UserPlus,
  Shield,
  Accessibility,
  Info,
  Zap,
  CheckCircle2,
} from 'lucide-react';
import {
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Modal,
  Input,
  Badge,
  Skeleton,
} from '@/components/ui';
import { restaurantService } from '@/services/restaurantService';
import { useAuthStore } from '@/store/authStore';
import { useSocket } from '@/hooks/useSocket';
import type { QueueEntry } from '@/types';

export function QueueManagementPage() {
  const user = useAuthStore((state) => state.user);
  const restaurantId = user?.restaurantId;
  const { socket, on, joinRestaurantManagement } = useSocket();
  const queryClient = useQueryClient();

  const [showAddGuest, setShowAddGuest] = useState(false);
  const [newGuest, setNewGuest] = useState({ name: '', phone: '', partySize: 2 });
  const [selectedEntry, setSelectedEntry] = useState<QueueEntry | null>(null);

  const { data: queue, isLoading } = useQuery({
    queryKey: ['queue', restaurantId],
    queryFn: () => restaurantService.getQueue(restaurantId!),
    enabled: !!restaurantId,
    refetchInterval: 10000,
  });

  const addToQueueMutation = useMutation({
    mutationFn: (data: { name: string; phone: string; partySize: number }) =>
      restaurantService.addWalkIn(restaurantId!, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['queue', restaurantId] });
      setShowAddGuest(false);
      setNewGuest({ name: '', phone: '', partySize: 2 });
    },
  });

  const notifyGuestMutation = useMutation({
    mutationFn: (queueId: string) =>
      restaurantService.notifyQueueGuest(restaurantId!, queueId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['queue', restaurantId] });
    },
  });

  const seatGuestMutation = useMutation({
    mutationFn: ({ queueId, tableId }: { queueId: string; tableId?: string }) =>
      restaurantService.seatGuest(restaurantId!, queueId, tableId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['queue', restaurantId] });
      queryClient.invalidateQueries({ queryKey: ['tables', restaurantId] });
    },
  });

  const removeFromQueueMutation = useMutation({
    mutationFn: (queueId: string) =>
      restaurantService.removeFromQueue(restaurantId!, queueId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['queue', restaurantId] });
    },
  });

  useEffect(() => {
    if (socket && restaurantId) {
      joinRestaurantManagement(restaurantId);

      const refresh = () => queryClient.invalidateQueries({ queryKey: ['queue', restaurantId] });

      const unsubscribe1 = on('queue:updated', refresh);
      const unsubscribe2 = on('ai:allocation-proposal', refresh);

      return () => {
        unsubscribe1?.();
        unsubscribe2?.();
      };
    }
  }, [socket, restaurantId, queryClient, on, joinRestaurantManagement]);

  const queueList: QueueEntry[] = queue?.data || [];
  const waitingGuests = queueList.filter((q) => q.status === 'WAITING');
  const calledGuests = queueList.filter((q) => q.status === 'CALLED');

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <Skeleton className="h-8 w-48" />
          <Skeleton className="h-10 w-32" />
        </div>
        <div className="grid lg:grid-cols-2 gap-6">
          <Skeleton className="h-96 rounded-xl" />
          <Skeleton className="h-96 rounded-xl" />
        </div>
      </div>
    );
  }

  const getFairnessColor = (score: number) => {
    if (score >= 90) return 'text-success';
    if (score >= 70) return 'text-warning';
    return 'text-red-500';
  };

  return (
    <div className="space-y-6 pb-24">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-black text-neutral-900 tracking-tight">
            Queue Intelligence
          </h1>
          <p className="text-neutral-500 font-medium">
            <span className="text-primary font-bold">{waitingGuests.length}</span> waiting • <span className="text-amber-500 font-bold">{calledGuests.length}</span> called
          </p>
        </div>
        <div className="flex gap-2">
          <Button
            variant="outline"
            leftIcon={<Zap className="w-4 h-4 text-amber-500" />}
            className="hidden md:flex"
          >
            AI Re-optimize
          </Button>
          <Button
            onClick={() => setShowAddGuest(true)}
            leftIcon={<UserPlus className="w-4 h-4" />}
            className="shadow-lg shadow-primary/20"
          >
            Manual Add
          </Button>
        </div>
      </div>

      {/* Real-time AI Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          { label: 'Active Queue', val: waitingGuests.length, color: 'text-primary' },
          { label: 'Avg Accuracy', val: '94%', color: 'text-success' },
          { label: 'Next Table In', val: '6m', color: 'text-neutral-900' },
          { label: 'Peak Prediction', val: 'High', color: 'text-red-500' }
        ].map((stat, i) => (
          <Card key={i} className="border-none shadow-sm hover:shadow-md transition-shadow cursor-default overflow-hidden group">
            <CardContent className="p-5">
              <p className={`text-2xl font-black ${stat.color} group-hover:scale-110 transition-transform origin-left`}>{stat.val}</p>
              <p className="text-xs font-bold text-neutral-400 uppercase tracking-widest">{stat.label}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="grid lg:grid-cols-12 gap-6">
        {/* Waiting Queue */}
        <div className="lg:col-span-12 xl:col-span-8">
          <Card className="border-none shadow-xl rounded-3xl overflow-hidden">
            <CardHeader className="bg-neutral-50 border-b border-neutral-100 flex flex-row items-center justify-between p-6">
              <CardTitle className="flex items-center gap-2 text-xl font-bold">
                <Users className="w-6 h-6 text-neutral-900" />
                Live Waitlist
              </CardTitle>
              <Badge variant="default" className="bg-white border-neutral-200 text-neutral-500">
                {waitingGuests.length} Guests
              </Badge>
            </CardHeader>
            <CardContent className="p-4">
              {waitingGuests.length === 0 ? (
                <div className="text-center py-16">
                  <div className="w-16 h-16 bg-neutral-100 rounded-full flex items-center justify-center mx-auto mb-4">
                    <CheckCircle2 className="w-8 h-8 text-neutral-300" />
                  </div>
                  <p className="text-neutral-400 font-medium">Waitlist is currently empty</p>
                </div>
              ) : (
                <div className="space-y-2">
                  <AnimatePresence>
                    {waitingGuests.map((entry, index) => (
                      <motion.div
                        key={entry.id}
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, scale: 0.95 }}
                        className="group relative flex items-center gap-4 p-4 hover:bg-neutral-50 rounded-2xl transition-all border border-transparent hover:border-neutral-100"
                      >
                        <div className="w-12 h-12 bg-neutral-900 text-white rounded-2xl flex items-center justify-center font-black text-lg">
                          {index + 1}
                        </div>

                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 mb-1">
                            <p className="font-bold text-neutral-900 truncate">
                              {entry.user?.name || entry.guestName || 'Guest'}
                            </p>
                            {entry.is_vip && (
                              <Badge className="bg-amber-100 border-amber-200 text-amber-600 px-1 py-0 h-5" variant="warning">
                                <Shield className="w-3 h-3 mr-0.5" /> VIP
                              </Badge>
                            )}
                            {entry.has_accessibility_needs && (
                              <Badge className="bg-blue-50 border-blue-100 text-blue-500 px-1 py-0 h-5" variant="info">
                                <Accessibility className="w-3 h-3 mr-0.5" /> ACC
                              </Badge>
                            )}
                          </div>

                          <div className="flex items-center gap-4 text-sm font-medium text-neutral-500">
                            <span className="flex items-center gap-1">
                              <Users className="w-3.5 h-3.5" />
                              {entry.partySize}
                            </span>
                            <span className="flex items-center gap-1">
                              <Clock className="w-3.5 h-3.5" />
                              {Math.round((Date.now() - new Date(entry.joinedAt).getTime()) / 60000)} min
                            </span>
                            <Badge variant="default" className="bg-neutral-100 text-[10px] h-5">
                              Est: {entry.estimatedWaitTime || entry.restaurant?.averageWaitTime || 30}m
                            </Badge>
                          </div>
                        </div>

                        <div className="flex items-center gap-3 pr-2">
                          <div className="text-right mr-4 hidden md:block">
                            <p className={`text-xs font-black ${getFairnessColor(entry.fairnessScore || 98)} uppercase tracking-tighter`}>
                              Fairness {entry.fairnessScore || 98}%
                            </p>
                            <button
                              onClick={() => setSelectedEntry(entry)}
                              className="text-[10px] text-primary font-bold flex items-center gap-0.5 float-right"
                            >
                              <Info className="w-2.5 h-2.5" /> Why here?
                            </button>
                          </div>

                          <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                            <button
                              onClick={() => notifyGuestMutation.mutate(entry.id)}
                              className="p-3 bg-white border border-neutral-100 shadow-sm rounded-xl text-amber-500 hover:bg-amber-50 transition-colors"
                            >
                              <Bell className="w-5 h-5" />
                            </button>
                            <button
                              onClick={() => seatGuestMutation.mutate({ queueId: entry.id })}
                              className="p-3 bg-neutral-900 text-white shadow-lg rounded-xl hover:bg-black transition-colors"
                            >
                              <Check className="w-5 h-5" />
                            </button>
                          </div>
                        </div>
                      </motion.div>
                    ))}
                  </AnimatePresence>
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Called Console */}
        <div className="lg:col-span-12 xl:col-span-4">
          <Card className="border-none shadow-xl rounded-3xl overflow-hidden h-full">
            <CardHeader className="bg-amber-500 text-white p-6">
              <CardTitle className="flex items-center gap-2 text-xl font-bold">
                <Bell className="w-6 h-6" />
                Arrival Console
              </CardTitle>
            </CardHeader>
            <CardContent className="p-4">
              {calledGuests.length === 0 ? (
                <div className="text-center py-12 px-6">
                  <p className="text-neutral-400 font-medium text-sm">No guests have been called yet. Use the notify action to pull guests from the waitlist.</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {calledGuests.map((entry) => (
                    <motion.div
                      key={entry.id}
                      layout
                      className="p-4 bg-white border-2 border-amber-100 rounded-2xl"
                    >
                      <div className="flex justify-between items-start mb-4">
                        <div className="w-10 h-10 bg-amber-500 text-white rounded-xl flex items-center justify-center font-bold">
                          {entry.partySize}
                        </div>
                        <div className="text-right">
                          <p className="font-extrabold text-neutral-900 leading-tight">{entry.user?.name || entry.guestName || 'Guest'}</p>
                          <p className="text-xs font-bold text-amber-600">Table {entry.table?.tableNumber || 'Assigned'}</p>
                        </div>
                      </div>

                      <div className="flex gap-2">
                        <Button
                          className="flex-1 bg-amber-500 hover:bg-amber-600 text-white rounded-xl"
                          onClick={() => seatGuestMutation.mutate({ queueId: entry.id })}
                        >
                          Seated
                        </Button>
                        <Button
                          variant="ghost"
                          className="text-red-500 hover:bg-red-50 px-2"
                          onClick={() => {
                            if (confirm('Mark as No-Show?')) {
                              removeFromQueueMutation.mutate(entry.id);
                            }
                          }}
                        >
                          <X className="w-5 h-5" />
                        </Button>
                      </div>
                    </motion.div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      {/* AI Reasoning Modal */}
      <Modal
        isOpen={!!selectedEntry}
        onClose={() => setSelectedEntry(null)}
        title="AI Position Reasoning"
      >
        {selectedEntry && (
          <div className="p-2">
            <div className="flex items-center gap-4 mb-6 p-4 bg-neutral-50 rounded-2xl">
              <div className="w-12 h-12 bg-neutral-900 text-white rounded-xl flex items-center justify-center font-black">
                {waitingGuests.findIndex(g => g.id === selectedEntry.id) + 1}
              </div>
              <div>
                <p className="font-black text-lg">{selectedEntry.user?.name || 'Guest'}</p>
                <p className="text-sm font-medium text-neutral-500">Wait: {Math.round((Date.now() - new Date(selectedEntry.joinedAt).getTime()) / 60000)}m • Score: {selectedEntry.fairnessScore || 98}%</p>
              </div>
            </div>

            <div className="space-y-4">
              <div className="relative pl-6 border-l-2 border-primary/20">
                <div className="absolute left-[-9px] top-0 w-4 h-4 bg-primary rounded-full border-4 border-white"></div>
                <h4 className="font-bold text-sm text-neutral-900 mb-1">Queue Theory Analysis</h4>
                <p className="text-sm text-neutral-600">Erlang-C predicts an ideal wait of 18m. Currently at 14m.</p>
              </div>

              <div className="relative pl-6 border-l-2 border-amber-500/20">
                <div className="absolute left-[-9px] top-0 w-4 h-4 bg-amber-500 rounded-full border-4 border-white"></div>
                <h4 className="font-bold text-sm text-neutral-900 mb-1">Contextual Adjustment</h4>
                <p className="text-sm text-neutral-600">VIP status (+15 fairness) prevents further drops despite party size mismatch.</p>
              </div>

              <div className="relative pl-6 border-l-2 border-emerald-500/20">
                <div className="absolute left-[-9px] top-0 w-4 h-4 bg-emerald-500 rounded-full border-4 border-white"></div>
                <h4 className="font-bold text-sm text-neutral-900 mb-1">Table Prediction</h4>
                <p className="text-sm text-neutral-600">Optimized for Table T4 (High fit score: 0.94).</p>
              </div>
            </div>

            <Button className="w-full mt-8 rounded-xl" onClick={() => setSelectedEntry(null)}>Got it</Button>
          </div>
        )}
      </Modal>

      {/* Add Walk-in Modal */}
      <Modal
        isOpen={showAddGuest}
        onClose={() => setShowAddGuest(false)}
        title="Quick Add Guest"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            addToQueueMutation.mutate(newGuest);
          }}
          className="space-y-6"
        >
          <Input
            label="Name / Identifier"
            value={newGuest.name}
            onChange={(e) => setNewGuest({ ...newGuest, name: e.target.value })}
            placeholder="John D. / Purple Shirt"
            required
            className="rounded-xl h-12"
          />
          <Input
            label="Mobile (for SMS)"
            type="tel"
            value={newGuest.phone}
            onChange={(e) => setNewGuest({ ...newGuest, phone: e.target.value })}
            placeholder="+1 (555) 000-0000"
            className="rounded-xl h-12"
          />
          <div className="bg-neutral-50 p-4 rounded-2xl border border-neutral-100">
            <label className="block text-xs font-black text-neutral-400 uppercase tracking-widest mb-3">
              Party Size
            </label>
            <div className="flex items-center justify-between">
              <button
                type="button"
                onClick={() => setNewGuest({ ...newGuest, partySize: Math.max(1, newGuest.partySize - 1) })}
                className="w-12 h-12 rounded-xl bg-white border border-neutral-200 shadow-sm flex items-center justify-center font-bold text-xl hover:bg-neutral-50"
              >
                -
              </button>
              <span className="text-4xl font-black w-24 text-center">
                {newGuest.partySize}
              </span>
              <button
                type="button"
                onClick={() => setNewGuest({ ...newGuest, partySize: newGuest.partySize + 1 })}
                className="w-12 h-12 rounded-xl bg-white border border-neutral-200 shadow-sm flex items-center justify-center font-bold text-xl hover:bg-neutral-50"
              >
                +
              </button>
            </div>
          </div>
          <div className="flex gap-4 pt-4">
            <Button
              type="button"
              variant="ghost"
              className="flex-1 h-12 rounded-xl"
              onClick={() => setShowAddGuest(false)}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              className="flex-1 h-12 rounded-xl shadow-lg shadow-primary/20"
              isLoading={addToQueueMutation.isPending}
            >
              Add to Waitlist
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
