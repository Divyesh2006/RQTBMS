import { motion } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import {
  Clock,
  CheckCircle2,
  Users,
  Calendar,
  ShoppingBag,
  ChefHat,
  Bell,
  Sparkles,
  ArrowRight,
  MapPin,
  Timer,
} from 'lucide-react';
import { Card, CardContent, Badge } from '@/components/ui';
import { cn } from '@/utils/cn';

interface WorkflowStep {
  id: string;
  label: string;
  icon: React.ReactNode;
  status: 'completed' | 'active' | 'upcoming' | 'cancelled';
  timestamp?: string;
  details?: string;
  subSteps?: {
    label: string;
    status: 'completed' | 'active' | 'upcoming';
    time?: string;
  }[];
}

interface RestaurantWorkflowProps {
  restaurantName: string;
  restaurantImage?: string;
  workflowType: 'queue' | 'booking' | 'order' | 'full';
  queueData?: {
    position: number;
    totalInQueue: number;
    estimatedWaitTime: number;
    joinedAt: string;
    status: string;
  };
  bookingData?: {
    date: string;
    time: string;
    partySize: number;
    tableNumber?: string;
    status: string;
  };
  orderData?: {
    orderId: string;
    status: string;
    items: number;
    total: number;
    placedAt: string;
  };
  className?: string;
}

export function RestaurantWorkflow({
  restaurantName,
  restaurantImage,
  workflowType,
  queueData,
  bookingData,
  orderData,
  className,
}: RestaurantWorkflowProps) {
  const navigate = useNavigate();

  const handleTrackProgress = () => {
    if (workflowType === 'queue') navigate('/queue');
    else if (workflowType === 'booking') navigate('/bookings');
    else if (workflowType === 'order') navigate('/orders');
  };

  const getQueueWorkflow = (): WorkflowStep[] => {
    if (!queueData) return [];

    const isQueueWaiting = ['WAITING', 'NEAR_BY'].includes(queueData.status);
    const isQueueCalled = queueData.status === 'CALLED';
    const isQueueSeated = ['SEATED', 'COMPLETED'].includes(queueData.status);

    const steps: WorkflowStep[] = [
      {
        id: 'joined',
        label: 'Joined Queue',
        icon: <Users className="w-5 h-5" />,
        status: 'completed',
        timestamp: new Date(queueData.joinedAt).toLocaleTimeString(),
        details: `Position #${queueData.position} of ${queueData.totalInQueue}`,
      },
      {
        id: 'waiting',
        label: 'Waiting',
        icon: <Clock className="w-5 h-5" />,
        status: isQueueWaiting ? 'active' : isQueueCalled || isQueueSeated ? 'completed' : 'upcoming',
        details: queueData.status === 'NEAR_BY' ? 'You are near the restaurant' : `~${queueData.estimatedWaitTime} min wait`,
        subSteps: [
          {
            label: 'AI predicting your wait time',
            status: 'completed',
          },
          {
            label: 'Monitoring queue movement',
            status: isQueueWaiting ? 'active' : 'completed',
          },
        ],
      },
      {
        id: 'called',
        label: 'Table Ready',
        icon: <Bell className="w-5 h-5" />,
        status: isQueueCalled ? 'active' : isQueueSeated ? 'completed' : 'upcoming',
        details: isQueueCalled ? 'Please proceed to host' : 'We\'ll notify you',
      },
      {
        id: 'seated',
        label: 'Seated',
        icon: <CheckCircle2 className="w-5 h-5" />,
        status: isQueueSeated ? 'completed' : 'upcoming',
        details: 'Enjoy your meal!',
      },
    ];

    return steps;
  };

  const getBookingWorkflow = (): WorkflowStep[] => {
    if (!bookingData) return [];

    const steps: WorkflowStep[] = [
      {
        id: 'booked',
        label: 'Booking Confirmed',
        icon: <Calendar className="w-5 h-5" />,
        status: 'completed',
        details: `${bookingData.date} at ${bookingData.time}`,
      },
      {
        id: 'reminder',
        label: 'Reminder Sent',
        icon: <Bell className="w-5 h-5" />,
        status: bookingData.status === 'CONFIRMED' ? 'active' : 'upcoming',
        details: 'We\'ll remind you 1 hour before',
      },
      {
        id: 'arrival',
        label: 'Arrive at Restaurant',
        icon: <MapPin className="w-5 h-5" />,
        status: bookingData.status === 'ARRIVED' ? 'completed' : 'upcoming',
        details: `Party of ${bookingData.partySize}`,
      },
      {
        id: 'seated',
        label: 'Table Assigned',
        icon: <CheckCircle2 className="w-5 h-5" />,
        status: bookingData.status === 'SEATED' ? 'completed' : 'upcoming',
        details: bookingData.tableNumber ? `Table ${bookingData.tableNumber}` : 'Table will be assigned',
      },
    ];

    return steps;
  };

  const getOrderWorkflow = (): WorkflowStep[] => {
    if (!orderData) return [];

    const steps: WorkflowStep[] = [
      {
        id: 'placed',
        label: 'Order Placed',
        icon: <ShoppingBag className="w-5 h-5" />,
        status: 'completed',
        timestamp: new Date(orderData.placedAt).toLocaleTimeString(),
        details: `${orderData.items} items • ₹${orderData.total.toFixed(2)}`,
      },
      {
        id: 'confirmed',
        label: 'Order Confirmed',
        icon: <CheckCircle2 className="w-5 h-5" />,
        status: ['CONFIRMED', 'PREPARING', 'READY', 'SERVED', 'COMPLETED'].includes(orderData.status) ? 'completed' : 'upcoming',
        details: 'Restaurant accepted your order',
      },
      {
        id: 'preparing',
        label: 'Preparing',
        icon: <ChefHat className="w-5 h-5" />,
        status: orderData.status === 'PREPARING' ? 'active' : ['READY', 'SERVED', 'COMPLETED'].includes(orderData.status) ? 'completed' : 'upcoming',
        details: orderData.status === 'PREPARING' ? 'Kitchen is working on it' : 'Kitchen will start soon',
        subSteps: orderData.status === 'PREPARING' ? [
          {
            label: 'Starters being prepared',
            status: 'active',
            time: '5 min',
          },
          {
            label: 'Main course next',
            status: 'upcoming',
            time: '15 min',
          },
        ] : undefined,
      },
      {
        id: 'ready',
        label: 'Ready to Serve',
        icon: <Sparkles className="w-5 h-5" />,
        status: orderData.status === 'READY' ? 'active' : ['SERVED', 'COMPLETED'].includes(orderData.status) ? 'completed' : 'upcoming',
        details: orderData.status === 'READY' ? 'Your food is ready!' : 'Almost there',
      },
      {
        id: 'served',
        label: 'Served',
        icon: <CheckCircle2 className="w-5 h-5" />,
        status: ['SERVED', 'COMPLETED'].includes(orderData.status) ? 'completed' : 'upcoming',
        details: 'Bon appétit!',
      },
    ];

    return steps;
  };

  const getFullWorkflow = (): WorkflowStep[] => {
    const allSteps: WorkflowStep[] = [];

    if (queueData) {
      allSteps.push(...getQueueWorkflow());
    }

    if (orderData) {
      allSteps.push(...getOrderWorkflow());
    }

    if (bookingData) {
      allSteps.push(...getBookingWorkflow());
    }

    return allSteps;
  };

  const getWorkflowSteps = (): WorkflowStep[] => {
    switch (workflowType) {
      case 'queue':
        return getQueueWorkflow();
      case 'booking':
        return getBookingWorkflow();
      case 'order':
        return getOrderWorkflow();
      case 'full':
        return getFullWorkflow();
      default:
        return [];
    }
  };

  const steps = getWorkflowSteps();

  const getStepColor = (status: WorkflowStep['status']) => {
    switch (status) {
      case 'completed':
        return 'text-secondary border-secondary bg-secondary/10';
      case 'active':
        return 'text-primary border-primary bg-primary/10 animate-pulse';
      case 'upcoming':
        return 'text-neutral-300 border-neutral-200 bg-neutral-50';
      case 'cancelled':
        return 'text-red-500 border-red-300 bg-red-50';
    }
  };

  const getConnectorColor = (status: WorkflowStep['status']) => {
    switch (status) {
      case 'completed':
        return 'bg-secondary';
      case 'active':
        return 'bg-gradient-to-b from-secondary to-primary';
      case 'upcoming':
        return 'bg-neutral-200';
      case 'cancelled':
        return 'bg-red-300';
    }
  };

  if (steps.length === 0) return null;

  return (
    <Card className={cn('shadow-card border-neutral-100 hover-glow', className)}>
      <CardContent className="p-6">
        {/* Restaurant Header */}
        <div className="flex items-center gap-4 mb-8 pb-6 border-b border-neutral-100">
          {restaurantImage ? (
            <img
              src={restaurantImage}
              alt={restaurantName}
              className="w-16 h-16 rounded-2xl object-cover shadow-md"
            />
          ) : (
            <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-primary to-primary-700 flex items-center justify-center shadow-glow">
              <span className="text-white font-black text-2xl">
                {restaurantName.charAt(0)}
              </span>
            </div>
          )}
          <div className="flex-1">
            <h3 className="text-xl font-black text-neutral-900 tracking-tight">
              {restaurantName}
            </h3>
            <p className="text-sm text-neutral-500 font-medium mt-1">
              Your journey with us
            </p>
          </div>
          <Badge className="bg-gradient-to-r from-primary to-primary-700 text-white border-none font-black text-xs uppercase tracking-wider">
            {workflowType === 'queue' ? 'In Queue' : workflowType === 'booking' ? 'Booked' : 'Ordering'}
          </Badge>
        </div>

        {/* Workflow Timeline */}
        <div className="space-y-6">
          {steps.map((step, index) => (
            <motion.div
              key={step.id}
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: index * 0.1 }}
              className="relative"
            >
              <div className="flex gap-4">
                {/* Icon & Connector */}
                <div className="flex flex-col items-center">
                  <div
                    className={cn(
                      'w-12 h-12 rounded-2xl border-2 flex items-center justify-center transition-all duration-300',
                      getStepColor(step.status)
                    )}
                  >
                    {step.status === 'completed' ? (
                      <CheckCircle2 className="w-6 h-6" />
                    ) : (
                      step.icon
                    )}
                  </div>
                  {index < steps.length - 1 && (
                    <div
                      className={cn(
                        'w-0.5 h-16 mt-2 transition-all duration-500',
                        getConnectorColor(step.status)
                      )}
                    />
                  )}
                </div>

                {/* Content */}
                <div className="flex-1 pb-4">
                  <div className="flex items-start justify-between mb-2">
                    <div>
                      <h4
                        className={cn(
                          'font-bold text-lg tracking-tight',
                          step.status === 'active' ? 'text-primary' : step.status === 'completed' ? 'text-neutral-900' : 'text-neutral-400'
                        )}
                      >
                        {step.label}
                      </h4>
                      {step.timestamp && (
                        <p className="text-xs text-neutral-400 font-medium mt-1">
                          <Timer className="w-3 h-3 inline mr-1" />
                          {step.timestamp}
                        </p>
                      )}
                    </div>
                    {step.status === 'active' && (
                      <Badge className="bg-gradient-to-r from-accent to-amber-600 text-white border-none text-xs font-black uppercase animate-pulse">
                        Active
                      </Badge>
                    )}
                  </div>

                  {step.details && (
                    <p className="text-sm text-neutral-600 font-medium mb-3">
                      {step.details}
                    </p>
                  )}

                  {/* Sub-steps */}
                  {step.subSteps && step.subSteps.length > 0 && (
                    <div className="mt-3 space-y-2 pl-4 border-l-2 border-primary/20">
                      {step.subSteps.map((subStep, subIndex) => (
                        <div
                          key={subIndex}
                          className="flex items-center justify-between text-sm"
                        >
                          <div className="flex items-center gap-2">
                            <div
                              className={cn(
                                'w-2 h-2 rounded-full',
                                subStep.status === 'completed' ? 'bg-secondary' : subStep.status === 'active' ? 'bg-primary animate-pulse' : 'bg-neutral-300'
                              )}
                            />
                            <span
                              className={cn(
                                'font-medium',
                                subStep.status === 'active' ? 'text-primary' : subStep.status === 'completed' ? 'text-neutral-700' : 'text-neutral-400'
                              )}
                            >
                              {subStep.label}
                            </span>
                          </div>
                          {subStep.time && (
                            <span className="text-xs text-neutral-400 font-bold">
                              {subStep.time}
                            </span>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </motion.div>
          ))}
        </div>

        {/* Progress Summary */}
        <div className="mt-8 pt-6 border-t border-neutral-100">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-primary to-primary-700 flex items-center justify-center shadow-glow">
                <Sparkles className="w-5 h-5 text-white" />
              </div>
              <div>
                <p className="text-sm font-bold text-neutral-900">
                  {steps.filter((s) => s.status === 'completed').length} of {steps.length} completed
                </p>
                <p className="text-xs text-neutral-500 font-medium">
                  We're working hard for you!
                </p>
              </div>
            </div>
            <button
              onClick={handleTrackProgress}
              className="flex items-center gap-2 text-primary font-bold text-sm hover:text-primary/70 transition-colors"
            >
              Track Progress
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
