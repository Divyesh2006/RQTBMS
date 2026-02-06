import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  User,
  Mail,
  Lock,
  Phone,
  Eye,
  EyeOff,
  AlertCircle,
  Check,
  Building2,
  MapPin,
  Clock,
  ArrowRight,
  ArrowLeft,
} from 'lucide-react';
import { Button, Input, Card, CardContent } from '@/components/ui';
import { useAuthStore } from '@/store/authStore';
import { authService } from '@/services/authService';

type Step = 'account' | 'restaurant' | 'details';

export function RegisterRestaurantPage() {
  const navigate = useNavigate();
  const setAuth = useAuthStore((state) => state.setAuth);

  const [step, setStep] = useState<Step>('account');
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');

  const [formData, setFormData] = useState({
    // Account details
    name: '',
    email: '',
    phone: '',
    password: '',
    confirmPassword: '',
    // Restaurant details
    restaurantName: '',
    description: '',
    cuisineType: '',
    address: '',
    city: '',
    state: '',
    zipCode: '',
    // Operating hours
    openTime: '09:00',
    closeTime: '22:00',
    averageWaitTime: '30',
  });

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>
  ) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    setError('');
  };

  const passwordRequirements = [
    { label: 'At least 8 characters', met: formData.password.length >= 8 },
    { label: 'Contains a number', met: /\d/.test(formData.password) },
    { label: 'Contains uppercase', met: /[A-Z]/.test(formData.password) },
    { label: 'Contains lowercase', met: /[a-z]/.test(formData.password) },
  ];

  const isPasswordValid = passwordRequirements.every((req) => req.met);
  const doPasswordsMatch =
    formData.password === formData.confirmPassword && formData.confirmPassword !== '';

  const validateStep = (currentStep: Step): boolean => {
    switch (currentStep) {
      case 'account':
        if (!formData.name || !formData.email || !formData.phone) {
          setError('Please fill in all fields');
          return false;
        }
        if (!isPasswordValid) {
          setError('Please meet all password requirements');
          return false;
        }
        if (!doPasswordsMatch) {
          setError('Passwords do not match');
          return false;
        }
        return true;
      case 'restaurant':
        if (!formData.restaurantName || !formData.cuisineType) {
          setError('Please fill in all required fields');
          return false;
        }
        return true;
      case 'details':
        if (!formData.address || !formData.city || !formData.state || !formData.zipCode) {
          setError('Please fill in all address fields');
          return false;
        }
        return true;
      default:
        return true;
    }
  };

  const handleNext = () => {
    if (!validateStep(step)) return;

    if (step === 'account') setStep('restaurant');
    else if (step === 'restaurant') setStep('details');
  };

  const handleBack = () => {
    if (step === 'restaurant') setStep('account');
    else if (step === 'details') setStep('restaurant');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validateStep(step)) return;

    setIsLoading(true);

    try {
      const response = await authService.registerRestaurant({
        // Owner details
        name: formData.name,
        email: formData.email,
        phone: formData.phone,
        password: formData.password,
        // Restaurant details
        restaurantName: formData.restaurantName,
        description: formData.description,
        cuisineType: formData.cuisineType,
        address: `${formData.address}, ${formData.city}, ${formData.state} ${formData.zipCode}`,
        openTime: formData.openTime,
        closeTime: formData.closeTime,
        averageWaitTime: parseInt(formData.averageWaitTime),
      });
      setAuth(response.user, response.accessToken, response.refreshToken);
      navigate('/restaurant');
    } catch (err: any) {
      setError(err.response?.data?.message || 'Registration failed. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  const cuisineTypes = [
    'Italian',
    'Chinese',
    'Indian',
    'Mexican',
    'Japanese',
    'Thai',
    'American',
    'French',
    'Mediterranean',
    'Korean',
    'Vietnamese',
    'Other',
  ];

  const steps = [
    { id: 'account', label: 'Account' },
    { id: 'restaurant', label: 'Restaurant' },
    { id: 'details', label: 'Details' },
  ];

  const currentStepIndex = steps.findIndex((s) => s.id === step);

  return (
    <div className="min-h-screen bg-gradient-to-b from-secondary-50 to-white flex flex-col">
      {/* Header */}
      <header className="p-4">
        <Link to="/" className="flex items-center gap-2 w-fit">
          <div className="w-10 h-10 bg-primary rounded-xl flex items-center justify-center">
            <span className="text-white font-bold text-xl">Q</span>
          </div>
          <span className="font-heading font-bold text-xl text-neutral-900">
            QueueDine
          </span>
        </Link>
      </header>

      {/* Main Content */}
      <main className="flex-1 flex items-center justify-center p-4 py-8">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3 }}
          className="w-full max-w-lg"
        >
          <Card className="shadow-lg">
            <CardContent className="p-8">
              <div className="text-center mb-8">
                <h1 className="text-2xl font-heading font-bold text-neutral-900 mb-2">
                  Register Your Restaurant
                </h1>
                <p className="text-neutral-600">
                  Join QueueDine to manage your queue efficiently
                </p>
              </div>

              {/* Progress Steps */}
              <div className="flex items-center justify-center mb-8">
                {steps.map((s, index) => (
                  <div key={s.id} className="flex items-center">
                    <div
                      className={`w-10 h-10 rounded-full flex items-center justify-center font-medium transition-colors ${
                        index <= currentStepIndex
                          ? 'bg-primary text-white'
                          : 'bg-neutral-100 text-neutral-400'
                      }`}
                    >
                      {index < currentStepIndex ? (
                        <Check className="w-5 h-5" />
                      ) : (
                        index + 1
                      )}
                    </div>
                    {index < steps.length - 1 && (
                      <div
                        className={`w-12 h-1 mx-2 rounded transition-colors ${
                          index < currentStepIndex ? 'bg-primary' : 'bg-neutral-100'
                        }`}
                      />
                    )}
                  </div>
                ))}
              </div>

              {error && (
                <motion.div
                  initial={{ opacity: 0, y: -10 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="mb-6 p-4 bg-error/10 border border-error/20 rounded-xl flex items-center gap-3 text-error"
                >
                  <AlertCircle className="w-5 h-5 flex-shrink-0" />
                  <p className="text-sm">{error}</p>
                </motion.div>
              )}

              <form onSubmit={handleSubmit}>
                <AnimatePresence mode="wait">
                  {/* Step 1: Account Details */}
                  {step === 'account' && (
                    <motion.div
                      key="account"
                      initial={{ opacity: 0, x: 20 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, x: -20 }}
                      className="space-y-5"
                    >
                      <Input
                        label="Your Full Name"
                        type="text"
                        name="name"
                        placeholder="Enter your full name"
                        value={formData.name}
                        onChange={handleChange}
                        leftIcon={<User className="w-5 h-5" />}
                        required
                      />

                      <Input
                        label="Email"
                        type="email"
                        name="email"
                        placeholder="Enter your email"
                        value={formData.email}
                        onChange={handleChange}
                        leftIcon={<Mail className="w-5 h-5" />}
                        required
                      />

                      <Input
                        label="Phone Number"
                        type="tel"
                        name="phone"
                        placeholder="Enter your phone number"
                        value={formData.phone}
                        onChange={handleChange}
                        leftIcon={<Phone className="w-5 h-5" />}
                        required
                      />

                      <div>
                        <Input
                          label="Password"
                          type={showPassword ? 'text' : 'password'}
                          name="password"
                          placeholder="Create a password"
                          value={formData.password}
                          onChange={handleChange}
                          leftIcon={<Lock className="w-5 h-5" />}
                          rightIcon={
                            <button
                              type="button"
                              onClick={() => setShowPassword(!showPassword)}
                              className="text-neutral-400 hover:text-neutral-600"
                            >
                              {showPassword ? (
                                <EyeOff className="w-5 h-5" />
                              ) : (
                                <Eye className="w-5 h-5" />
                              )}
                            </button>
                          }
                          required
                        />
                        {formData.password && (
                          <motion.div
                            initial={{ opacity: 0, height: 0 }}
                            animate={{ opacity: 1, height: 'auto' }}
                            className="mt-3 grid grid-cols-2 gap-2"
                          >
                            {passwordRequirements.map((req, index) => (
                              <div
                                key={index}
                                className={`flex items-center gap-2 text-xs ${
                                  req.met ? 'text-success' : 'text-neutral-400'
                                }`}
                              >
                                <Check className={`w-3 h-3 ${req.met ? 'opacity-100' : 'opacity-50'}`} />
                                {req.label}
                              </div>
                            ))}
                          </motion.div>
                        )}
                      </div>

                      <Input
                        label="Confirm Password"
                        type={showPassword ? 'text' : 'password'}
                        name="confirmPassword"
                        placeholder="Confirm your password"
                        value={formData.confirmPassword}
                        onChange={handleChange}
                        leftIcon={<Lock className="w-5 h-5" />}
                        error={
                          formData.confirmPassword && !doPasswordsMatch
                            ? 'Passwords do not match'
                            : undefined
                        }
                        required
                      />
                    </motion.div>
                  )}

                  {/* Step 2: Restaurant Details */}
                  {step === 'restaurant' && (
                    <motion.div
                      key="restaurant"
                      initial={{ opacity: 0, x: 20 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, x: -20 }}
                      className="space-y-5"
                    >
                      <Input
                        label="Restaurant Name"
                        type="text"
                        name="restaurantName"
                        placeholder="Enter restaurant name"
                        value={formData.restaurantName}
                        onChange={handleChange}
                        leftIcon={<Building2 className="w-5 h-5" />}
                        required
                      />

                      <div>
                        <label className="block text-sm font-medium text-neutral-700 mb-2">
                          Cuisine Type
                        </label>
                        <select
                          name="cuisineType"
                          value={formData.cuisineType}
                          onChange={handleChange}
                          className="w-full px-4 py-3 bg-white border border-neutral-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent transition-all"
                          required
                        >
                          <option value="">Select cuisine type</option>
                          {cuisineTypes.map((cuisine) => (
                            <option key={cuisine} value={cuisine}>
                              {cuisine}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label className="block text-sm font-medium text-neutral-700 mb-2">
                          Description
                        </label>
                        <textarea
                          name="description"
                          value={formData.description}
                          onChange={handleChange}
                          placeholder="Describe your restaurant..."
                          rows={3}
                          className="w-full px-4 py-3 bg-white border border-neutral-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent transition-all resize-none"
                        />
                      </div>

                      <div className="grid grid-cols-2 gap-4">
                        <div>
                          <label className="block text-sm font-medium text-neutral-700 mb-2">
                            Opening Time
                          </label>
                          <div className="relative">
                            <Clock className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-neutral-400" />
                            <input
                              type="time"
                              name="openTime"
                              value={formData.openTime}
                              onChange={handleChange}
                              className="w-full pl-12 pr-4 py-3 bg-white border border-neutral-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent"
                            />
                          </div>
                        </div>
                        <div>
                          <label className="block text-sm font-medium text-neutral-700 mb-2">
                            Closing Time
                          </label>
                          <div className="relative">
                            <Clock className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-neutral-400" />
                            <input
                              type="time"
                              name="closeTime"
                              value={formData.closeTime}
                              onChange={handleChange}
                              className="w-full pl-12 pr-4 py-3 bg-white border border-neutral-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent"
                            />
                          </div>
                        </div>
                      </div>
                    </motion.div>
                  )}

                  {/* Step 3: Address Details */}
                  {step === 'details' && (
                    <motion.div
                      key="details"
                      initial={{ opacity: 0, x: 20 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, x: -20 }}
                      className="space-y-5"
                    >
                      <Input
                        label="Street Address"
                        type="text"
                        name="address"
                        placeholder="Enter street address"
                        value={formData.address}
                        onChange={handleChange}
                        leftIcon={<MapPin className="w-5 h-5" />}
                        required
                      />

                      <div className="grid grid-cols-2 gap-4">
                        <Input
                          label="City"
                          type="text"
                          name="city"
                          placeholder="City"
                          value={formData.city}
                          onChange={handleChange}
                          required
                        />
                        <Input
                          label="State"
                          type="text"
                          name="state"
                          placeholder="State"
                          value={formData.state}
                          onChange={handleChange}
                          required
                        />
                      </div>

                      <Input
                        label="ZIP Code"
                        type="text"
                        name="zipCode"
                        placeholder="ZIP Code"
                        value={formData.zipCode}
                        onChange={handleChange}
                        required
                      />

                      <div>
                        <label className="block text-sm font-medium text-neutral-700 mb-2">
                          Average Wait Time (minutes)
                        </label>
                        <select
                          name="averageWaitTime"
                          value={formData.averageWaitTime}
                          onChange={handleChange}
                          className="w-full px-4 py-3 bg-white border border-neutral-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent"
                        >
                          <option value="15">15 minutes</option>
                          <option value="30">30 minutes</option>
                          <option value="45">45 minutes</option>
                          <option value="60">60 minutes</option>
                          <option value="90">90 minutes</option>
                        </select>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>

                {/* Navigation Buttons */}
                <div className="flex gap-4 mt-8">
                  {step !== 'account' && (
                    <Button
                      type="button"
                      variant="outline"
                      className="flex-1"
                      onClick={handleBack}
                      leftIcon={<ArrowLeft className="w-5 h-5" />}
                    >
                      Back
                    </Button>
                  )}
                  {step !== 'details' ? (
                    <Button
                      type="button"
                      className="flex-1"
                      onClick={handleNext}
                      rightIcon={<ArrowRight className="w-5 h-5" />}
                    >
                      Continue
                    </Button>
                  ) : (
                    <Button
                      type="submit"
                      className="flex-1"
                      isLoading={isLoading}
                    >
                      Register Restaurant
                    </Button>
                  )}
                </div>
              </form>

              <div className="mt-8 text-center">
                <p className="text-neutral-600">
                  Already have an account?{' '}
                  <Link
                    to="/login"
                    className="text-primary hover:text-primary-dark font-medium transition-colors"
                  >
                    Sign in
                  </Link>
                </p>
              </div>
            </CardContent>
          </Card>
        </motion.div>
      </main>
    </div>
  );
}
