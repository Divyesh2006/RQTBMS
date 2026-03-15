import { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { User, Mail, Lock, Phone, Eye, EyeOff, AlertCircle, Check } from 'lucide-react';
import { Button, Input, Card, CardContent } from '@/components/ui';
import { useAuthStore } from '@/store/authStore';
import { authService } from '@/services/authService';

export function RegisterCustomerPage() {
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
    name: '',
    email: '',
    phone: '',
    password: '',
    confirmPassword: '',
  });
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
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
  const doPasswordsMatch = formData.password === formData.confirmPassword && formData.confirmPassword !== '';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!isPasswordValid) {
      setError('Please meet all password requirements');
      return;
    }

    if (!doPasswordsMatch) {
      setError('Passwords do not match');
      return;
    }

    setIsLoading(true);

    try {
      const response = await authService.registerCustomer({
        fullName: formData.name,
        email: formData.email,
        phone: formData.phone,
        password: formData.password,
      });
      setAuth(response.user, response.accessToken, response.refreshToken);
      navigate('/home');
    } catch (err: any) {
      setError(err.response?.data?.message || 'Registration failed. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-premium flex flex-col relative overflow-hidden">
      {/* Animated Background Elements */}
      <div className="absolute top-0 right-0 w-96 h-96 bg-accent/20 rounded-full blur-3xl animate-float" />
      <div className="absolute bottom-0 left-0 w-96 h-96 bg-primary/20 rounded-full blur-3xl" style={{ animationDelay: '2s' }} />
      
      {/* Header */}
      <header className="p-4 md:p-6 relative z-10">
        <Link to="/" className="flex items-center gap-2 w-fit group">
          <div className="w-10 h-10 bg-gradient-to-br from-primary to-primary-700 rounded-2xl flex items-center justify-center shadow-glow group-hover:scale-110 transition-transform">
            <span className="text-white font-bold text-xl">Q</span>
          </div>
          <span className="font-heading font-bold text-xl text-white drop-shadow-lg">
            QueueDine
          </span>
        </Link>
      </header>

      {/* Main Content */}
      <main className="flex-1 flex items-center justify-center p-4 py-8 relative z-10">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, type: "spring" }}
          className="w-full max-w-md"
        >
          <Card className="shadow-2xl shadow-primary/20 border-white/20 bg-white/95 backdrop-blur-xl hover-glow">
            <CardContent className="p-8 md:p-10">
              <div className="text-center mb-8">
                <div className="inline-block mb-4">
                  <div className="w-16 h-16 bg-gradient-to-br from-primary via-primary-600 to-purple-600 rounded-3xl flex items-center justify-center shadow-glow mx-auto">
                    <User className="w-8 h-8 text-white" />
                  </div>
                </div>
                <h1 className="text-3xl font-heading font-black text-neutral-900 mb-2 tracking-tight">
                  Create Account
                </h1>
                <p className="text-neutral-600 font-medium">
                  Join QueueDine to <span className="text-gradient-gold font-bold">skip the wait</span>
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

              <form onSubmit={handleSubmit} className="space-y-5">
                <Input
                  label="Full Name"
                  type="text"
                  name="name"
                  placeholder="Enter your full name"
                  value={formData.name}
                  onChange={handleChange}
                  leftIcon={<User className="w-5 h-5" />}
                  required
                  autoComplete="name"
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
                  autoComplete="email"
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
                  autoComplete="tel"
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
                    autoComplete="new-password"
                  />
                  {formData.password && (
                    <motion.div
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: 'auto' }}
                      className="mt-3 space-y-2"
                    >
                      {passwordRequirements.map((req, index) => (
                        <div
                          key={index}
                          className={`flex items-center gap-2 text-sm ${
                            req.met ? 'text-success' : 'text-neutral-400'
                          }`}
                        >
                          <Check className={`w-4 h-4 ${req.met ? 'opacity-100' : 'opacity-50'}`} />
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
                  autoComplete="new-password"
                />

                <div className="pt-2">
                  <Button
                    type="submit"
                    className="w-full bg-gradient-to-r from-primary via-primary-600 to-purple-600 hover:shadow-glow-lg transition-all duration-300 font-black tracking-wide"
                    size="lg"
                    isLoading={isLoading}
                    disabled={!isPasswordValid || !doPasswordsMatch}
                  >
                    Create Account
                  </Button>
                </div>
              </form>

              <div className="mt-8 pt-6 border-t border-neutral-200 text-center">
                <p className="text-neutral-600 font-medium">
                  Already have an account?{' '}
                  <Link
                    to="/login/customer"
                    className="text-gradient-premium font-bold hover:opacity-80 transition-opacity"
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
