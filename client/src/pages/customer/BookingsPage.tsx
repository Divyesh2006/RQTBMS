import { useQuery } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import { Calendar, Clock, Users, MapPin, CheckCircle, XCircle } from 'lucide-react';
import { Card, CardContent, Badge, Skeleton } from '@/components/ui';
import { customerService } from '@/services/customerService';
import { useSocket } from '@/hooks/useSocket';
import type { Booking } from '@/types';
import { useEffect } from 'react';
import { useQueryClient } from '@tanstack/react-query';

export function BookingsPage() {
  const queryClient = useQueryClient();
  const { socket, on } = useSocket();

  const { data: bookings, isLoading } = useQuery({
    queryKey: ['myBookings'],
    queryFn: () => customerService.getBookings(),
  });

  useEffect(() => {
    if (socket) {
      const refresh = () => queryClient.invalidateQueries({ queryKey: ['myBookings'] });
      const unsubscribe1 = on('booking:confirmed', refresh);
      const unsubscribe2 = on('booking:rejected', refresh);
      const unsubscribe3 = on('booking:updated', refresh);

      return () => {
        unsubscribe1?.();
        unsubscribe2?.();
        unsubscribe3?.();
      };
    }
  }, [socket, queryClient, on]);

  const getStatusIcon = (status: Booking['status']) => {
    switch (status) {
      case 'CONFIRMED':
      case 'COMPLETED':
        return <CheckCircle className="w-5 h-5 text-success" />;
      case 'CANCELLED':
      case 'NO_SHOW':
        return <XCircle className="w-5 h-5 text-error" />;
      default:
        return <Clock className="w-5 h-5 text-warning" />;
    }
  };

  const getStatusBadge = (status: Booking['status']) => {
    const variants: Record<Booking['status'], 'success' | 'warning' | 'danger' | 'default'> = {
      PENDING: 'warning',
      CONFIRMED: 'success',
      CANCELLED: 'danger',
      COMPLETED: 'success',
      NO_SHOW: 'danger',
    };
    return <Badge variant={variants[status]}>{status.replace('_', ' ')}</Badge>;
  };

  if (isLoading) {
    return (
      <div className="space-y-4">
        <h1 className="text-2xl font-heading font-bold text-neutral-900 mb-6">
          My Bookings
        </h1>
        {[...Array(3)].map((_, i) => (
          <Skeleton key={i} className="h-40 rounded-xl" />
        ))}
      </div>
    );
  }

  const bookingList = bookings || [];
  const upcomingBookings = bookingList.filter(
    (b: Booking) => new Date(`${b.bookingDate}T${b.bookingTime}`) >= new Date() && b.status !== 'CANCELLED'
  );
  const pastBookings = bookingList.filter(
    (b: Booking) => new Date(`${b.bookingDate}T${b.bookingTime}`) < new Date() || b.status === 'CANCELLED'
  );

  return (
    <div className="pb-6">
      <h1 className="text-2xl font-heading font-bold text-neutral-900 mb-6">
        My Bookings
      </h1>

      {bookingList.length === 0 ? (
        <div className="text-center py-12">
          <div className="w-20 h-20 bg-neutral-100 rounded-full flex items-center justify-center mx-auto mb-4">
            <Calendar className="w-10 h-10 text-neutral-400" />
          </div>
          <h2 className="text-xl font-semibold text-neutral-900 mb-2">
            No bookings yet
          </h2>
          <p className="text-neutral-600">
            Your table reservations will appear here
          </p>
        </div>
      ) : (
        <div className="space-y-8">
          {/* Upcoming Bookings */}
          {upcomingBookings.length > 0 && (
            <div>
              <h2 className="text-lg font-semibold text-neutral-900 mb-4">
                Upcoming
              </h2>
              <div className="space-y-4">
                {upcomingBookings.map((booking: Booking, index: number) => (
                  <motion.div
                    key={booking.id}
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: index * 0.05 }}
                  >
                    <Card className="border-l-4 border-l-primary">
                      <CardContent className="p-4">
                        <div className="flex items-start justify-between mb-4">
                          <div className="flex items-center gap-3">
                            {getStatusIcon(booking.status)}
                            <div>
                              <h3 className="font-medium text-neutral-900">
                                {booking.restaurant?.name || 'Restaurant'}
                              </h3>
                              <div className="flex items-center gap-1 text-sm text-neutral-500">
                                <MapPin className="w-3 h-3" />
                                <span>{booking.restaurant?.address}</span>
                              </div>
                            </div>
                          </div>
                          {getStatusBadge(booking.status)}
                        </div>

                        <div className="bg-neutral-50 rounded-lg p-3 space-y-2">
                          <div className="flex items-center gap-2 text-sm">
                            <Calendar className="w-4 h-4 text-neutral-400" />
                            <span>
                              {new Date(booking.bookingDate).toLocaleDateString(undefined, {
                                weekday: 'long',
                                year: 'numeric',
                                month: 'long',
                                day: 'numeric',
                              })}
                            </span>
                          </div>
                          <div className="flex items-center gap-2 text-sm">
                            <Clock className="w-4 h-4 text-neutral-400" />
                            <span>
                              {booking.bookingTime}
                            </span>
                          </div>
                          <div className="flex items-center gap-2 text-sm">
                            <Users className="w-4 h-4 text-neutral-400" />
                            <span>{booking.partySize} guests</span>
                          </div>
                        </div>

                        {booking.specialRequests && (
                          <div className="mt-3 text-sm text-neutral-600">
                            <span className="font-medium">Note: </span>
                            {booking.specialRequests}
                          </div>
                        )}
                      </CardContent>
                    </Card>
                  </motion.div>
                ))}
              </div>
            </div>
          )}

          {/* Past Bookings */}
          {pastBookings.length > 0 && (
            <div>
              <h2 className="text-lg font-semibold text-neutral-900 mb-4">
                Past
              </h2>
              <div className="space-y-4">
                {pastBookings.map((booking: Booking, index: number) => (
                  <motion.div
                    key={booking.id}
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: index * 0.05 }}
                  >
                    <Card className="opacity-75">
                      <CardContent className="p-4">
                        <div className="flex items-start justify-between mb-3">
                          <div>
                            <h3 className="font-medium text-neutral-900">
                              {booking.restaurant?.name || 'Restaurant'}
                            </h3>
                            <p className="text-sm text-neutral-500">
                              {new Date(booking.bookingDate).toLocaleDateString()} at{' '}
                              {booking.bookingTime}
                            </p>
                          </div>
                          {getStatusBadge(booking.status)}
                        </div>
                        <div className="flex items-center gap-2 text-sm text-neutral-500">
                          <Users className="w-4 h-4" />
                          <span>{booking.partySize} guests</span>
                        </div>
                      </CardContent>
                    </Card>
                  </motion.div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
