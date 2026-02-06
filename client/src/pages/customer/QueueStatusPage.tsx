import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  Clock,
  Users,
  X,
  ShoppingBag,
  Bell,
  ChefHat,
  CheckCircle,
} from 'lucide-react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Button, Card, CardContent, Badge, Skeleton, Modal } from '@/components/ui';
import { customerService } from '@/services/customerService';
import { useSocket } from '@/hooks/useSocket';

export function QueueStatusPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const socket = useSocket();
  const [showLeaveConfirm, setShowLeaveConfirm] = useState(false);
  const [notification, setNotification] = useState<string | null>(null);

  const { data: queueData, isLoading } = useQuery({
    queryKey: ['myQueue'],
    queryFn: () => customerService.getMyQueueStatus(),
    refetchInterval: 10000,
  });

  const leaveQueueMutation = useMutation({
    mutationFn: (queueId: string) => customerService.leaveQueue(queueId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['myQueue'] });
      navigate('/home');
    },
  });

  useEffect(() => {
    if (socket) {
      socket.on('queue:position-update', (data) => {
        queryClient.invalidateQueries({ queryKey: ['myQueue'] });
        if (data.position <= 3) {
          setNotification('You are almost up! Get ready to be seated.');
        }
      });

      socket.on('queue:your-turn', (data) => {
        setNotification("It's your turn! Please proceed to the restaurant.");
      });

      socket.on('queue:removed', () => {
        queryClient.invalidateQueries({ queryKey: ['myQueue'] });
      });

      return () => {
        socket.off('queue:position-update');
        socket.off('queue:your-turn');
        socket.off('queue:removed');
      };
    }
  }, [socket, queryClient]);

  const queue = queueData;

  if (isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-48 rounded-2xl" />
        <Skeleton className="h-32 rounded-xl" />
      </div>
    );
  }

  if (!queue) {
    return (
      <div className="text-center py-12">
        <div className="w-20 h-20 bg-neutral-100 rounded-full flex items-center justify-center mx-auto mb-4">
          <Users className="w-10 h-10 text-neutral-400" />
        </div>
        <h2 className="text-xl font-semibold text-neutral-900 mb-2">
          You're not in any queue
        </h2>
        <p className="text-neutral-600 mb-6">
          Browse restaurants and join a queue to see your status here
        </p>
        <Button onClick={() => navigate('/home')}>Find Restaurants</Button>
      </div>
    );
  }

  const getStatusColor = () => {
    switch (queue.status) {
      case 'WAITING':
        return 'from-primary to-primary-dark';
      case 'CALLED':
        return 'from-warning to-orange-500';
      case 'SEATED':
        return 'from-success to-green-600';
      default:
        return 'from-neutral-400 to-neutral-500';
    }
  };

  const getStatusMessage = () => {
    switch (queue.status) {
      case 'WAITING':
        return queue.position === 1
          ? "You're next in line!"
          : `${queue.position - 1} parties ahead of you`;
      case 'CALLED':
        return "It's your turn! Please proceed to the host.";
      case 'SEATED':
        return 'You have been seated. Enjoy your meal!';
      default:
        return 'Status unknown';
    }
  };

  return (
    <div className="pb-6">
      {/* Notification Banner */}
      {notification && (
        <motion.div
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-success text-white p-4 rounded-xl mb-6 flex items-center gap-3"
        >
          <Bell className="w-5 h-5 flex-shrink-0" />
          <p className="flex-1">{notification}</p>
          <button onClick={() => setNotification(null)}>
            <X className="w-5 h-5" />
          </button>
        </motion.div>
      )}

      {/* Main Status Card */}
      <Card className="overflow-hidden mb-6">
        <div
          className={`bg-gradient-to-br ${getStatusColor()} text-white p-6 md:p-8`}
        >
          <div className="text-center">
            <Badge className="bg-white/20 text-white mb-4">
              {queue.restaurant?.name}
            </Badge>

            {queue.status === 'SEATED' ? (
              <div className="flex flex-col items-center">
                <div className="w-20 h-20 bg-white/20 rounded-full flex items-center justify-center mb-4">
                  <CheckCircle className="w-10 h-10" />
                </div>
                <h2 className="text-2xl font-heading font-bold">
                  You've Been Seated!
                </h2>
              </div>
            ) : queue.status === 'CALLED' ? (
              <div className="flex flex-col items-center">
                <motion.div
                  animate={{ scale: [1, 1.1, 1] }}
                  transition={{ repeat: Infinity, duration: 1.5 }}
                  className="w-20 h-20 bg-white/20 rounded-full flex items-center justify-center mb-4"
                >
                  <Bell className="w-10 h-10" />
                </motion.div>
                <h2 className="text-2xl font-heading font-bold">Your Turn!</h2>
              </div>
            ) : (
              <>
                <div className="text-6xl md:text-8xl font-bold mb-2">
                  #{queue.position}
                </div>
                <p className="text-white/80 text-lg">{getStatusMessage()}</p>
              </>
            )}
          </div>
        </div>

        <CardContent className="p-6">
          <div className="grid grid-cols-3 gap-4 text-center">
            <div>
              <div className="flex items-center justify-center gap-1 text-neutral-400 mb-1">
                <Users className="w-4 h-4" />
              </div>
              <p className="font-semibold text-neutral-900">{queue.partySize}</p>
              <p className="text-xs text-neutral-500">Party Size</p>
            </div>
            <div>
              <div className="flex items-center justify-center gap-1 text-neutral-400 mb-1">
                <Clock className="w-4 h-4" />
              </div>
              <p className="font-semibold text-neutral-900">
                ~{queue.estimatedWait || queue.restaurant?.averageWaitTime || 30} min
              </p>
              <p className="text-xs text-neutral-500">Est. Wait</p>
            </div>
            <div>
              <div className="flex items-center justify-center gap-1 text-neutral-400 mb-1">
                <Clock className="w-4 h-4" />
              </div>
              <p className="font-semibold text-neutral-900">
                {new Date(queue.joinedAt).toLocaleTimeString([], {
                  hour: '2-digit',
                  minute: '2-digit',
                })}
              </p>
              <p className="text-xs text-neutral-500">Joined At</p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Pre-order Card */}
      {queue.status !== 'SEATED' && (
        <Card className="mb-6">
          <CardContent className="p-6">
            <div className="flex items-center gap-4">
              <div className="w-14 h-14 bg-primary-100 rounded-xl flex items-center justify-center flex-shrink-0">
                <ChefHat className="w-7 h-7 text-primary" />
              </div>
              <div className="flex-1">
                <h3 className="font-semibold text-neutral-900 mb-1">
                  Pre-order Your Food
                </h3>
                <p className="text-sm text-neutral-600">
                  Save time! Order now and have your food ready when you're seated.
                </p>
              </div>
            </div>
            <Button
              className="w-full mt-4"
              onClick={() => navigate(`/restaurant/${queue.restaurantId}`)}
              leftIcon={<ShoppingBag className="w-4 h-4" />}
            >
              View Menu & Order
            </Button>
          </CardContent>
        </Card>
      )}

      {/* Actions */}
      {queue.status === 'WAITING' && (
        <Button
          variant="outline"
          className="w-full"
          onClick={() => setShowLeaveConfirm(true)}
        >
          Leave Queue
        </Button>
      )}

      {/* Leave Queue Confirmation */}
      <Modal
        isOpen={showLeaveConfirm}
        onClose={() => setShowLeaveConfirm(false)}
        title="Leave Queue?"
      >
        <div className="space-y-4">
          <p className="text-neutral-600">
            Are you sure you want to leave the queue? You'll lose your position
            and will need to join again.
          </p>
          <div className="flex gap-4">
            <Button
              variant="outline"
              className="flex-1"
              onClick={() => setShowLeaveConfirm(false)}
            >
              Stay in Queue
            </Button>
            <Button
              variant="danger"
              className="flex-1"
              isLoading={leaveQueueMutation.isPending}
              onClick={() => leaveQueueMutation.mutate(queue.id)}
            >
              Leave Queue
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
