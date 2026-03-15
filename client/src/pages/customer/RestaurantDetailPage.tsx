import { useMemo, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  MapPin,
  Clock3,
  Star,
  Users,
  Phone,
  ArrowLeft,
  Plus,
  Minus,
  ChefHat,
  Calendar,
  StickyNote,
  Heart,
  Share2,
  Sparkles,
  CircleDot,
} from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import {
  Button,
  Card,
  CardContent,
  Badge,
  Modal,
  Skeleton,
  Input,
  TableStatusBadge,
} from '@/components/ui';
import { toast } from 'react-hot-toast';
import { customerService } from '@/services/customerService';
import { useCartStore } from '@/store/cartStore';
import type { MenuItem, MenuCategory, PortionSize, Table } from '@/types';
import {
  formatPortionLabel,
  getAvailablePortions,
  getDefaultPortion,
  getPortionPrice,
} from '@/utils/portionPricing';

type Tab = 'menu' | 'tables' | 'info';

const TAB_LABELS: Record<Tab, string> = {
  menu: 'Menu',
  tables: 'Live Tables',
  info: 'About',
};

const formatReviewCount = (count?: number) => {
  if (!count || count < 1) return 'New listing';
  if (count >= 1000) return `${(count / 1000).toFixed(1)}K reviews`;
  return `${count} reviews`;
};

const formatDistance = (distance?: number) => {
  if (typeof distance === 'number') return `${distance.toFixed(1)} km`;
  return '1.3 km';
};

const priceBand = (priceRange?: number) => '₹'.repeat(Math.max(1, Math.min(4, priceRange || 3)));

const buildMenuNote = (item: MenuItem) => {
  if (item.description && item.description.length > 90) {
    return `${item.description.slice(0, 87)}...`;
  }
  if (item.description) return item.description;
  if (item.preparationTime) return `Prepared fresh in about ${item.preparationTime} mins.`;
  return 'Chef-crafted dish prepared fresh to order.';
};

const toSectionTitle = (name: string) => {
  const normalized = name.toLowerCase();
  if (normalized.includes('signature')) return 'SIGNATURE ENTREES';
  if (normalized.includes('starter') || normalized.includes('appetizer')) return 'APPETIZERS & STARTERS';
  if (normalized.includes('dessert')) return 'DESSERTS';
  if (normalized.includes('beverage') || normalized.includes('drink')) return 'BEVERAGES';
  return name.toUpperCase();
};

export function RestaurantDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const [activeTab, setActiveTab] = useState<Tab>('menu');
  const [showJoinQueue, setShowJoinQueue] = useState(false);
  const [showBooking, setShowBooking] = useState(false);
  const [isSaved, setIsSaved] = useState(false);
  const [selectedPortions, setSelectedPortions] = useState<
    Record<string, PortionSize | undefined>
  >({});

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

  const allMenuItems: MenuItem[] = useMemo(
    () => menuCategories.flatMap((category) => category.items || []),
    [menuCategories]
  );

  const aiPicks = useMemo(() => {
    const popular = allMenuItems.filter((item) => item.isPopular);
    const source = popular.length > 0 ? popular : allMenuItems;
    return source.slice(0, 6);
  }, [allMenuItems]);

  const displayCategories = useMemo(() => {
    if (menuCategories.length > 0) {
      return menuCategories.filter((category) => (category.items || []).length > 0);
    }

    if (allMenuItems.length === 0) return [];

    return [
      {
        id: 'signature-menu',
        restaurantId: id || '',
        name: 'Signature Menu',
        description: 'Chef curated menu',
        displayOrder: 0,
        isActive: true,
        items: allMenuItems,
      },
    ];
  }, [menuCategories, allMenuItems, id]);

  const tableList = Array.isArray(tables) ? tables : [];

  const resolvePortionForItem = (item: MenuItem): PortionSize | undefined => {
    const availablePortions = getAvailablePortions(item);
    if (availablePortions.length === 0) return undefined;

    const selected = selectedPortions[item.id];
    if (selected && availablePortions.includes(selected)) {
      return selected;
    }

    return getDefaultPortion(item);
  };

  const getItemQuantity = (itemId: string, portionSize?: PortionSize) => {
    return cart.getItemQuantity(itemId, portionSize);
  };

  const handlePortionSelect = (itemId: string, portionSize: PortionSize) => {
    setSelectedPortions((prev) => ({
      ...prev,
      [itemId]: portionSize,
    }));
  };

  const handleAddToCart = (item: MenuItem, portionSize?: PortionSize) => {
    const selectedPortion = portionSize ?? resolvePortionForItem(item);

    if (cart.restaurantId && cart.restaurantId !== id) {
      if (window.confirm('Adding from a new restaurant will clear your current cart. Continue?')) {
        cart.clearCart();
        cart.addItem(item, 1, undefined, selectedPortion);
      }
      return;
    }

    cart.addItem(item, 1, undefined, selectedPortion);
  };

  const handleShareRestaurant = async () => {
    if (!restaurant) return;

    try {
      if (navigator.share) {
        await navigator.share({
          title: restaurant.name,
          text: `Check out ${restaurant.name} on QueueDine`,
          url: window.location.href,
        });
      } else {
        await navigator.clipboard.writeText(window.location.href);
        toast.success('Restaurant link copied');
      }
    } catch {
      // Share cancelled by user
    }
  };

  const handleJoinQueue = async () => {
    try {
      await customerService.joinQueue({
        restaurantId: id!,
        partySize,
      });
      setShowJoinQueue(false);
      navigate('/queue');
    } catch (joinError: any) {
      const errorMessage =
        joinError?.response?.data?.message || joinError?.message || 'Failed to join queue';

      if (joinError?.response?.status === 400 && errorMessage.includes('already in the queue')) {
        toast.error('You are already in the queue. Redirecting...');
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
      toast.success('Table booked successfully');
      setShowBooking(false);
      navigate('/bookings');
    } catch (bookingError: any) {
      toast.error(bookingError?.response?.data?.message || 'Failed to create booking');
    } finally {
      setIsBookingSubmitting(false);
    }
  };

  const nextSevenDays = Array.from({ length: 7 }, (_, index) => {
    const day = new Date();
    day.setDate(day.getDate() + index);
    return day;
  });

  if (isLoading) {
    return (
      <div className="-mx-4 md:mx-0 space-y-4 pb-28">
        <Skeleton className="h-64 md:h-[320px] rounded-none md:rounded-3xl" />
        <div className="px-4 md:px-0">
          <Skeleton className="h-20 rounded-xl" />
          <Skeleton className="h-14 rounded-xl mt-3" />
          <Skeleton className="h-52 rounded-xl mt-4" />
          <Skeleton className="h-64 rounded-xl mt-4" />
        </div>
      </div>
    );
  }

  if (!restaurant || error) {
    return (
      <div className="min-h-[60vh] flex flex-col items-center justify-center text-center px-4">
        <ChefHat className="w-16 h-16 text-neutral-300 mb-3" />
        <h2 className="text-2xl font-heading font-bold text-neutral-900 mb-2">Restaurant not found</h2>
        <p className="text-neutral-600 mb-6">This restaurant may not be available right now.</p>
        <Button onClick={() => navigate('/home')}>Back to Discover</Button>
      </div>
    );
  }

  const heroImage = restaurant.imageUrl || restaurant.coverImage;
  const queueCount = (restaurant as any)?.queueCount || restaurant.queueCount || 0;
  const waitTime = restaurant.averageWaitTime || restaurant.estimatedWaitTime || 15;

  return (
    <div className="-mx-4 md:mx-auto md:max-w-[860px] pb-40 md:pb-28 bg-[#f5f5f8] md:rounded-3xl md:border md:border-neutral-200 md:overflow-hidden md:shadow-card">
      <div className="relative h-64 md:h-[320px] bg-gradient-to-br from-primary-100 to-accent-100">
        {heroImage ? (
          <img src={heroImage} alt={restaurant.name} className="w-full h-full object-cover" />
        ) : (
          <div className="w-full h-full flex items-center justify-center">
            <span className="text-8xl font-black text-primary/20">{restaurant.name.charAt(0)}</span>
          </div>
        )}

        <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/20 to-black/10" />

        <div className="absolute top-4 left-4 right-4 flex items-center justify-between z-10">
          <button
            onClick={() => navigate(-1)}
            className="w-10 h-10 rounded-full bg-black/35 backdrop-blur-md text-white flex items-center justify-center hover:bg-black/50 transition-colors"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>

          <div className="flex items-center gap-2">
            <button
              onClick={handleShareRestaurant}
              className="w-10 h-10 rounded-full bg-black/35 backdrop-blur-md text-white flex items-center justify-center hover:bg-black/50 transition-colors"
            >
              <Share2 className="w-4.5 h-4.5" />
            </button>
            <button
              onClick={() => setIsSaved((prev) => !prev)}
              className="w-10 h-10 rounded-full bg-black/35 backdrop-blur-md text-white flex items-center justify-center hover:bg-black/50 transition-colors"
            >
              <Heart className={`w-4.5 h-4.5 ${isSaved ? 'fill-red-500 text-red-500' : ''}`} />
            </button>
          </div>
        </div>

        <div className="absolute bottom-4 left-4 right-4 z-10">
          <div className="flex items-center gap-2 mb-2">
            {(restaurant.isOpen ?? true) && (
              <Badge className="bg-white/20 text-white border-white/30 px-2.5 py-1 backdrop-blur-sm">
                <CircleDot className="w-3 h-3 mr-1" />
                Live Now
              </Badge>
            )}
            <Badge className="bg-accent text-white border-none px-2.5 py-1">
              <Sparkles className="w-3 h-3 mr-1" />
              AI Suggested
            </Badge>
          </div>

          <h1 className="text-[42px] md:text-5xl font-heading font-extrabold text-white leading-[0.95] tracking-tight">
            {restaurant.name}
          </h1>
          <p className="mt-1.5 text-white/90 text-sm md:text-base font-medium">
            {restaurant.cuisineType || 'Signature Cuisine'} • {priceBand(restaurant.priceRange)} • {formatDistance(restaurant.distance)} away
          </p>
        </div>
      </div>

      <div className="grid grid-cols-3 bg-white border-y border-neutral-200">
        <div className="py-3 px-2 text-center border-r border-neutral-200">
          <div className="flex justify-center items-center gap-1 text-neutral-900 font-extrabold text-xl leading-none">
            <Star className="w-4.5 h-4.5 text-primary fill-primary" />
            {(restaurant.rating || 4.6).toFixed(1)}
          </div>
          <p className="mt-1 text-[10px] md:text-xs font-bold uppercase tracking-wide text-neutral-500">
            {formatReviewCount(restaurant.totalReviews)}
          </p>
        </div>

        <div className="py-3 px-2 text-center border-r border-neutral-200">
          <div className="flex justify-center items-center gap-1 text-neutral-900 font-extrabold text-xl leading-none">
            <Clock3 className="w-4.5 h-4.5 text-primary" />
            {waitTime}-{waitTime + 5}m
          </div>
          <p className="mt-1 text-[10px] md:text-xs font-bold uppercase tracking-wide text-neutral-500">Avg Wait</p>
        </div>

        <div className="py-3 px-2 text-center">
          <div className="flex justify-center items-center gap-1 text-neutral-900 font-extrabold text-xl leading-none">
            <MapPin className="w-4.5 h-4.5 text-primary" />
            {formatDistance(restaurant.distance)}
          </div>
          <p className="mt-1 text-[10px] md:text-xs font-bold uppercase tracking-wide text-neutral-500">Distance</p>
        </div>
      </div>

      <div className="sticky top-16 z-20 bg-white border-b border-neutral-200">
        <div className="flex items-center px-2 md:px-4">
          {(Object.keys(TAB_LABELS) as Tab[]).map((tab) => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={`relative px-4 md:px-6 py-4 text-sm md:text-base font-semibold transition-colors ${
                activeTab === tab ? 'text-primary' : 'text-neutral-500 hover:text-neutral-700'
              }`}
            >
              {TAB_LABELS[tab]}
              {activeTab === tab && (
                <motion.div
                  layoutId="detail-active-tab"
                  className="absolute left-4 right-4 bottom-0 h-0.5 bg-primary"
                />
              )}
            </button>
          ))}
        </div>
      </div>

      <AnimatePresence mode="wait">
        {activeTab === 'menu' && (
          <motion.div
            key="menu"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            className="space-y-3 pb-4"
          >
            <section className="bg-white border-b border-neutral-200 p-4">
              <div className="flex items-center justify-between mb-3">
                <div>
                  <p className="text-base font-black text-neutral-900">Chef's AI Selection</p>
                  <p className="text-xs text-neutral-500">Based on your taste profile</p>
                </div>
                <button className="text-sm font-bold text-primary">View All →</button>
              </div>

              {aiPicks.length > 0 ? (
                <div className="flex gap-3 overflow-x-auto pb-1 no-scrollbar">
                  {aiPicks.map((item) => {
                    const aiPortion = resolvePortionForItem(item);
                    const aiPrice = getPortionPrice(item, aiPortion);

                    return (
                    <Card key={item.id} className="min-w-[264px] border-neutral-200 shadow-soft overflow-hidden rounded-2xl bg-[#f4fcfd] flex flex-col">
                      {/* Image */}
                      <div className="relative h-36 bg-neutral-100 flex-shrink-0">
                        {item.imageUrl ? (
                          <img src={item.imageUrl} alt={item.name} className="w-full h-full object-cover" />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center">
                            <ChefHat className="w-10 h-10 text-neutral-300" />
                          </div>
                        )}
                        {/* Badge anchored to bottom of image, not overlapping text */}
                        <div className="absolute bottom-2 left-2">
                          <span className="inline-flex items-center gap-1 bg-accent text-white text-[10px] font-bold px-2 py-0.5 rounded-full shadow-sm">
                            ⚡ AI Pick
                          </span>
                        </div>
                      </div>

                      {/* Card content — badge is NOT here, no overlap possible */}
                      <CardContent className="p-3.5 flex flex-col flex-1">
                        <h3 className="font-bold text-neutral-900 text-sm leading-snug line-clamp-2 mb-1">{item.name}</h3>
                        <span className="font-black text-primary text-sm mb-0.5">₹{aiPrice.toFixed(2)}</span>
                        {aiPortion && (
                          <span className="text-[10px] font-semibold text-neutral-500 mb-1">
                            {formatPortionLabel(aiPortion)} portion
                          </span>
                        )}
                        <p className="text-xs text-neutral-500 italic line-clamp-1 mb-3">"Matches your preference for bold flavors"</p>
                        <Button
                          size="sm"
                          fullWidth
                          className="mt-auto h-10 rounded-xl bg-accent hover:bg-accent-600 text-white shadow-none"
                          onClick={() => handleAddToCart(item, aiPortion)}
                          leftIcon={<Plus className="w-4 h-4" />}
                        >
                          Add to Order
                        </Button>
                      </CardContent>
                    </Card>
                    );
                  })}
                </div>
              ) : (
                <div className="text-sm text-neutral-500 py-2">No recommended items available yet.</div>
              )}
            </section>

            {displayCategories.map((category) => (
              <section key={category.id} className="bg-white border-y border-neutral-200">
                <div className="px-4 py-3 border-b border-neutral-100 bg-neutral-50">
                  <p className="text-xs font-black uppercase tracking-[0.14em] text-neutral-500">{toSectionTitle(category.name)}</p>
                </div>

                <div className="divide-y divide-neutral-100">
                  {(category.items || []).map((item) => {
                    const availablePortions = getAvailablePortions(item);
                    const selectedPortion = resolvePortionForItem(item);
                    const quantity = getItemQuantity(item.id, selectedPortion);
                    const displayPrice = getPortionPrice(item, selectedPortion);

                    return (
                      <div key={item.id} className="p-4">
                        <div className="flex gap-3">
                          <div className="w-[88px] h-[88px] rounded-2xl overflow-hidden bg-neutral-100 flex-shrink-0">
                            {item.imageUrl ? (
                              <img src={item.imageUrl} alt={item.name} className="w-full h-full object-cover" />
                            ) : (
                              <div className="w-full h-full flex items-center justify-center">
                                <ChefHat className="w-7 h-7 text-neutral-300" />
                              </div>
                            )}
                          </div>

                          <div className="min-w-0 flex-1">
                            <div className="flex items-start justify-between gap-2">
                              <h3 className="text-[28px] md:text-[22px] leading-[1.02] font-extrabold tracking-tight text-neutral-900 line-clamp-1">
                                {item.name}
                              </h3>
                              <p className="text-[29px] md:text-[22px] leading-[1.02] font-extrabold text-primary whitespace-nowrap">
                                ₹{displayPrice.toFixed(2)}
                              </p>
                            </div>

                            <p className="mt-1 text-[14px] md:text-sm text-neutral-500 line-clamp-2">{buildMenuNote(item)}</p>

                            {availablePortions.length > 0 && (
                              <div className="mt-2 flex items-center gap-1.5 flex-wrap">
                                {availablePortions.map((portion) => {
                                  const isActive = selectedPortion === portion;
                                  return (
                                    <button
                                      key={`${item.id}-${portion}`}
                                      onClick={() => handlePortionSelect(item.id, portion)}
                                      className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full border transition-colors ${
                                        isActive
                                          ? 'bg-primary text-white border-primary'
                                          : 'bg-white text-neutral-600 border-neutral-200 hover:border-primary/40'
                                      }`}
                                    >
                                      {formatPortionLabel(portion)} · ₹{getPortionPrice(item, portion).toFixed(2)}
                                    </button>
                                  );
                                })}
                              </div>
                            )}

                            <div className="mt-2 flex items-center justify-between gap-2">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                {selectedPortion && (
                                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-primary-50 text-primary border border-primary/20">
                                    {formatPortionLabel(selectedPortion)}
                                  </span>
                                )}
                                {item.isPopular && (
                                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-neutral-100 text-neutral-600 border border-neutral-200">
                                    Best Seller
                                  </span>
                                )}
                                {(item.dietaryTags || []).slice(0, 2).map((tag) => (
                                  <span
                                    key={`${item.id}-${tag}`}
                                    className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-neutral-100 text-neutral-600 border border-neutral-200"
                                  >
                                    {tag}
                                  </span>
                                ))}
                              </div>

                              {item.isAvailable ? (
                                quantity > 0 ? (
                                  <div className="h-9 px-2 rounded-full border border-primary/30 bg-primary-50 flex items-center gap-1">
                                    <button
                                      onClick={() => cart.removeItem(item.id, selectedPortion)}
                                      className="w-7 h-7 rounded-full bg-white text-primary flex items-center justify-center"
                                    >
                                      <Minus className="w-3.5 h-3.5" />
                                    </button>
                                    <span className="w-6 text-center font-black text-primary text-sm">{quantity}</span>
                                    <button
                                      onClick={() => handleAddToCart(item, selectedPortion)}
                                      className="w-7 h-7 rounded-full bg-primary text-white flex items-center justify-center"
                                    >
                                      <Plus className="w-3.5 h-3.5" />
                                    </button>
                                  </div>
                                ) : (
                                  <button
                                    onClick={() => handleAddToCart(item, selectedPortion)}
                                    className="w-9 h-9 rounded-full border-2 border-primary text-primary flex items-center justify-center hover:bg-primary hover:text-white transition-colors shadow-sm"
                                  >
                                    <Plus className="w-4.5 h-4.5" />
                                  </button>
                                )
                              ) : (
                                <Badge variant="warning" size="sm">Unavailable</Badge>
                              )}
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            ))}

            {displayCategories.length === 0 && (
              <div className="bg-white border-y border-neutral-200 p-10 text-center">
                <ChefHat className="w-12 h-12 text-neutral-300 mx-auto mb-3" />
                <p className="text-neutral-600 font-semibold">No menu items available right now.</p>
              </div>
            )}
          </motion.div>
        )}

        {activeTab === 'tables' && (
          <motion.div
            key="tables"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            className="p-4 space-y-3"
          >
            <div className="bg-white border border-neutral-200 rounded-2xl p-4">
              <h3 className="font-bold text-neutral-900">Live Table Status</h3>
              <p className="text-sm text-neutral-500 mt-1">Updated every few seconds from the restaurant floor.</p>
            </div>

            {tableList.length > 0 ? (
              <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
                {tableList.map((table: Table) => (
                  <div key={table.id} className="bg-white border border-neutral-200 rounded-2xl p-4">
                    <div className="flex items-center justify-between mb-2">
                      <p className="font-black text-neutral-900 text-lg">Table {table.tableNumber}</p>
                      <Users className="w-4 h-4 text-neutral-400" />
                    </div>
                    <p className="text-sm text-neutral-500 mb-3">{table.capacity} seats</p>
                    <TableStatusBadge status={table.status} />
                  </div>
                ))}
              </div>
            ) : (
              <div className="bg-white border border-neutral-200 rounded-2xl p-10 text-center text-neutral-500">
                Table visibility is currently unavailable.
              </div>
            )}
          </motion.div>
        )}

        {activeTab === 'info' && (
          <motion.div
            key="info"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            className="p-4 space-y-3"
          >
            <Card className="border-neutral-200">
              <CardContent className="p-4 space-y-2">
                <h3 className="font-bold text-neutral-900">About Restaurant</h3>
                <p className="text-sm text-neutral-600">
                  {restaurant.description || 'A premium dining destination with a chef-led menu and elegant ambience.'}
                </p>
              </CardContent>
            </Card>

            <Card className="border-neutral-200">
              <CardContent className="p-4 space-y-3">
                <h3 className="font-bold text-neutral-900">Contact & Hours</h3>
                <div className="flex items-start gap-3 text-sm text-neutral-600">
                  <MapPin className="w-4 h-4 mt-0.5 text-neutral-400" />
                  <span>{restaurant.address}</span>
                </div>
                <div className="flex items-start gap-3 text-sm text-neutral-600">
                  <Phone className="w-4 h-4 mt-0.5 text-neutral-400" />
                  <span>{restaurant.phone || 'Contact not available'}</span>
                </div>
                <div className="flex items-start gap-3 text-sm text-neutral-600">
                  <Clock3 className="w-4 h-4 mt-0.5 text-neutral-400" />
                  <span>{restaurant.openTime || '09:00'} - {restaurant.closeTime || '22:00'}</span>
                </div>
              </CardContent>
            </Card>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="fixed left-0 right-0 bottom-[64px] md:bottom-6 z-40 px-0 md:px-6 pointer-events-none">
        <div className="mx-auto max-w-[430px] md:max-w-[860px] bg-white/95 backdrop-blur-xl border-t border-neutral-200 md:border md:border-neutral-200 rounded-t-2xl md:rounded-2xl shadow-floating px-4 py-3 flex items-center gap-2 pointer-events-auto">
          <div className="min-w-[110px] max-w-[110px] flex items-start gap-1.5">
            <Clock3 className="w-3.5 h-3.5 text-neutral-700 mt-0.5" />
            <div>
              <p className="text-[11px] font-black text-neutral-900 leading-tight">Fast Turnaround</p>
              <p className="text-[10px] text-neutral-500 leading-tight mt-0.5">Estimated seat time: {Math.max(8, waitTime - 1)} mins</p>
            </div>
          </div>

          <button
            onClick={() => setShowBooking(true)}
            className="h-11 flex-1 rounded-xl border border-primary text-primary text-[24px] md:text-sm font-extrabold bg-white hover:bg-primary-50 transition-colors"
          >
            Book Table
          </button>

          <button
            onClick={() => setShowJoinQueue(true)}
            className="h-11 flex-1 rounded-xl text-[24px] md:text-sm font-extrabold text-white bg-gradient-to-r from-primary to-primary-700 shadow-[0_10px_20px_-10px_rgba(40,48,214,0.9)] hover:brightness-110 transition-all"
          >
            Join Queue
          </button>
        </div>
      </div>

      <Modal
        isOpen={showJoinQueue}
        onClose={() => setShowJoinQueue(false)}
        title="Join the Queue"
      >
        <div className="space-y-6">
          <div>
            <label className="block text-sm font-medium text-neutral-700 mb-2">Party Size</label>
            <div className="flex items-center justify-center gap-4">
              <button
                onClick={() => setPartySize(Math.max(1, partySize - 1))}
                className="w-12 h-12 rounded-full border border-neutral-200 flex items-center justify-center hover:bg-neutral-50 transition-colors"
              >
                <Minus className="w-5 h-5" />
              </button>
              <span className="text-3xl font-bold text-neutral-900 w-12 text-center">{partySize}</span>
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
              <span className="font-medium">{waitTime} mins</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-neutral-600">Expected queue position</span>
              <span className="font-medium">#{queueCount + 1}</span>
            </div>
          </div>

          <Button className="w-full" size="lg" onClick={handleJoinQueue}>
            Join Queue
          </Button>
        </div>
      </Modal>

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

            <div className="space-y-3">
              <label className="text-[10px] font-black text-neutral-400 uppercase tracking-widest flex items-center gap-2">
                <Calendar className="w-3 h-3" /> Select Date
              </label>
              <div className="flex gap-2 overflow-x-auto pb-2 no-scrollbar">
                {nextSevenDays.map((date) => {
                  const dateStr = date.toISOString().split('T')[0];
                  const isSelected = bookingDate === dateStr;
                  return (
                    <button
                      key={dateStr}
                      onClick={() => setBookingDate(dateStr)}
                      className={`${
                        isSelected
                          ? 'bg-primary text-white border-primary shadow-lg shadow-primary/20 scale-105'
                          : 'bg-neutral-50 text-neutral-500 border-neutral-100 hover:border-neutral-200'
                      } flex flex-col items-center justify-center min-w-[4.5rem] p-3 rounded-2xl border transition-all shrink-0`}
                    >
                      <span className="text-[8px] font-black uppercase tracking-widest opacity-60">
                        {date.toLocaleDateString('en-IN', { weekday: 'short' })}
                      </span>
                      <span className="text-lg font-black leading-tight mt-0.5">{date.getDate()}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-3">
              <label className="text-[10px] font-black text-neutral-400 uppercase tracking-widest flex items-center gap-2">
                <Clock3 className="w-3 h-3" /> Preferred Time
              </label>
              <div className="grid grid-cols-2 gap-3">
                <Input
                  type="time"
                  value={bookingTime}
                  onChange={(event) => setBookingTime(event.target.value)}
                  className="rounded-2xl h-14 font-black"
                />
                <div className="bg-amber-50 rounded-2xl p-2 border border-amber-100 flex items-center gap-2">
                  <div className="w-8 h-8 rounded-lg bg-amber-500/10 flex items-center justify-center">
                    <Star className="w-4 h-4 text-amber-500" />
                  </div>
                  <div className="leading-tight">
                    <p className="text-[8px] font-black text-amber-600 uppercase">Working Hours</p>
                    <p className="text-[10px] font-bold text-amber-900">
                      {restaurant.openTime || '09:00'} - {restaurant.closeTime || '22:00'}
                    </p>
                  </div>
                </div>
              </div>
            </div>

            <div className="space-y-3">
              <label className="text-[10px] font-black text-neutral-400 uppercase tracking-widest flex items-center gap-2">
                <StickyNote className="w-3 h-3" /> Special Requests
              </label>
              <textarea
                value={specialRequests}
                onChange={(event) => setSpecialRequests(event.target.value)}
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
    </div>
  );
}