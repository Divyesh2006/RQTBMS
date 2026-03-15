import { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Mail, Eye, EyeOff, AlertCircle, Shield, KeyRound } from 'lucide-react';
import { Button, Input, Card, CardContent } from '@/components/ui';
import { useAuthStore } from '@/store/authStore';
import { authService } from '@/services/authService';
import toast from 'react-hot-toast';

export function LoginAdminPage() {
  const navigate = useNavigate();
  const { isAuthenticated, user, setAuth, logout } = useAuthStore();
  const [authState, setAuthState] = useState<'login' | 'pending' | 'rejected' | 'denied'>('login');

  // If already logged in as admin, redirect to dashboard
  useEffect(() => {
    if (isAuthenticated && user?.role === 'ADMIN') {
      navigate('/admin', { replace: true });
    }
  }, [isAuthenticated, user, navigate]);

  // If logged in as different role, logout automatically
  useEffect(() => {
    if (isAuthenticated && user && user.role !== 'ADMIN') {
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
    setAuthState('pending');

    try {
      const response = await authService.login({ emailOrPhone: formData.email, password: formData.password });
      
      // Only allow admins to login here
      if (response.user.role !== 'ADMIN') {
        setError('This login page is for administrators only. Please use the appropriate login page.');
        setAuthState('denied');
        setIsLoading(false);
        return;
      }

      setAuth(response.user, response.accessToken, response.refreshToken);
      toast.success('Welcome back, Admin!');
      setAuthState('login');
      navigate('/admin');
    } catch (err: any) {
      setError(err.response?.data?.message || 'Invalid email or password');
      setAuthState('rejected');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[radial-gradient(circle_at_10%_20%,rgba(40,48,214,0.08),transparent_40%),linear-gradient(to_bottom,#f6f7fb,#eef2ff)] flex flex-col">
      <header className="p-4 border-b border-neutral-200/70 bg-white/90 backdrop-blur-xl">
        <div className="max-w-[1200px] mx-auto flex items-center justify-between">
          <Link to="/" className="flex items-center gap-2 w-fit">
            <div className="w-10 h-10 bg-primary rounded-xl flex items-center justify-center shadow-glow">
              <span className="text-white font-bold text-lg">Q</span>
            </div>
            <span className="font-heading font-bold text-xl text-primary">QueueDine</span>
          </Link>
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center p-4">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3 }}
          className="w-full max-w-md"
        >
          <Card className="shadow-floating border-neutral-200 overflow-hidden rounded-[1.75rem]">
            <div className="h-1 bg-primary" />
            <CardContent className="p-8">
              <div className="text-center mb-8">
                <div className="w-16 h-16 bg-neutral-100 rounded-full flex items-center justify-center mx-auto mb-4 border border-neutral-200">
                  <Shield className="w-8 h-8 text-primary" />
                </div>
                <h1 className="text-2xl font-heading font-bold text-neutral-900 mb-2">
                  Admin Login
                </h1>
                <p className="text-neutral-600">
                  Authorize your session to manage the QueueDine ecosystem.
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
                  label="Administrator Email"
                  type="email"
                  name="email"
                  placeholder="admin@queuedine.com"
                  value={formData.email}
                  onChange={handleChange}
                  leftIcon={<Mail className="w-5 h-5" />}
                  required
                  autoComplete="email"
                />

                <Input
                  label="Security Credentials"
                  type={showPassword ? 'text' : 'password'}
                  name="password"
                  placeholder="Enter secure password"
                  value={formData.password}
                  onChange={handleChange}
                  leftIcon={<KeyRound className="w-5 h-5" />}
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

                <div className="flex justify-end -mt-3">
                  <button type="button" className="text-xs font-semibold text-primary hover:text-primary-700 transition-colors">
                    Forgot Password?
                  </button>
                </div>

                <Button
                  type="submit"
                  className="w-full h-12"
                  size="lg"
                  isLoading={isLoading}
                >
                  Enter Control Center
                </Button>
              </form>

              <div className="mt-8 pt-6 border-t border-neutral-100 text-center">
                <p className="text-xs uppercase tracking-[0.12em] text-neutral-400 font-semibold">Security Protocol Active</p>
                <p className="text-xs text-neutral-500 mt-2">Unauthorized access to this terminal is strictly prohibited and monitored.</p>
              </div>
            </CardContent>
          </Card>

          <div className="mt-6 flex items-center justify-center gap-2 rounded-full border border-neutral-200 bg-white/85 backdrop-blur-md p-2 shadow-sm">
            {([
              { id: 'login', label: 'login' },
              { id: 'pending', label: 'pending' },
              { id: 'rejected', label: 'rejected' },
              { id: 'denied', label: 'denied' },
            ] as const).map((state) => (
              <span
                key={state.id}
                className={`px-3 py-1.5 rounded-full text-xs font-bold capitalize transition-all ${
                  authState === state.id
                    ? 'bg-primary text-white shadow-[0_10px_20px_-10px_rgba(40,48,214,0.8)]'
                    : 'text-neutral-500'
                }`}
              >
                {state.label}
              </span>
            ))}
          </div>
        </motion.div>
      </main>
    </div>
  );
}
