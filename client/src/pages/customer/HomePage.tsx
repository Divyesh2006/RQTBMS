import { useState, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  Search,
  MapPin,
  Clock,
  Star,
  Users,
  Filter,
  ChevronDown,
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
    <div className="pb-6">
      {/* Hero Section */}
      <div className="bg-gradient-to-b from-primary to-primary-dark text-white p-6 -mx-4 -mt-4 md:-mx-6 md:-mt-6 mb-6">
        <div className="max-w-2xl mx-auto text-center py-8">
          <h1 className="text-3xl md:text-4xl font-heading font-bold mb-4">
            Find Your Next Meal
          </h1>
          <p className="text-white/80 mb-6">
            Discover restaurants, join queues, and pre-order your food
          </p>
          <div className="relative">
            <Input
              placeholder="Search restaurants or cuisines..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              leftIcon={<Search className="w-5 h-5" />}
              className="bg-white text-neutral-900"
            />
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="mb-6">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-xl font-heading font-bold text-neutral-900">
            Nearby Restaurants
          </h2>
          <button
            onClick={() => setShowFilters(!showFilters)}
            className="flex items-center gap-2 text-neutral-600 hover:text-primary transition-colors"
          >
            <Filter className="w-5 h-5" />
            <span className="text-sm">Filters</span>
            <ChevronDown
              className={`w-4 h-4 transition-transform ${showFilters ? 'rotate-180' : ''}`}
            />
          </button>
        </div>

        {showFilters && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="mb-4"
          >
            <div className="flex flex-wrap gap-2">
              <button
                onClick={() => setSelectedCuisine('all')}
                className={`px-4 py-2 rounded-full text-sm font-medium transition-colors ${
                  selectedCuisine === 'all'
                    ? 'bg-primary text-white'
                    : 'bg-neutral-100 text-neutral-600 hover:bg-neutral-200'
                }`}
              >
                All
              </button>
              {cuisineTypes.map((cuisine) => (
                <button
                  key={cuisine}
                  onClick={() => setSelectedCuisine(cuisine)}
                  className={`px-4 py-2 rounded-full text-sm font-medium transition-colors ${
                    selectedCuisine === cuisine
                      ? 'bg-primary text-white'
                      : 'bg-neutral-100 text-neutral-600 hover:bg-neutral-200'
                  }`}
                >
                  {cuisine}
                </button>
              ))}
            </div>
          </motion.div>
        )}
      </div>

      {/* Restaurant Grid */}
      {isLoading ? (
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
          {[...Array(6)].map((_, i) => (
            <Skeleton key={i} className="h-72 rounded-2xl" />
          ))}
        </div>
      ) : filteredRestaurants.length === 0 ? (
        <div className="text-center py-12">
          <div className="w-20 h-20 bg-neutral-100 rounded-full flex items-center justify-center mx-auto mb-4">
            <Search className="w-10 h-10 text-neutral-400" />
          </div>
          <h3 className="text-lg font-semibold text-neutral-900 mb-2">
            No restaurants found
          </h3>
          <p className="text-neutral-600">
            Try adjusting your search or filters
          </p>
        </div>
      ) : (
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredRestaurants.map((restaurant: Restaurant, index: number) => (
            <motion.div
              key={restaurant.id}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: index * 0.05 }}
            >
              <Link to={`/restaurant/${restaurant.id}`}>
                <Card className="h-full hover:shadow-lg transition-shadow overflow-hidden group">
                  {/* Restaurant Image */}
                  <div className="h-40 bg-gradient-to-br from-primary-100 to-secondary-100 relative overflow-hidden">
                    {restaurant.imageUrl ? (
                      <img
                        src={restaurant.imageUrl}
                        alt={restaurant.name}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center">
                        <span className="text-6xl font-bold text-primary/20">
                          {restaurant.name.charAt(0)}
                        </span>
                      </div>
                    )}
                    <div className="absolute top-3 right-3">
                      <Badge className="bg-white text-neutral-900">
                        {restaurant.cuisineType}
                      </Badge>
                    </div>
                  </div>

                  <CardContent className="p-4">
                    <h3 className="font-heading font-semibold text-lg text-neutral-900 mb-2 group-hover:text-primary transition-colors">
                      {restaurant.name}
                    </h3>

                    <div className="flex items-center gap-1 text-sm text-neutral-600 mb-3">
                      <MapPin className="w-4 h-4" />
                      <span className="truncate">{restaurant.address}</span>
                    </div>

                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-4 text-sm">
                        <div className="flex items-center gap-1">
                          <Star className="w-4 h-4 text-warning fill-warning" />
                          <span className="font-medium">
                            {restaurant.rating?.toFixed(1) || 'New'}
                          </span>
                        </div>
                        <div className="flex items-center gap-1 text-neutral-500">
                          <Clock className="w-4 h-4" />
                          <span>{restaurant.averageWaitTime} min</span>
                        </div>
                      </div>

                      <div className="flex items-center gap-1 text-sm">
                        <Users className="w-4 h-4 text-neutral-400" />
                        <span
                          className={`font-medium ${
                            (restaurant as any).queueCount > 0
                              ? 'text-primary'
                              : 'text-success'
                          }`}
                        >
                          {(restaurant as any).queueCount || 0} in queue
                        </span>
                      </div>
                    </div>

                    {/* Open/Closed Status */}
                    <div className="mt-3 pt-3 border-t border-neutral-100">
                      <div className="flex items-center justify-between text-sm">
                        <span
                          className={`flex items-center gap-2 ${
                            restaurant.isOpen ? 'text-success' : 'text-error'
                          }`}
                        >
                          <span
                            className={`w-2 h-2 rounded-full ${
                              restaurant.isOpen ? 'bg-success' : 'bg-error'
                            }`}
                          />
                          {restaurant.isOpen ? 'Open Now' : 'Closed'}
                        </span>
                        <span className="text-neutral-500">
                          {restaurant.openTime} - {restaurant.closeTime}
                        </span>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </Link>
            </motion.div>
          ))}
        </div>
      )}
    </div>
  );
}
