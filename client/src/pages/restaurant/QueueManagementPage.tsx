import { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Users,
  Clock,
  Phone,
  Bell,
  Check,
  X,
  UserPlus,
  ChevronRight,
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
  const socket = useSocket();
  const queryClient = useQueryClient();

  const [showAddGuest, setShowAddGuest] = useState(false);
  const [newGuest, setNewGuest] = useState({ name: '', phone: '', partySize: 2 });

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
    if (socket) {
      socket.on('queue:updated', () => {
        queryClient.invalidateQueries({ queryKey: ['queue', restaurantId] });
      });

      socket.on('queue:new-entry', () => {
        queryClient.invalidateQueries({ queryKey: ['queue', restaurantId] });
      });

      return () => {
        socket.off('queue:updated');
        socket.off('queue:new-entry');
      };
    }
  }, [socket, restaurantId, queryClient]);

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

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-heading font-bold text-neutral-900">
            Queue Management
          </h1>
          <p className="text-neutral-600">
            {waitingGuests.length} waiting • {calledGuests.length} called
          </p>
        </div>
        <Button
          onClick={() => setShowAddGuest(true)}
          leftIcon={<UserPlus className="w-4 h-4" />}
        >
          Add Walk-in
        </Button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-3 gap-4">
        <Card>
          <CardContent className="p-4 text-center">
            <p className="text-3xl font-bold text-primary">{waitingGuests.length}</p>
            <p className="text-sm text-neutral-500">In Queue</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 text-center">
            <p className="text-3xl font-bold text-warning">{calledGuests.length}</p>
            <p className="text-sm text-neutral-500">Called</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 text-center">
            <p className="text-3xl font-bold text-neutral-900">
              ~{waitingGuests.length * 5 || 0}
            </p>
            <p className="text-sm text-neutral-500">Min Wait</p>
          </CardContent>
        </Card>
      </div>

      <div className="grid lg:grid-cols-2 gap-6">
        {/* Waiting Queue */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Users className="w-5 h-5" />
              Waiting ({waitingGuests.length})
            </CardTitle>
          </CardHeader>
          <CardContent>
            {waitingGuests.length === 0 ? (
              <p className="text-neutral-500 text-center py-8">
                No guests waiting in queue
              </p>
            ) : (
              <div className="space-y-3">
                <AnimatePresence>
                  {waitingGuests.map((entry, index) => (
                    <motion.div
                      key={entry.id}
                      initial={{ opacity: 0, x: -20 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, x: 20 }}
                      className="flex items-center gap-3 p-3 bg-neutral-50 rounded-lg"
                    >
                      <div className="w-10 h-10 bg-primary text-white rounded-full flex items-center justify-center font-bold">
                        {index + 1}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="font-medium text-neutral-900 truncate">
                          {entry.user?.name || entry.guestName || 'Guest'}
                        </p>
                        <div className="flex items-center gap-3 text-sm text-neutral-500">
                          <span className="flex items-center gap-1">
                            <Users className="w-3 h-3" />
                            {entry.partySize}
                          </span>
                          <span className="flex items-center gap-1">
                            <Clock className="w-3 h-3" />
                            {Math.round(
                              (Date.now() - new Date(entry.joinedAt).getTime()) / 60000
                            )}{' '}
                            min
                          </span>
                        </div>
                      </div>
                      <div className="flex items-center gap-1">
                        <button
                          onClick={() => notifyGuestMutation.mutate(entry.id)}
                          className="p-2 rounded-lg text-warning hover:bg-warning/10 transition-colors"
                          title="Notify guest"
                        >
                          <Bell className="w-5 h-5" />
                        </button>
                        <button
                          onClick={() =>
                            seatGuestMutation.mutate({ queueId: entry.id })
                          }
                          className="p-2 rounded-lg text-success hover:bg-success/10 transition-colors"
                          title="Seat guest"
                        >
                          <Check className="w-5 h-5" />
                        </button>
                        <button
                          onClick={() => {
                            if (confirm('Remove from queue?')) {
                              removeFromQueueMutation.mutate(entry.id);
                            }
                          }}
                          className="p-2 rounded-lg text-error hover:bg-error/10 transition-colors"
                          title="Remove from queue"
                        >
                          <X className="w-5 h-5" />
                        </button>
                      </div>
                    </motion.div>
                  ))}
                </AnimatePresence>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Called Queue */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Bell className="w-5 h-5 text-warning" />
              Called ({calledGuests.length})
            </CardTitle>
          </CardHeader>
          <CardContent>
            {calledGuests.length === 0 ? (
              <p className="text-neutral-500 text-center py-8">
                No called guests
              </p>
            ) : (
              <div className="space-y-3">
                <AnimatePresence>
                  {calledGuests.map((entry) => (
                    <motion.div
                      key={entry.id}
                      initial={{ opacity: 0, x: -20 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, x: 20 }}
                      className="flex items-center gap-3 p-3 bg-warning/10 border border-warning/20 rounded-lg"
                    >
                      <div className="w-10 h-10 bg-warning text-white rounded-full flex items-center justify-center">
                        <Bell className="w-5 h-5" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="font-medium text-neutral-900 truncate">
                          {entry.user?.name || entry.guestName || 'Guest'}
                        </p>
                        <div className="flex items-center gap-3 text-sm text-neutral-500">
                          <span className="flex items-center gap-1">
                            <Users className="w-3 h-3" />
                            {entry.partySize}
                          </span>
                          {(entry.user?.phone || entry.guestPhone) && (
                            <span className="flex items-center gap-1">
                              <Phone className="w-3 h-3" />
                              {entry.user?.phone || entry.guestPhone}
                            </span>
                          )}
                        </div>
                      </div>
                      <div className="flex items-center gap-1">
                        <Button
                          size="sm"
                          onClick={() =>
                            seatGuestMutation.mutate({ queueId: entry.id })
                          }
                          leftIcon={<Check className="w-4 h-4" />}
                        >
                          Seat
                        </Button>
                        <button
                          onClick={() => {
                            if (confirm('Mark as no-show?')) {
                              removeFromQueueMutation.mutate(entry.id);
                            }
                          }}
                          className="p-2 rounded-lg text-error hover:bg-error/10 transition-colors"
                          title="No show"
                        >
                          <X className="w-5 h-5" />
                        </button>
                      </div>
                    </motion.div>
                  ))}
                </AnimatePresence>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Add Walk-in Modal */}
      <Modal
        isOpen={showAddGuest}
        onClose={() => setShowAddGuest(false)}
        title="Add Walk-in Guest"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            addToQueueMutation.mutate(newGuest);
          }}
          className="space-y-4"
        >
          <Input
            label="Guest Name"
            value={newGuest.name}
            onChange={(e) => setNewGuest({ ...newGuest, name: e.target.value })}
            placeholder="Enter guest name"
            required
          />
          <Input
            label="Phone Number (Optional)"
            type="tel"
            value={newGuest.phone}
            onChange={(e) => setNewGuest({ ...newGuest, phone: e.target.value })}
            placeholder="For notifications"
          />
          <div>
            <label className="block text-sm font-medium text-neutral-700 mb-2">
              Party Size
            </label>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() =>
                  setNewGuest({
                    ...newGuest,
                    partySize: Math.max(1, newGuest.partySize - 1),
                  })
                }
                className="w-10 h-10 rounded-full border border-neutral-200 flex items-center justify-center hover:bg-neutral-50"
              >
                -
              </button>
              <span className="text-2xl font-bold w-12 text-center">
                {newGuest.partySize}
              </span>
              <button
                type="button"
                onClick={() =>
                  setNewGuest({ ...newGuest, partySize: newGuest.partySize + 1 })
                }
                className="w-10 h-10 rounded-full border border-neutral-200 flex items-center justify-center hover:bg-neutral-50"
              >
                +
              </button>
            </div>
          </div>
          <div className="flex gap-4 pt-4">
            <Button
              type="button"
              variant="outline"
              className="flex-1"
              onClick={() => setShowAddGuest(false)}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              className="flex-1"
              isLoading={addToQueueMutation.isPending}
            >
              Add to Queue
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
