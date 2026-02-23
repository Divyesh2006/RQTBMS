import { useState, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Search,
  MapPin,
  Star,
  Filter,
  ChevronDown,
  Zap,
  TrendingUp,
  Heart,
} from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { Input, Card, CardContent, Badge, Skeleton } from '@/components/ui';
import { customerService } from '@/services/customerService';
import type { Restaurant } from '@/types';

export function HomePage() {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCuisine, setSelectedCuisine] = useState<string>('all');
  const [showFilters, setShowFilters] = useState(false);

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
    return restaurants.filter((restaurant: Restaurant) => {
      const matchesSearch =
        restaurant.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (restaurant.cuisineType && restaurant.cuisineType.toLowerCase().includes(searchQuery.toLowerCase()));
      const matchesCuisine =
        selectedCuisine === 'all' || restaurant.cuisineType === selectedCuisine;
      return matchesSearch && matchesCuisine;
    });
  }, [restaurants, searchQuery, selectedCuisine]);

  return (
    <div className="pb-24">
      {/* Hero Section */}
      <div className="relative bg-neutral-900 text-white p-8 -mx-6 -mt-6 mb-12 overflow-hidden rounded-b-[3rem] shadow-2xl">
        <div className="absolute top-0 right-0 w-64 h-64 bg-primary/20 rounded-full blur-3xl -mr-32 -mt-32" />
        <div className="absolute bottom-0 left-0 w-64 h-64 bg-secondary/10 rounded-full blur-3xl -ml-32 -mb-32" />

        <div className="max-w-3xl mx-auto text-center py-12 relative z-10">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
          >
            <h1 className="text-4xl md:text-6xl font-black mb-6 tracking-tight">
              Hungry? <span className="text-primary">Skip the wait.</span>
            </h1>
            <p className="text-neutral-400 text-lg md:text-xl mb-10 font-medium">
              Join live queues with AI-predicted arrival times and pre-order your favorites.
            </p>
          </motion.div>

          <div className="relative max-w-xl mx-auto group">
            <div className="absolute inset-0 bg-primary/20 blur-xl group-focus-within:bg-primary/30 transition-all rounded-full" />
            <Input
              placeholder="Search restaurants, cuisines, or dishes..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              leftIcon={<Search className="w-5 h-5 text-neutral-400" />}
              className="bg-white/10 border-white/10 text-white placeholder:text-white/40 h-16 rounded-full pl-14 backdrop-blur-md focus:bg-white focus:text-neutral-900 transition-all"
            />
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="max-w-7xl mx-auto px-2">
        {/* Section Header */}
        <div className="flex items-end justify-between mb-8">
          <div>
            <h2 className="text-3xl font-black text-neutral-900 tracking-tight">
              Featured Near You
            </h2>
            <p className="text-neutral-500 font-medium">Live wait times powered by QueueDine AI</p>
          </div>
          <button
            onClick={() => setShowFilters(!showFilters)}
            className="flex items-center gap-2 px-4 py-2 bg-white border border-neutral-200 rounded-xl font-bold text-sm text-neutral-600 hover:border-primary hover:text-primary transition-all shadow-sm"
          >
            <Filter className="w-4 h-4" />
            Filters
            <ChevronDown className={`w-4 h-4 transition-transform ${showFilters ? 'rotate-180' : ''}`} />
          </button>
        </div>

        {/* Categories Bar */}
        <AnimatePresence>
          {showFilters && (
            <motion.div
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="mb-8 flex gap-2 overflow-x-auto pb-2 scrollbar-hide"
            >
              <button
                onClick={() => setSelectedCuisine('all')}
                className={`px-6 py-2.5 rounded-full text-sm font-black whitespace-nowrap transition-all ${selectedCuisine === 'all'
                  ? 'bg-neutral-900 text-white shadow-lg'
                  : 'bg-white border border-neutral-200 text-neutral-500 hover:border-neutral-300'
                  }`}
              >
                All Cuisines
              </button>
              {cuisineTypes.map((cuisine) => (
                <button
                  key={cuisine}
                  onClick={() => setSelectedCuisine(cuisine as string)}
                  className={`px-6 py-2.5 rounded-full text-sm font-black whitespace-nowrap transition-all ${selectedCuisine === cuisine
                    ? 'bg-neutral-900 text-white shadow-lg'
                    : 'bg-white border border-neutral-200 text-neutral-500 hover:border-neutral-300'
                    }`}
                >
                  {cuisine}
                </button>
              ))}
            </motion.div>
          )}
        </AnimatePresence>

        {/* Restaurant Grid */}
        {isLoading ? (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-8">
            {[...Array(6)].map((_, i) => (
              <Skeleton key={i} className="h-[420px] rounded-[2.5rem]" />
            ))}
          </div>
        ) : filteredRestaurants.length === 0 ? (
          <div className="text-center py-24 bg-neutral-50 rounded-[3rem] border-2 border-dashed border-neutral-200">
            <div className="w-20 h-20 bg-white rounded-full shadow-md flex items-center justify-center mx-auto mb-6">
              <Search className="w-10 h-10 text-neutral-300" />
            </div>
            <h3 className="text-2xl font-bold text-neutral-900 mb-2">
              No results for "{searchQuery}"
            </h3>
            <p className="text-neutral-500 font-medium">Try searching for burger, sushi, or fine dining.</p>
          </div>
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-8">
            {filteredRestaurants.map((restaurant: Restaurant, index: number) => (
              <motion.div
                key={restaurant.id}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: index * 0.05 }}
              >
                <Link to={`/restaurant/${restaurant.id}`}>
                  <Card className="h-full border-none shadow-sm hover:shadow-2xl transition-all duration-500 rounded-[2.5rem] overflow-hidden group bg-white">
                    {/* Image Area */}
                    <div className="h-64 relative overflow-hidden">
                      <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent z-10" />
                      {restaurant.imageUrl ? (
                        <img
                          src={restaurant.imageUrl}
                          alt={restaurant.name}
                          className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-700"
                        />
                      ) : (
                        <div className="w-full h-full bg-neutral-100 flex items-center justify-center">
                          <span className="text-8xl font-black text-neutral-200">
                            {restaurant.name.charAt(0)}
                          </span>
                        </div>
                      )}

                      {/* Top Badges */}
                      <div className="absolute top-5 inset-x-5 flex justify-between items-start z-20">
                        <Badge className="bg-white/90 backdrop-blur-md text-neutral-900 border-none px-3 py-1 font-black text-[10px] uppercase tracking-wider">
                          {restaurant.cuisineType}
                        </Badge>
                        <button className="w-10 h-10 rounded-full bg-white/20 backdrop-blur-md flex items-center justify-center text-white hover:bg-white hover:text-red-500 transition-all">
                          <Heart className="w-5 h-5" />
                        </button>
                      </div>

                      {/* AI Wait Time Overlay */}
                      <div className="absolute bottom-5 left-5 z-20">
                        <div className="flex items-center gap-2">
                          <div className="bg-primary px-3 py-1.5 rounded-xl shadow-lg flex items-center gap-1.5">
                            <Zap className="w-3.5 h-3.5 text-white animate-pulse" />
                            <span className="text-white text-sm font-black">{restaurant.averageWaitTime}m wait</span>
                          </div>
                          {(index % 2 === 0) && (
                            <Badge className="bg-amber-500 text-white border-none py-1.5 font-black text-[10px] uppercase">
                              <TrendingUp className="w-3 h-3 mr-1" /> Peak Hour
                            </Badge>
                          )}
                        </div>
                      </div>
                    </div>

                    <CardContent className="p-6">
                      <div className="flex justify-between items-start mb-2">
                        <h3 className="text-2xl font-black text-neutral-900 leading-none group-hover:text-primary transition-colors">
                          {restaurant.name}
                        </h3>
                        <div className="flex items-center gap-1 bg-amber-50 px-2 py-1 rounded-lg">
                          <Star className="w-4 h-4 text-amber-500 fill-amber-500" />
                          <span className="text-sm font-black text-amber-700">
                            {restaurant.rating?.toFixed(1) || '4.5'}
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 text-sm text-neutral-400 font-medium mb-6">
                        <MapPin className="w-4 h-4" />
                        <span className="truncate">{restaurant.address}</span>
                      </div>

                      <div className="flex items-center justify-between pt-5 border-t border-neutral-50">
                        <div className="flex -space-x-2">
                          {[1, 2, 3].map(i => (
                            <div key={i} className="w-8 h-8 rounded-full border-2 border-white bg-neutral-200 flex items-center justify-center text-[10px] font-bold text-neutral-500 overflow-hidden">
                              <img src={`https://i.pravatar.cc/100?img=${i + 10}`} alt="avatar" />
                            </div>
                          ))}
                          <div className="w-8 h-8 rounded-full border-2 border-white bg-neutral-100 flex items-center justify-center text-[10px] font-bold text-neutral-400">
                            +{(restaurant as any).queueCount || 5}
                          </div>
                        </div>
                        <span className="text-xs font-black text-neutral-300 uppercase tracking-widest">
                          {restaurant.isOpen ? 'Open Now' : 'Closed'}
                        </span>
                      </div>
                    </CardContent>
                  </Card>
                </Link>
              </motion.div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
