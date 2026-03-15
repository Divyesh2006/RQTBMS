import { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Mail, Lock, Eye, EyeOff, AlertCircle, Users } from 'lucide-react';
import { Button, Input, Card, CardContent } from '@/components/ui';
import { useAuthStore } from '@/store/authStore';
import { authService } from '@/services/authService';
import toast from 'react-hot-toast';

export function LoginCustomerPage() {
  const navigate = useNavigate();
  const { isAuthenticated, user, setAuth, logout } = useAuthStore();

  // If already logged in as customer, redirect to dashboard
  useEffect(() => {
    if (isAuthenticated && user?.role === 'CUSTOMER') {
      navigate('/home', { replace: true });
    }
  }, [isAuthenticated, user, navigate]);

  // If logged in as different role, logout automatically
  useEffect(() => {
    if (isAuthenticated && user && user.role !== 'CUSTOMER') {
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
      
      // Only allow customers to login here
      if (response.user.role !== 'CUSTOMER') {
        setError('This login page is for customers only. Please use the appropriate login page.');
        setIsLoading(false);
        return;
      }

      setAuth(response.user, response.accessToken, response.refreshToken);
      toast.success('Welcome back!');
      navigate('/home');
    } catch (err: any) {
      setError(err.response?.data?.message || 'Invalid email or password');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-neutral-50 via-white to-primary-50/30 flex flex-col relative overflow-hidden">
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_15%_0%,rgba(40,48,214,0.08),transparent_40%),radial-gradient(circle_at_85%_90%,rgba(22,217,221,0.08),transparent_35%)] pointer-events-none" />

      {/* Header */}
      <header className="p-4 md:p-6 relative z-10 border-b border-neutral-200/70 bg-white/80 backdrop-blur-xl">
        <Link to="/" className="flex items-center gap-2 w-fit group">
          <div className="w-10 h-10 bg-gradient-to-br from-primary to-primary-700 rounded-xl flex items-center justify-center shadow-glow group-hover:scale-110 transition-transform">
            <span className="text-white font-bold text-lg">Q</span>
          </div>
          <span className="font-heading font-bold text-xl text-neutral-900">
            QueueDine
          </span>
        </Link>
      </header>

      {/* Main Content */}
      <main className="flex-1 flex items-center justify-center p-4 relative z-10">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, type: "spring" }}
          className="w-full max-w-md"
        >
          <Card className="shadow-floating border-neutral-200/80 bg-white/95 backdrop-blur-xl">
            <CardContent className="p-8 md:p-10">
              <div className="text-center mb-8">
                <div className="inline-block mb-4">
                  <div className="w-16 h-16 bg-gradient-to-br from-primary via-primary-600 to-primary-700 rounded-3xl flex items-center justify-center shadow-glow mx-auto">
                    <Users className="w-8 h-8 text-white" />
                  </div>
                </div>
                <h1 className="text-3xl font-heading font-black text-neutral-900 mb-2 tracking-tight">
                  Fine Dining. Without the Wait
                </h1>
                <p className="text-neutral-500 font-medium">
                  Sign in to continue with live queue intelligence and AI dining workflows.
                </p>
              </div>

              {error && (
                <motion.div
                  initial={{ opacity: 0, y: -10 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="mb-6 p-4 bg-gradient-to-r from-red-500/10 to-rose-500/10 border border-red-500/30 rounded-2xl flex items-center gap-3 text-red-600 shadow-lg shadow-red-500/10"
                >
                  <AlertCircle className="w-5 h-5 flex-shrink-0" />
                  <p className="text-sm font-medium">{error}</p>
                </motion.div>
              )}

              <form onSubmit={handleSubmit} className="space-y-6">
                <Input
                  label="Email or Phone"
                  type="text"
                  name="email"
                  placeholder="Enter your email or phone"
                  value={formData.email}
                  onChange={handleChange}
                  leftIcon={<Mail className="w-5 h-5" />}
                  required
                  autoComplete="username"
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

              <div className="mt-8 pt-6 border-t border-neutral-200 text-center">
                <p className="text-neutral-600 font-medium">
                  New to QueueDine?{' '}
                  <Link
                    to="/register"
                    className="text-primary font-bold hover:opacity-80 transition-opacity"
                  >
                    Create Luxury Account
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
