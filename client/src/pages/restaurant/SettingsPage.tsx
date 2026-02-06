import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import { Save, Building2, MapPin, Phone, Mail, Clock, Image as ImageIcon } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle, Button, Input, Skeleton } from '@/components/ui';
import { restaurantService } from '@/services/restaurantService';
import { useAuthStore } from '@/store/authStore';
import toast from 'react-hot-toast';

export function SettingsPage() {
  const user = useAuthStore((state) => state.user);
  const restaurantId = user?.restaurantId;
  const queryClient = useQueryClient();

  const { data: restaurant, isLoading } = useQuery({
    queryKey: ['restaurantSettings', restaurantId],
    queryFn: () => restaurantService.getRestaurantDetails(restaurantId!),
    enabled: !!restaurantId,
  });

  const restaurantData = restaurant?.data;

  const [formData, setFormData] = useState({
    name: restaurantData?.name || '',
    description: restaurantData?.description || '',
    address: restaurantData?.address || '',
    phone: restaurantData?.phone || '',
    email: restaurantData?.email || '',
    cuisineType: restaurantData?.cuisineType || '',
    openTime: restaurantData?.openTime || '',
    closeTime: restaurantData?.closeTime || '',
    averageWaitTime: restaurantData?.averageWaitTime || 15,
    priceRange: restaurantData?.priceRange || 2,
  });

  const updateMutation = useMutation({
    mutationFn: (data: any) => restaurantService.updateRestaurant(restaurantId!, data),
    onSuccess: () => {
      toast.success('Settings updated successfully');
      queryClient.invalidateQueries({ queryKey: ['restaurantSettings', restaurantId] });
    },
    onError: () => {
      toast.error('Failed to update settings');
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    updateMutation.mutate(formData);
  };

  const handleChange = (field: string, value: any) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
  };

  if (isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-12 w-64" />
        <Skeleton className="h-96 rounded-xl" />
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-4xl">
      {/* Header */}
      <div>
        <h1 className="text-3xl font-heading font-bold text-neutral-900 mb-2">
          Settings
        </h1>
        <p className="text-neutral-600">Manage your restaurant information</p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Basic Information */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Building2 className="w-5 h-5" />
              Basic Information
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-neutral-700 mb-1">
                Restaurant Name
              </label>
              <Input
                value={formData.name}
                onChange={(e) => handleChange('name', e.target.value)}
                placeholder="Enter restaurant name"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-neutral-700 mb-1">
                Description
              </label>
              <textarea
                value={formData.description}
                onChange={(e) => handleChange('description', e.target.value)}
                placeholder="Brief description of your restaurant"
                className="w-full px-3 py-2 border border-neutral-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary"
                rows={3}
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-neutral-700 mb-1">
                Cuisine Type
              </label>
              <Input
                value={formData.cuisineType}
                onChange={(e) => handleChange('cuisineType', e.target.value)}
                placeholder="e.g., Italian, Chinese, Indian"
              />
            </div>
          </CardContent>
        </Card>

        {/* Contact Information */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Phone className="w-5 h-5" />
              Contact Information
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-neutral-700 mb-1">
                <MapPin className="w-4 h-4 inline mr-1" />
                Address
              </label>
              <Input
                value={formData.address}
                onChange={(e) => handleChange('address', e.target.value)}
                placeholder="Full address"
              />
            </div>
            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-neutral-700 mb-1">
                  <Phone className="w-4 h-4 inline mr-1" />
                  Phone
                </label>
                <Input
                  value={formData.phone}
                  onChange={(e) => handleChange('phone', e.target.value)}
                  placeholder="Contact number"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-neutral-700 mb-1">
                  <Mail className="w-4 h-4 inline mr-1" />
                  Email
                </label>
                <Input
                  type="email"
                  value={formData.email}
                  onChange={(e) => handleChange('email', e.target.value)}
                  placeholder="Contact email"
                />
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Operating Hours */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Clock className="w-5 h-5" />
              Operating Hours
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-neutral-700 mb-1">
                  Opening Time
                </label>
                <Input
                  type="time"
                  value={formData.openTime}
                  onChange={(e) => handleChange('openTime', e.target.value)}
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-neutral-700 mb-1">
                  Closing Time
                </label>
                <Input
                  type="time"
                  value={formData.closeTime}
                  onChange={(e) => handleChange('closeTime', e.target.value)}
                />
              </div>
            </div>
            <div>
              <label className="block text-sm font-medium text-neutral-700 mb-1">
                Average Wait Time (minutes)
              </label>
              <Input
                type="number"
                value={formData.averageWaitTime}
                onChange={(e) => handleChange('averageWaitTime', parseInt(e.target.value))}
                min="5"
                max="120"
              />
            </div>
          </CardContent>
        </Card>

        {/* Additional Settings */}
        <Card>
          <CardHeader>
            <CardTitle>Additional Settings</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-neutral-700 mb-1">
                Price Range (1-4)
              </label>
              <div className="flex gap-2">
                {[1, 2, 3, 4].map((level) => (
                  <button
                    key={level}
                    type="button"
                    onClick={() => handleChange('priceRange', level)}
                    className={`px-4 py-2 rounded-lg border transition-colors ${
                      formData.priceRange === level
                        ? 'bg-primary text-white border-primary'
                        : 'bg-white text-neutral-700 border-neutral-200 hover:border-primary'
                    }`}
                  >
                    {'₹'.repeat(level)}
                  </button>
                ))}
              </div>
              <p className="text-sm text-neutral-500 mt-1">
                ₹ = Budget, ₹₹ = Moderate, ₹₹₹ = Upscale, ₹₹₹₹ = Fine Dining
              </p>
            </div>
          </CardContent>
        </Card>

        {/* Save Button */}
        <div className="flex justify-end">
          <Button
            type="submit"
            size="lg"
            disabled={updateMutation.isPending}
            leftIcon={<Save className="w-5 h-5" />}
          >
            {updateMutation.isPending ? 'Saving...' : 'Save Changes'}
          </Button>
        </div>
      </form>
    </div>
  );
}
