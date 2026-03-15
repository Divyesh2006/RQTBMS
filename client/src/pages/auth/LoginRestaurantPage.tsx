import { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Mail, Lock, Eye, EyeOff, AlertCircle, Store } from 'lucide-react';
import { Button, Input, Card, CardContent } from '@/components/ui';
import { useAuthStore } from '@/store/authStore';
import { authService } from '@/services/authService';
import toast from 'react-hot-toast';

export function LoginRestaurantPage() {
  const navigate = useNavigate();
  const { isAuthenticated, user, setAuth, logout } = useAuthStore();

  // If already logged in as restaurant staff, redirect to dashboard
  useEffect(() => {
    const restaurantRoles = ['RESTAURANT_OWNER', 'MANAGER', 'KITCHEN_STAFF'];
    if (isAuthenticated && user && restaurantRoles.includes(user.role)) {
      navigate('/manage', { replace: true });
    }
  }, [isAuthenticated, user, navigate]);

  // If logged in as different role, logout automatically
  useEffect(() => {
    const restaurantRoles = ['RESTAURANT_OWNER', 'MANAGER', 'KITCHEN_STAFF'];
    if (isAuthenticated && user && !restaurantRoles.includes(user.role)) {
      logout();
    }
  }, [isAuthenticated, user, logout]);
  
  const [formData, setFormData] = useState({
    email: '',
    password: '',
  });
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    setError('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setIsLoading(true);

    try {
      const response = await authService.login({ emailOrPhone: formData.email, password: formData.password });
      
      // Only allow restaurant staff to login here
      const allowedRoles = ['RESTAURANT_OWNER', 'MANAGER', 'KITCHEN_STAFF'];
      if (!allowedRoles.includes(response.user.role)) {
        setError('This login page is for restaurant staff only. Please use the appropriate login page.');
        setIsLoading(false);
        return;
      }

      // Check if restaurant is approved
      if (response.user.restaurants && response.user.restaurants.length > 0) {
        const restaurant = response.user.restaurants[0];
        if (!restaurant.isApproved) {
          setError('Your restaurant is pending admin approval. You will receive an email once approved.');
          setIsLoading(false);
          return;
        }
      }

      setAuth(response.user, response.accessToken, response.refreshToken);
      toast.success('Welcome back!');
      navigate('/manage');
    } catch (err: any) {
      setError(err.response?.data?.message || 'Invalid email or password');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-neutral-50 via-white to-primary-50/30 flex flex-col">
      {/* Header */}
      <header className="p-4 border-b border-neutral-200/70 bg-white/80 backdrop-blur-xl">
        <Link to="/" className="flex items-center gap-2 w-fit">
          <div className="w-10 h-10 bg-gradient-to-br from-primary to-primary-700 rounded-xl flex items-center justify-center shadow-glow">
            <span className="text-white font-bold text-lg">Q</span>
          </div>
          <span className="font-heading font-bold text-xl text-neutral-900">
            QueueDine
          </span>
        </Link>
      </header>

      {/* Main Content */}
      <main className="flex-1 flex items-center justify-center p-4">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3 }}
          className="w-full max-w-md"
        >
          <Card className="shadow-floating border-neutral-200/80">
            <CardContent className="p-8">
              <div className="text-center mb-8">
                <div className="w-16 h-16 bg-primary-50 rounded-full flex items-center justify-center mx-auto mb-4 border border-primary-100">
                  <Store className="w-8 h-8 text-primary" />
                </div>
                <h1 className="text-2xl font-heading font-bold text-neutral-900 mb-2">
                  Restaurant Login
                </h1>
                <p className="text-neutral-600">
                  Sign in to manage your restaurant
                </p>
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

              <form onSubmit={handleSubmit} className="space-y-6">
                <Input
                  label="Email"
                  type="email"
                  name="email"
                  placeholder="Enter your email"
                  value={formData.email}
                  onChange={handleChange}
                  leftIcon={<Mail className="w-5 h-5" />}
                  required
                  autoComplete="email"
                />

                <Input
                  label="Password"
                  type={showPassword ? 'text' : 'password'}
                  name="password"
                  placeholder="Enter your password"
                  value={formData.password}
                  onChange={handleChange}
                  leftIcon={<Lock className="w-5 h-5" />}
                  rightIcon={
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="text-neutral-400 hover:text-neutral-600 transition-colors"
                    >
                      {showPassword ? (
                        <EyeOff className="w-5 h-5" />
                      ) : (
                        <Eye className="w-5 h-5" />
                      )}
                    </button>
                  }
                  required
                  autoComplete="current-password"
                />

                <Button
                  type="submit"
                  className="w-full"
                  size="lg"
                  isLoading={isLoading}
                >
                  Sign In
                </Button>
              </form>

              <div className="mt-8 text-center">
                <p className="text-neutral-600">
                  Don't have an account?{' '}
                  <Link
                    to="/register/restaurant"
                    className="text-primary hover:text-primary-dark font-medium transition-colors"
                  >
                    Register your restaurant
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
