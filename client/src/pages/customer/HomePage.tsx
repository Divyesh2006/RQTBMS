import { useState, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  List,
  Map,
  Search,
  MapPin,
  Star,
  SlidersHorizontal,
  Clock3,
  Sparkles,
  Users,
} from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { Input, Card, CardContent, Badge, Skeleton } from '@/components/ui';
import { customerService } from '@/services/customerService';
import type { Restaurant } from '@/types';

export function HomePage() {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCuisine, setSelectedCuisine] = useState<string>('all');
  const [showFilters, setShowFilters] = useState(false);
  const [aiOnly, setAiOnly] = useState(true);
  const [under15Only, setUnder15Only] = useState(false);

  const { data: restaurants, isLoading } = useQuery({
    queryKey: ['restaurants'],
    queryFn: () => customerService.getNearbyRestaurants(),
  });

  const cuisineTypes = useMemo(() => {
    if (!restaurants) return [];
    const types = new Set(restaurants.map((r: Restaurant) => r.cuisineType).filter(Boolean));
    return Array.from(types);
  }, [restaurants]);

  const filteredRestaurants = useMemo(() => {
    if (!restaurants) return [];
    return restaurants.filter((restaurant: Restaurant, index: number) => {
      const matchesSearch =
        restaurant.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (restaurant.cuisineType && restaurant.cuisineType.toLowerCase().includes(searchQuery.toLowerCase()));
      const matchesCuisine =
        selectedCuisine === 'all' || restaurant.cuisineType === selectedCuisine;
      const matchesWait = !under15Only || (restaurant.averageWaitTime || 0) <= 15;
      const aiRecommended = index % 2 === 0 || (restaurant.rating || 0) >= 4.4;
      const matchesAi = !aiOnly || aiRecommended;
      return matchesSearch && matchesCuisine && matchesWait && matchesAi;
    });
  }, [restaurants, searchQuery, selectedCuisine, under15Only, aiOnly]);

  return (
    <div className="pb-24 max-w-6xl mx-auto">
      <div className="space-y-5">
        <div className="rounded-3xl border border-neutral-200 bg-white shadow-card p-4 md:p-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h1 className="text-2xl md:text-4xl font-heading font-extrabold tracking-tight text-neutral-900">Discover Near You</h1>
              <p className="text-neutral-500 text-sm mt-1">AI optimized results based on your activity and nearby live queues.</p>
            </div>
            <button
              onClick={() => setShowFilters(!showFilters)}
              className="inline-flex items-center gap-2 text-sm font-semibold text-neutral-600 hover:text-primary"
            >
              <SlidersHorizontal className="w-4 h-4" />
              Filters
            </button>
          </div>

          <div className="grid md:grid-cols-[1fr_auto] gap-3">
            <Input
              placeholder="Cuisine, restaurant, or dish..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              leftIcon={<Search className="w-5 h-5 text-neutral-400" />}
              className="h-12"
            />
            <div className="hidden md:flex items-center gap-2 rounded-xl border border-neutral-200 px-4 text-sm text-neutral-600 bg-neutral-50">
              <MapPin className="w-4 h-4" /> Mumbai, Maharashtra
            </div>
          </div>

          <div className="mt-4 flex gap-2 overflow-x-auto no-scrollbar">
            <button
              onClick={() => setAiOnly((prev) => !prev)}
              className={`px-4 py-2 rounded-full text-sm font-semibold whitespace-nowrap inline-flex items-center gap-2 ${
                aiOnly ? 'bg-primary text-white' : 'border border-neutral-200 bg-white text-neutral-600'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" /> AI Smart Picks
            </button>
            <button
              onClick={() => setUnder15Only((prev) => !prev)}
              className={`px-4 py-2 rounded-full text-sm font-semibold whitespace-nowrap inline-flex items-center gap-2 ${
                under15Only ? 'bg-primary text-white' : 'border border-neutral-200 bg-white text-neutral-600'
              }`}
            >
              <Clock3 className="w-3.5 h-3.5" /> Under 15m Wait
            </button>
            <button className="px-4 py-2 rounded-full text-sm font-semibold border border-neutral-200 bg-white text-neutral-600 whitespace-nowrap">Fine Dining</button>
            <button className="px-4 py-2 rounded-full text-sm font-semibold border border-neutral-200 bg-white text-neutral-600 whitespace-nowrap">Family</button>

            <div className="ml-auto hidden md:flex items-center gap-1">
              <button className="w-9 h-9 rounded-full border border-neutral-200 text-primary bg-primary-50 flex items-center justify-center">
                <List className="w-4 h-4" />
              </button>
              <button className="w-9 h-9 rounded-full border border-neutral-200 text-neutral-500 bg-white flex items-center justify-center">
                <Map className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        <AnimatePresence>
          {showFilters && (
            <motion.div
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="flex gap-2 overflow-x-auto pb-1 no-scrollbar"
            >
              <button
                onClick={() => setSelectedCuisine('all')}
                className={`px-4 py-2 rounded-full text-sm font-semibold whitespace-nowrap transition-all ${
                  selectedCuisine === 'all'
                    ? 'bg-primary text-white'
                    : 'bg-white border border-neutral-200 text-neutral-600 hover:border-primary/40 hover:text-primary'
                }`}
              >
                All Cuisines
              </button>
              {cuisineTypes.map((cuisine) => (
                <button
                  key={cuisine}
                  onClick={() => setSelectedCuisine(cuisine as string)}
                  className={`px-4 py-2 rounded-full text-sm font-semibold whitespace-nowrap transition-all ${
                    selectedCuisine === cuisine
                      ? 'bg-primary text-white'
                      : 'bg-white border border-neutral-200 text-neutral-600 hover:border-primary/40 hover:text-primary'
                  }`}
                >
                  {cuisine}
                </button>
              ))}
            </motion.div>
          )}
        </AnimatePresence>

        {isLoading ? (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {[...Array(6)].map((_, i) => (
              <Skeleton key={i} className="h-[420px] rounded-[2.5rem]" />
            ))}
          </div>
        ) : filteredRestaurants.length === 0 ? (
          <div className="text-center py-20 bg-white rounded-3xl border border-neutral-200 shadow-card">
            <div className="w-20 h-20 bg-white rounded-full shadow-md flex items-center justify-center mx-auto mb-6">
              <Search className="w-10 h-10 text-neutral-300" />
            </div>
            <h3 className="text-2xl font-heading font-bold text-neutral-900 mb-2">
              No results for "{searchQuery}"
            </h3>
            <p className="text-neutral-500 font-medium">Try searching for burger, sushi, or fine dining.</p>
          </div>
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredRestaurants.map((restaurant: Restaurant, index: number) => {
              const restaurantImage = restaurant.imageUrl || restaurant.coverImage;

              return (
                <motion.div
                  key={restaurant.id}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: index * 0.05 }}
                >
                  <Link to={`/restaurant/${restaurant.id}`}>
                    <Card className="h-full border-neutral-200 shadow-card hover:shadow-card-hover transition-all duration-500 rounded-[1.75rem] overflow-hidden group bg-white p-0">
                      {/* Image Area */}
                      <div className="h-56 relative overflow-hidden">
                        <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent z-10" />
                        {restaurantImage ? (
                          <img
                            src={restaurantImage}
                            alt={restaurant.name}
                            className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-700"
                          />
                        ) : (
                          <div className="w-full h-full bg-neutral-100 flex items-center justify-center">
                            <span className="text-7xl font-black text-neutral-300">
                              {restaurant.name.charAt(0)}
                            </span>
                          </div>
                        )}

                        {/* Top Badges */}
                        <div className="absolute top-4 inset-x-4 flex justify-between items-start z-20">
                          <div className="flex gap-2 items-center">
                            {index % 2 === 0 && (
                              <Badge className="bg-accent text-white border-none px-3 py-1 font-semibold text-[10px] uppercase tracking-wider">
                                AI Recommended
                              </Badge>
                            )}
                          </div>
                        </div>

                        {/* AI Wait Time Overlay */}
                        <div className="absolute bottom-4 left-4 z-20">
                          <div className="flex items-center gap-2">
                            <div className="bg-white/90 backdrop-blur-md px-3 py-1.5 rounded-xl shadow-lg flex items-center gap-1.5">
                              <Clock3 className="w-3.5 h-3.5 text-primary" />
                              <span className="text-neutral-900 text-sm font-bold">{restaurant.averageWaitTime}m</span>
                            </div>
                          </div>
                        </div>
                      </div>

                      <CardContent className="p-5">
                        <div className="flex justify-between items-start mb-2">
                          <h3 className="text-2xl font-heading font-bold text-neutral-900 leading-none group-hover:text-primary transition-colors truncate">
                            {restaurant.name}
                          </h3>
                          <div className="flex items-center gap-1 bg-primary-50 px-2 py-1 rounded-lg border border-primary-100">
                            <Star className="w-4 h-4 text-primary fill-primary" />
                            <span className="text-sm font-bold text-primary">
                              {restaurant.rating?.toFixed(1) || '4.5'}
                            </span>
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 text-sm text-neutral-500 font-medium mb-2">
                          <span className="truncate">{restaurant.cuisineType} • ₹₹₹ • 1.3 km</span>
                        </div>
                        <div className="flex items-center gap-1.5 text-xs text-neutral-400 font-semibold mb-4">
                          <MapPin className="w-3 h-3" />
                          <span className="truncate">{restaurant.address}</span>
                        </div>

                        <div className="flex items-center justify-between pt-4 border-t border-neutral-100">
                          <div className="flex items-center gap-1.5 text-sm text-neutral-500">
                            <Users className="w-4 h-4 text-primary" />
                            {(restaurant as any).queueCount || 5} waiting now
                          </div>

                          <button className="h-10 px-4 rounded-full bg-primary text-white text-sm font-bold shadow-[0_12px_24px_-14px_rgba(40,48,214,0.85)]">
                            Join Queue
                          </button>
                        </div>
                      </CardContent>
                    </Card>
                  </Link>
                </motion.div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
