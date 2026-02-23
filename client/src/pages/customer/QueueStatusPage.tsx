import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Clock,
  Users,
  Bell,
  Stars,
  CheckCircle,
  AlertCircle,
  MapPin,
  ArrowRight,
  Gift,
} from 'lucide-react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Button, Card, CardContent, Badge, Skeleton, Modal } from '@/components/ui';
import { customerService } from '@/services/customerService';
import { useSocket } from '@/hooks/useSocket';
import confetti from 'canvas-confetti';

export function QueueStatusPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { socket, on } = useSocket();
  const [showLeaveConfirm, setShowLeaveConfirm] = useState(false);
  const [arrivalTimeLeft, setArrivalTimeLeft] = useState<number | null>(null);
  const [showCelebration, setShowCelebration] = useState(false);
  const [retentionOffer, setRetentionOffer] = useState<any>(null);

  const { data: queueData, isLoading } = useQuery({
    queryKey: ['myQueue'],
    queryFn: () => customerService.getMyQueueStatus(),
    refetchInterval: 10000,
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
    if (socket) {
      const refresh = () => queryClient.invalidateQueries({ queryKey: ['myQueue'] });

      const unsubscribe1 = on('queue:called', () => {
        refresh();
        triggerCelebration();
      });

      const unsubscribe2 = on('queue:seated', refresh);
      const unsubscribe3 = on('queue:updated', refresh);

      const unsubscribe4 = on('retention:offer', (data: any) => {
        setRetentionOffer(data);
      });

      return () => {
        unsubscribe1?.();
        unsubscribe2?.();
        unsubscribe3?.();
        unsubscribe4?.();
      };
    }
  }, [socket, queryClient, on]);

  const triggerCelebration = () => {
    setShowCelebration(true);
    confetti({
      particleCount: 150,
      spread: 70,
      origin: { y: 0.6 },
      colors: ['#FFD700', '#FFA500', '#FF4500']
    });
  };

  useEffect(() => {
    let interval: NodeJS.Timeout;
    if (queueData?.status === 'CALLED' && queueData.arrivalDeadlineAt) {
      const deadline = new Date(queueData.arrivalDeadlineAt).getTime();
      interval = setInterval(() => {
        const now = new Date().getTime();
        const diff = Math.max(0, Math.floor((deadline - now) / 1000));
        setArrivalTimeLeft(diff);
        if (diff === 0) clearInterval(interval);
      }, 1000);
    }
    return () => clearInterval(interval);
  }, [queueData]);

  const formatCountdown = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  const queue = queueData;

  if (isLoading) {
    return (
      <div className="space-y-6 max-w-lg mx-auto p-4">
        <Skeleton className="h-48 rounded-2xl" />
        <Skeleton className="h-32 rounded-xl" />
      </div>
    );
  }

  if (!queue) {
    return (
      <div className="text-center py-20 max-w-lg mx-auto p-4">
        <motion.div
          initial={{ scale: 0.8, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          className="w-24 h-24 bg-neutral-100 rounded-full flex items-center justify-center mx-auto mb-6"
        >
          <Users className="w-12 h-12 text-neutral-400" />
        </motion.div>
        <h2 className="text-2xl font-bold text-neutral-900 mb-2">
          Queue is Empty
        </h2>
        <p className="text-neutral-600 mb-8">
          Join a restaurant queue to see your live status and AI-powered wait estimates here.
        </p>
        <Button size="lg" className="px-8" onClick={() => navigate('/home')}>Find a Table</Button>
      </div>
    );
  }

  const getConfidenceColor = (level: string) => {
    switch (level?.toLowerCase()) {
      case 'high': return 'bg-success/10 text-success border-success/20';
      case 'medium': return 'bg-yellow-100 text-yellow-600 border-yellow-200';
      default: return 'bg-red-100 text-red-600 border-red-200';
    }
  };

  return (
    <div className="pb-24 max-w-lg mx-auto p-4 md:pt-8">
      {/* AI Confidence Badge */}
      <motion.div
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        className="flex justify-center mb-4"
      >
        <Badge variant="default" className={`flex items-center gap-1.5 py-1 px-3 ${getConfidenceColor(queue.aiConfidence || 'medium')}`}>
          <Stars className="w-3.5 h-3.5" />
          AI Confidence: {queue.aiConfidence || 'Medium'}
        </Badge>
      </motion.div>

      {/* Main Status Card */}
      <Card className="overflow-hidden mb-6 border-none shadow-xl rounded-3xl">
        <div className={`p-8 text-center relative overflow-hidden ${queue.status === 'CALLED' ? 'bg-amber-500' : 'bg-neutral-900'
          } text-white`}>
          {/* Background Decorative patterns */}
          <div className="absolute top-0 left-0 w-full h-full opacity-10 pointer-events-none">
            <div className="absolute top-[-20%] left-[-10%] w-64 h-64 border-4 border-white rounded-full"></div>
            <div className="absolute bottom-[-10%] right-[-5%] w-48 h-48 border-4 border-white rounded-full"></div>
          </div>

          <div className="relative z-10">
            <h3 className="text-white/70 font-medium mb-1">{queue.restaurant?.name}</h3>

            <div className="flex justify-center my-6">
              {queue.status === 'CALLED' || queue.status === 'SEATED' ? (
                <motion.div
                  initial={{ scale: 0.5, rotate: -20 }}
                  animate={{ scale: 1, rotate: 0 }}
                  className="w-32 h-32 bg-white/20 backdrop-blur-md rounded-full flex items-center justify-center border-4 border-white/30"
                >
                  {queue.status === 'SEATED' ? <CheckCircle className="w-16 h-16" /> : <Bell className="w-16 h-16" />}
                </motion.div>
              ) : (
                <div className="relative w-40 h-40">
                  <svg className="w-full h-full transform -rotate-90">
                    <circle
                      cx="80"
                      cy="80"
                      r="70"
                      stroke="currentColor"
                      strokeWidth="8"
                      fill="transparent"
                      className="text-white/10"
                    />
                    <motion.circle
                      cx="80"
                      cy="80"
                      r="70"
                      stroke="currentColor"
                      strokeWidth="8"
                      fill="transparent"
                      strokeDasharray="440"
                      initial={{ strokeDashoffset: 440 }}
                      animate={{ strokeDashoffset: 440 * (1 - (queue.position / 10)) }}
                      className="text-white"
                    />
                  </svg>
                  <div className="absolute inset-0 flex flex-col items-center justify-center">
                    <span className="text-5xl font-black">#{(queue.position ?? 0).toString()}</span>
                    <span className="text-xs font-medium uppercase tracking-widest text-white/60">Position</span>
                  </div>
                </div>
              )}
            </div>

            <h2 className="text-2xl font-bold mb-2">
              {queue.status === 'WAITING' ? `~${queue.estimatedWaitTime || 15} mins remaining` :
                queue.status === 'CALLED' ? "Your Table is Ready!" : "Welcome!"}
            </h2>

            <p className="text-white/70 max-w-[250px] mx-auto text-sm">
              {queue.status === 'WAITING' ?
                `AI predicts you will be seated at table ${queue.aiLikelyTable || 'soon'}.` :
                "Proceed to the host stand to be seated."}
            </p>
          </div>
        </div>

        <CardContent className="p-6 bg-white">
          <div className="grid grid-cols-2 gap-4">
            <div className="p-4 bg-neutral-50 rounded-2xl border border-neutral-100">
              <div className="flex items-center gap-2 text-neutral-500 mb-1">
                <Users className="w-4 h-4" />
                <span className="text-xs font-medium uppercase">Party</span>
              </div>
              <p className="text-xl font-bold text-neutral-900">{queue.partySize} Guests</p>
            </div>
            <div className="p-4 bg-neutral-50 rounded-2xl border border-neutral-100">
              <div className="flex items-center gap-2 text-neutral-500 mb-1">
                <Clock className="w-4 h-4" />
                <span className="text-xs font-medium uppercase">Joined</span>
              </div>
              <p className="text-xl font-bold text-neutral-900">
                {new Date(queue.joinedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
              </p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* AI Recommended For You */}
      <AnimatePresence>
        {queue.status === 'WAITING' && recommendations?.data?.length > 0 && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="mb-6"
          >
            <div className="flex items-center gap-2 mb-4 px-2">
              <Stars className="w-5 h-5 text-primary" />
              <h3 className="font-bold text-neutral-900">Recommended For You</h3>
            </div>
            <div className="space-y-3">
              {recommendations.data.map((item: any) => (
                <Card key={item.id} className="overflow-hidden border-primary/10 bg-white hover:border-primary/30 transition-colors">
                  <CardContent className="p-3 flex gap-3">
                    <img src={item.imageUrl} className="w-16 h-16 rounded-lg object-cover" />
                    <div className="flex-1">
                      <h4 className="font-semibold text-sm">{item.name}</h4>
                      <p className="text-[10px] text-primary/60 font-medium mb-2">{item.recommendationReason}</p>
                      <div className="flex justify-between items-center">
                        <span className="font-bold text-sm">₹{item.price}</span>
                        <Button size="sm" className="h-7 px-3 text-[10px]" onClick={() => navigate(`/restaurant/${queue.restaurantId}`)}>
                          Add to Order
                        </Button>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <Button
        variant="ghost"
        className="w-full text-red-500 hover:text-red-600 hover:bg-red-50"
        onClick={() => setShowLeaveConfirm(true)}
      >
        Leave the Queue
      </Button>

      {/* Celebration & Arrival Sheet */}
      <AnimatePresence>
        {showCelebration && (
          <motion.div
            initial={{ y: '100%' }}
            animate={{ y: 0 }}
            exit={{ y: '100%' }}
            className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 p-4"
          >
            <motion.div className="bg-white w-full max-w-lg rounded-t-[2.5rem] p-8 pb-12 shadow-2xl overflow-hidden relative">
              <div className="absolute top-0 left-1/2 -translate-x-1/2 mt-3 w-12 h-1.5 bg-neutral-200 rounded-full"></div>

              <div className="text-center mt-4">
                <div className="inline-flex p-4 bg-amber-100 rounded-full mb-6">
                  <Users className="w-10 h-10 text-amber-600" />
                </div>
                <h2 className="text-3xl font-black text-neutral-900 mb-2">You're Up!</h2>
                <div className="flex items-center justify-center gap-2 mb-6">
                  <Badge className="bg-neutral-900 text-white px-4 py-1.5 text-lg rounded-full">
                    Table {queue.table?.tableNumber || queue.aiLikelyTable || 'Ready'}
                  </Badge>
                </div>

                <div className="bg-neutral-50 rounded-3xl p-6 mb-8">
                  <p className="text-neutral-500 font-medium mb-1">Arrival Deadline</p>
                  <p className="text-4xl font-black text-neutral-900 tabular-nums">
                    {arrivalTimeLeft ? formatCountdown(arrivalTimeLeft) : '0:00'}
                  </p>
                  <div className="w-full h-2 bg-neutral-200 rounded-full mt-4 overflow-hidden">
                    <motion.div
                      initial={{ width: '100%' }}
                      animate={{ width: 0 }}
                      transition={{ duration: arrivalTimeLeft || 300, ease: 'linear' }}
                      className="h-full bg-amber-500"
                    />
                  </div>
                </div>

                <div className="space-y-4">
                  <Button
                    size="lg"
                    className="w-full h-16 text-lg rounded-2xl group"
                    onClick={() => setShowCelebration(false)}
                  >
                    I'm on my way!
                    <ArrowRight className="ml-2 w-5 h-5 group-hover:translate-x-1 transition-transform" />
                  </Button>
                  <p className="text-neutral-400 text-sm flex items-center justify-center gap-1.5">
                    <MapPin className="w-4 h-4" />
                    {queue.restaurant?.address || 'Restaurant Address'}
                  </p>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Leave Queue Confirmation */}
      <Modal
        isOpen={showLeaveConfirm}
        onClose={() => setShowLeaveConfirm(false)}
        title="Thinking of leaving?"
      >
        <div className="p-2">
          <div className="flex items-center gap-3 p-4 bg-red-50 rounded-2xl mb-6">
            <AlertCircle className="w-6 h-6 text-red-500" />
            <p className="text-sm font-medium text-red-700">
              Wait! You're only {queue.position || queue.queuePosition || 'a few'} steps away. If you leave, you'll lose your current spot.
            </p>
          </div>
          <div className="flex gap-4">
            <Button
              variant="outline"
              className="flex-1 rounded-xl"
              onClick={() => setShowLeaveConfirm(false)}
            >
              Wait a bit
            </Button>
            <Button
              variant="danger"
              className="flex-1 rounded-xl"
              isLoading={leaveQueueMutation.isPending}
              onClick={() => leaveQueueMutation.mutate(queue.id)}
            >
              Exit Queue
            </Button>
          </div>
        </div>
      </Modal>

      {/* Retention Offer Modal */}
      <Modal
        isOpen={!!retentionOffer}
        onClose={() => setRetentionOffer(null)}
        title="A Special Treat for You!"
      >
        <div className="text-center p-4">
          <div className="w-16 h-16 bg-primary/10 rounded-full flex items-center justify-center mx-auto mb-6">
            <Gift className="w-8 h-8 text-primary" />
          </div>
          <h3 className="text-xl font-bold mb-2">We appreciate your patience!</h3>
          <p className="text-neutral-600 mb-6">
            {retentionOffer?.message || "Thanks for waiting with us. Here's a little something to make your wait better."}
          </p>
          <div className="bg-primary/5 border border-primary/20 rounded-2xl p-6 mb-8">
            <p className="text-sm text-primary font-bold uppercase tracking-widest mb-1">Your Reward</p>
            <p className="text-2xl font-black text-neutral-900">{retentionOffer?.offer || "Free Appetizer"}</p>
          </div>
          <Button className="w-full h-14 rounded-xl text-lg" onClick={() => setRetentionOffer(null)}>
            Accept Reward
          </Button>
        </div>
      </Modal>
    </div>
  );
}
