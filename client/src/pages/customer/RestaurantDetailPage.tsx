import { useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  MapPin,
  Clock,
  Star,
  Users,
  Phone,
  ArrowLeft,
  Plus,
  Minus,
  ShoppingBag,
  ChefHat,
  Calendar,
  StickyNote,
} from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import {
  Button,
  Card,
  CardContent,
  Badge,
  DietaryTag,
  Modal,
  Skeleton,
  Input,
} from '@/components/ui';
import { toast } from 'react-hot-toast';
import { customerService } from '@/services/customerService';
import { useCartStore } from '@/store/cartStore';
import type { MenuItem, MenuCategory, Table } from '@/types';

type Tab = 'menu' | 'tables' | 'info';

export function RestaurantDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState<Tab>('menu');
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [showJoinQueue, setShowJoinQueue] = useState(false);
  const [showBooking, setShowBooking] = useState(false);
  const [partySize, setPartySize] = useState(2);
  const [bookingDate, setBookingDate] = useState<string>(new Date().toISOString().split('T')[0]);
  const [bookingTime, setBookingTime] = useState<string>('19:00');
  const [specialRequests, setSpecialRequests] = useState('');
  const [isBookingSubmitting, setIsBookingSubmitting] = useState(false);

  const cart = useCartStore();

  const { data: restaurant, isLoading, error } = useQuery({
    queryKey: ['restaurant', id],
    queryFn: () => customerService.getRestaurantDetails(id!),
    enabled: !!id,
  });

  const { data: tables } = useQuery({
    queryKey: ['tables', id],
    queryFn: () => customerService.getLiveTableStatus(id!),
    enabled: !!id && activeTab === 'tables',
    refetchInterval: 5000,
  });

  const menuCategories: MenuCategory[] = (restaurant as any)?.menuCategories || [];
  const allMenuItems: MenuItem[] = menuCategories.flatMap((c) => (c as any).items || []);

  const filteredItems = selectedCategory
    ? allMenuItems.filter((item) => item.categoryId === selectedCategory)
    : allMenuItems;

  const getItemQuantity = (itemId: string) => {
    const item = cart.items.find((i) => i.menuItem.id === itemId);
    return item?.quantity || 0;
  };

  const handleAddToCart = (item: MenuItem) => {
    if (cart.restaurantId && cart.restaurantId !== id) {
      if (
        window.confirm(
          'Adding items from a different restaurant will clear your cart. Continue?'
        )
      ) {
        cart.clearCart();
        cart.addItem(item, 1);
      }
    } else {
      cart.addItem(item, 1);
    }
  };

  const handleJoinQueue = async () => {
    try {
      await customerService.joinQueue({
        restaurantId: id!,
        partySize: partySize,
      });
      setShowJoinQueue(false);
      navigate('/queue');
    } catch (error: any) {
      console.error('Failed to join queue:', error);
      const errorMessage = error?.response?.data?.message || error.message || 'Failed to join queue';

      // If already in queue, navigate to queue page
      if (error?.response?.status === 400 && errorMessage.includes('already in the queue')) {
        toast.error('You are already in the queue for this restaurant. Redirecting to queue page...');
        navigate('/queue');
      } else {
        toast.error(errorMessage);
      }
    }
  };

  const handleBooking = async () => {
    try {
      setIsBookingSubmitting(true);
      await customerService.createBooking({
        restaurantId: id!,
        bookingDate,
        bookingTime,
        partySize,
        specialRequests,
      });
      toast.success('Table booked successfully!');
      setShowBooking(false);
      navigate('/bookings');
    } catch (error: any) {
      console.error('Failed to create booking:', error);
      toast.error(error?.response?.data?.message || 'Failed to book table');
    } finally {
      setIsBookingSubmitting(false);
    }
  };

  const nextSevenDays = Array.from({ length: 7 }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() + i);
    return d;
  });

  if (isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-48 rounded-2xl" />
        <Skeleton className="h-12 w-48" />
        <div className="grid md:grid-cols-2 gap-4">
          {[...Array(4)].map((_, i) => (
            <Skeleton key={i} className="h-64 rounded-xl" />
          ))}
        </div>
      </div>
    );
  }

  if (!restaurant || error) {
    return (
      <div className="min-h-[60vh] flex flex-col items-center justify-center text-center">
        <ChefHat className="w-20 h-20 text-neutral-300 mb-4" />
        <h2 className="text-2xl font-bold text-neutral-900 mb-2">
          Restaurant not found
        </h2>
        <p className="text-neutral-600 mb-6">
          This restaurant may not be available or is waiting for approval.
        </p>
        <Button onClick={() => navigate('/')}>
          Back to Home
        </Button>
      </div>
    );
  }

  return (
    <div className="pb-24">
      {/* Header */}
      <div className="-mx-4 -mt-4 md:-mx-6 md:-mt-6 mb-6">
        <div className="h-48 bg-gradient-to-br from-primary-100 to-secondary-100 relative">
          {restaurant?.imageUrl ? (
            <img
              src={restaurant.imageUrl}
              alt={restaurant.name}
              className="w-full h-full object-cover"
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center">
              <span className="text-8xl font-bold text-primary/20">
                {restaurant?.name.charAt(0)}
              </span>
            </div>
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-black/50 to-transparent" />
          <button
            onClick={() => navigate(-1)}
            className="absolute top-4 left-4 w-10 h-10 bg-white rounded-full flex items-center justify-center shadow-md hover:shadow-lg transition-shadow"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
        </div>

        <div className="px-4 md:px-6 -mt-8 relative">
          <Card className="p-4 md:p-6">
            <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-4">
              <div>
                <Badge className="mb-2">{restaurant?.cuisineType}</Badge>
                <h1 className="text-2xl md:text-3xl font-heading font-bold text-neutral-900 mb-2">
                  {restaurant?.name}
                </h1>
                <div className="flex flex-wrap items-center gap-4 text-sm text-neutral-600">
                  <div className="flex items-center gap-1">
                    <Star className="w-4 h-4 text-warning fill-warning" />
                    <span className="font-medium">
                      {restaurant?.rating?.toFixed(1) || 'New'}
                    </span>
                  </div>
                  <div className="flex items-center gap-1">
                    <Clock className="w-4 h-4" />
                    <span>{restaurant?.averageWaitTime} min wait</span>
                  </div>
                  <div className="flex items-center gap-1">
                    <Users className="w-4 h-4" />
                    <span>{(restaurant as any)?.queueCount || 0} in queue</span>
                  </div>
                </div>
              </div>
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  onClick={() => setShowBooking(true)}
                  leftIcon={<Calendar className="w-4 h-4" />}
                >
                  Book Table
                </Button>
                <Button
                  onClick={() => setShowJoinQueue(true)}
                  leftIcon={<Users className="w-4 h-4" />}
                >
                  Join Queue
                </Button>
              </div>
            </div>
          </Card>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-neutral-200 mb-6 -mx-4 px-4 md:-mx-6 md:px-6">
        {(['menu', 'tables', 'info'] as Tab[]).map((tab) => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            className={`px-4 py-3 font-medium capitalize relative transition-colors ${activeTab === tab
              ? 'text-primary'
              : 'text-neutral-500 hover:text-neutral-700'
              }`}
          >
            {tab}
            {activeTab === tab && (
              <motion.div
                layoutId="activeTab"
                className="absolute bottom-0 left-0 right-0 h-0.5 bg-primary"
              />
            )}
          </button>
        ))}
      </div>

      {/* Tab Content */}
      <AnimatePresence mode="wait">
        {/* Menu Tab */}
        {activeTab === 'menu' && (
          <motion.div
            key="menu"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
          >
            {/* Category Filter */}
            <div className="flex gap-2 overflow-x-auto pb-4 -mx-4 px-4 md:-mx-6 md:px-6 scrollbar-hide">
              <button
                onClick={() => setSelectedCategory(null)}
                className={`px-4 py-2 rounded-full text-sm font-medium whitespace-nowrap transition-colors ${!selectedCategory
                  ? 'bg-primary text-white'
                  : 'bg-neutral-100 text-neutral-600 hover:bg-neutral-200'
                  }`}
              >
                All Items
              </button>
              {menuCategories.map((category) => (
                <button
                  key={category.id}
                  onClick={() => setSelectedCategory(category.id)}
                  className={`px-4 py-2 rounded-full text-sm font-medium whitespace-nowrap transition-colors ${selectedCategory === category.id
                    ? 'bg-primary text-white'
                    : 'bg-neutral-100 text-neutral-600 hover:bg-neutral-200'
                    }`}
                >
                  {category.name}
                </button>
              ))}
            </div>

            {/* Menu Items */}
            <div className="grid md:grid-cols-2 gap-4">
              {filteredItems.map((item) => (
                <Card key={item.id} className="overflow-hidden">
                  <CardContent className="p-4 flex gap-4">
                    {item.imageUrl ? (
                      <img
                        src={item.imageUrl}
                        alt={item.name}
                        className="w-24 h-24 rounded-lg object-cover flex-shrink-0"
                      />
                    ) : (
                      <div className="w-24 h-24 rounded-lg bg-neutral-100 flex items-center justify-center flex-shrink-0">
                        <ChefHat className="w-8 h-8 text-neutral-300" />
                      </div>
                    )}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between gap-2 mb-1">
                        <h3 className="font-medium text-neutral-900 truncate">
                          {item.name}
                        </h3>
                        {(item as any).dietaryInfo && (item as any).dietaryInfo.length > 0 && (
                          <div className="flex gap-1 flex-shrink-0">
                            {(item as any).dietaryInfo.map((diet: string) => (
                              <DietaryTag key={diet} tag={diet} />
                            ))}
                          </div>
                        )}
                      </div>
                      <p className="text-sm text-neutral-500 line-clamp-2 mb-2">
                        {item.description}
                      </p>
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-primary">
                          ₹{item.price.toFixed(2)}
                        </span>
                        {item.isAvailable ? (
                          <div className="flex items-center gap-2">
                            {getItemQuantity(item.id) > 0 ? (
                              <div className="flex items-center gap-2 bg-primary-50 rounded-full p-1">
                                <button
                                  onClick={() => cart.removeItem(item.id)}
                                  className="w-7 h-7 rounded-full bg-white text-primary flex items-center justify-center shadow-sm hover:shadow transition-shadow"
                                >
                                  <Minus className="w-4 h-4" />
                                </button>
                                <span className="font-medium text-primary w-6 text-center">
                                  {getItemQuantity(item.id)}
                                </span>
                                <button
                                  onClick={() => handleAddToCart(item)}
                                  className="w-7 h-7 rounded-full bg-primary text-white flex items-center justify-center shadow-sm hover:shadow transition-shadow"
                                >
                                  <Plus className="w-4 h-4" />
                                </button>
                              </div>
                            ) : (
                              <Button
                                size="sm"
                                onClick={() => handleAddToCart(item)}
                                leftIcon={<Plus className="w-4 h-4" />}
                              >
                                Add
                              </Button>
                            )}
                          </div>
                        ) : (
                          <Badge variant="secondary">Unavailable</Badge>
                        )}
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>

            {filteredItems.length === 0 && (
              <div className="text-center py-12">
                <ChefHat className="w-16 h-16 text-neutral-300 mx-auto mb-4" />
                <p className="text-neutral-600">No menu items available</p>
              </div>
            )}
          </motion.div>
        )}

        {/* Tables Tab */}
        {activeTab === 'tables' && (
          <motion.div
            key="tables"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
          >
            <div className="mb-4">
              <h3 className="font-medium text-neutral-900 mb-2">
                Table Availability
              </h3>
              <p className="text-sm text-neutral-500">
                Live view of table status. Updates every 5 seconds.
              </p>
            </div>

            <div className="grid grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-4">
              {Array.isArray(tables) && tables.map((table: Table) => (
                <div
                  key={table.id}
                  className={`aspect-square rounded-xl border-2 flex flex-col items-center justify-center p-2 transition-colors ${table.status === 'AVAILABLE'
                    ? 'border-success bg-success/5'
                    : table.status === 'OCCUPIED'
                      ? 'border-error bg-error/5'
                      : 'border-warning bg-warning/5'
                    }`}
                >
                  <span className="text-2xl font-bold text-neutral-900">
                    {table.tableNumber}
                  </span>
                  <span className="text-xs text-neutral-500">
                    {table.capacity} seats
                  </span>
                  <Badge
                    variant={
                      table.status === 'AVAILABLE'
                        ? 'success'
                        : table.status === 'OCCUPIED'
                          ? 'danger'
                          : 'warning'
                    }
                    className="mt-2 text-xs"
                  >
                    {table.status}
                  </Badge>
                </div>
              ))}
            </div>

            {(!tables || !Array.isArray(tables) || tables.length === 0) && (
              <div className="text-center py-12">
                <p className="text-neutral-600">No table information available</p>
              </div>
            )}
          </motion.div>
        )}

        {/* Info Tab */}
        {activeTab === 'info' && (
          <motion.div
            key="info"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="space-y-4"
          >
            <Card>
              <CardContent className="p-4">
                <h3 className="font-medium text-neutral-900 mb-4">About</h3>
                <p className="text-neutral-600">
                  {restaurant?.description || 'No description available.'}
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-4 space-y-4">
                <h3 className="font-medium text-neutral-900">Contact & Hours</h3>
                <div className="flex items-center gap-3 text-neutral-600">
                  <MapPin className="w-5 h-5 text-neutral-400" />
                  <span>{restaurant?.address}</span>
                </div>
                <div className="flex items-center gap-3 text-neutral-600">
                  <Phone className="w-5 h-5 text-neutral-400" />
                  <span>{restaurant?.phone || 'Not available'}</span>
                </div>
                <div className="flex items-center gap-3 text-neutral-600">
                  <Clock className="w-5 h-5 text-neutral-400" />
                  <span>
                    {restaurant?.openTime} - {restaurant?.closeTime}
                  </span>
                </div>
              </CardContent>
            </Card>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Floating Cart Button */}
      <AnimatePresence>
        {cart.items.length > 0 && cart.restaurantId === id && (
          <motion.div
            initial={{ y: 100, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 100, opacity: 0 }}
            className="fixed bottom-24 md:bottom-8 left-4 right-4 md:left-auto md:right-8 md:w-96 z-50 px-2"
          >
            <Button
              className="w-full h-16 rounded-2xl bg-primary/90 backdrop-blur-xl border border-white/20 shadow-[0_20px_50px_rgba(var(--primary-rgb),0.3)] hover:shadow-[0_25px_60px_rgba(var(--primary-rgb),0.4)] hover:scale-[1.02] transition-all group"
              size="lg"
              onClick={() => navigate('/cart')}
            >
              <div className="flex items-center justify-between w-full px-2">
                <div className="flex items-center gap-3">
                  <div className="relative">
                    <div className="w-10 h-10 bg-white/20 rounded-xl flex items-center justify-center group-hover:rotate-12 transition-transform">
                      <ShoppingBag className="w-5 h-5 text-white" />
                    </div>
                    <motion.span
                      key={cart.getTotalItems()}
                      initial={{ scale: 1.5, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      className="absolute -top-2 -right-2 bg-white text-primary text-[10px] font-black w-5 h-5 rounded-full flex items-center justify-center shadow-lg"
                    >
                      {cart.getTotalItems()}
                    </motion.span>
                  </div>
                  <div className="text-left">
                    <p className="text-white text-sm font-black leading-none">View Cart</p>
                    <p className="text-white/60 text-[10px] font-medium mt-1 uppercase tracking-widest">Saves ~8m with AI Pre-order</p>
                  </div>
                </div>
                <div className="text-right">
                  <p className="text-white/60 text-[10px] font-bold uppercase tracking-widest leading-none mb-1">Total</p>
                  <p className="text-white text-lg font-black leading-none italic">₹{cart.getTotalAmount().toFixed(2)}</p>
                </div>
              </div>
            </Button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Join Queue Modal */}
      <Modal
        isOpen={showJoinQueue}
        onClose={() => setShowJoinQueue(false)}
        title="Join the Queue"
      >
        <div className="space-y-6">
          <div>
            <label className="block text-sm font-medium text-neutral-700 mb-2">
              Party Size
            </label>
            <div className="flex items-center justify-center gap-4">
              <button
                onClick={() => setPartySize(Math.max(1, partySize - 1))}
                className="w-12 h-12 rounded-full border border-neutral-200 flex items-center justify-center hover:bg-neutral-50 transition-colors"
              >
                <Minus className="w-5 h-5" />
              </button>
              <span className="text-3xl font-bold text-neutral-900 w-12 text-center">
                {partySize}
              </span>
              <button
                onClick={() => setPartySize(partySize + 1)}
                className="w-12 h-12 rounded-full border border-neutral-200 flex items-center justify-center hover:bg-neutral-50 transition-colors"
              >
                <Plus className="w-5 h-5" />
              </button>
            </div>
          </div>

          <div className="bg-neutral-50 rounded-xl p-4">
            <div className="flex justify-between text-sm mb-2">
              <span className="text-neutral-600">Current wait time</span>
              <span className="font-medium">{restaurant?.averageWaitTime} min</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-neutral-600">Position in queue</span>
              <span className="font-medium">
                #{((restaurant as any)?.queueCount || 0) + 1}
              </span>
            </div>
          </div>

          <Button className="w-full" size="lg" onClick={handleJoinQueue}>
            Join Queue
          </Button>
        </div>
      </Modal>

      {/* Book Table Modal */}
      <Modal
        isOpen={showBooking}
        onClose={() => setShowBooking(false)}
        title="Reserve a Table"
        className="max-w-md w-[95vw] rounded-[2rem]"
      >
        <div className="space-y-8">
          <div className="text-center">
            <p className="text-[10px] font-black text-primary uppercase tracking-[0.2em] mb-2">Exclusive Dining</p>
            <h4 className="text-2xl font-black text-neutral-900 tracking-tight">Select Your Sequence</h4>
          </div>

          <div className="space-y-6">
            {/* Party Size */}
            <div className="space-y-3">
              <label className="text-[10px] font-black text-neutral-400 uppercase tracking-widest flex items-center gap-2">
                <Users className="w-3 h-3" /> Party Size
              </label>
              <div className="flex items-center justify-between bg-neutral-50 p-4 rounded-2xl border border-neutral-100">
                <button
                  onClick={() => setPartySize(Math.max(1, partySize - 1))}
                  className="w-10 h-10 rounded-xl bg-white border border-neutral-200 flex items-center justify-center hover:bg-neutral-50 transition-all shadow-sm active:scale-95"
                >
                  <Minus className="w-4 h-4" />
                </button>
                <div className="text-center">
                  <span className="text-2xl font-black text-neutral-900">{partySize}</span>
                  <p className="text-[8px] font-bold text-neutral-400 uppercase">Guests</p>
                </div>
                <button
                  onClick={() => setPartySize(partySize + 1)}
                  className="w-10 h-10 rounded-xl bg-white border border-neutral-200 flex items-center justify-center hover:bg-neutral-50 transition-all shadow-sm active:scale-95"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Date Selection */}
            <div className="space-y-3">
              <label className="text-[10px] font-black text-neutral-400 uppercase tracking-widest flex items-center gap-2">
                <Calendar className="w-3 h-3" /> Select Date
              </label>
              <div className="flex gap-2 overflow-x-auto pb-2 custom-scrollbar no-scrollbar">
                {nextSevenDays.map((date) => {
                  const dateStr = date.toISOString().split('T')[0];
                  const isSelected = bookingDate === dateStr;
                  return (
                    <button
                      key={dateStr}
                      onClick={() => setBookingDate(dateStr)}
                      className={`${isSelected
                        ? "bg-primary text-white border-primary shadow-lg shadow-primary/20 scale-105"
                        : "bg-neutral-50 text-neutral-500 border-neutral-100 hover:border-neutral-200"} flex flex-col items-center justify-center min-w-[4.5rem] p-3 rounded-2xl border transition-all shrink-0`}
                    >
                      <span className="text-[8px] font-black uppercase tracking-widest opacity-60">
                        {date.toLocaleDateString('en-US', { weekday: 'short' })}
                      </span>
                      <span className="text-lg font-black leading-tight mt-0.5">
                        {date.getDate()}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Time Selection */}
            <div className="space-y-3">
              <label className="text-[10px] font-black text-neutral-400 uppercase tracking-widest flex items-center gap-2">
                <Clock className="w-3 h-3" /> Preferred Time
              </label>
              <div className="grid grid-cols-2 gap-3">
                <Input
                  type="time"
                  value={bookingTime}
                  onChange={(e) => setBookingTime(e.target.value)}
                  className="rounded-2xl h-14 font-black"
                />
                <div className="bg-amber-50 rounded-2xl p-2 border border-amber-100 flex items-center gap-2">
                  <div className="w-8 h-8 rounded-lg bg-amber-500/10 flex items-center justify-center">
                    <Star className="w-4 h-4 text-amber-500" />
                  </div>
                  <div className="leading-tight">
                    <p className="text-[8px] font-black text-amber-600 uppercase">Working Hours</p>
                    <p className="text-[10px] font-bold text-amber-900">{restaurant?.openTime} - {restaurant?.closeTime}</p>
                  </div>
                </div>
              </div>
            </div>

            {/* Special Requests */}
            <div className="space-y-3">
              <label className="text-[10px] font-black text-neutral-400 uppercase tracking-widest flex items-center gap-2">
                <StickyNote className="w-3 h-3" /> Special Requests
              </label>
              <textarea
                value={specialRequests}
                onChange={(e) => setSpecialRequests(e.target.value)}
                placeholder="Birthdays, dietary needs, table preference..."
                className="w-full h-24 p-4 rounded-2xl bg-neutral-50 border border-neutral-100 focus:outline-none focus:ring-2 focus:ring-primary/20 transition-all text-xs font-medium resize-none"
              />
            </div>
          </div>

          <Button
            className="w-full h-16 rounded-2xl bg-primary hover:bg-primary/90 text-white shadow-2xl shadow-primary/30 font-black uppercase tracking-widest text-xs"
            size="lg"
            onClick={handleBooking}
            isLoading={isBookingSubmitting}
          >
            Confirm Reservation
          </Button>
          <p className="text-[8px] text-center text-neutral-400 font-bold uppercase tracking-widest">
            By booking, you agree to the restaurant's policy
          </p>
        </div>
      </Modal>
    </div >
  );
}
