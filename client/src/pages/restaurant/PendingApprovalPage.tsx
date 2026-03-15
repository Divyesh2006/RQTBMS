import { motion } from 'framer-motion';
import { XCircle, Mail, LogOut, RefreshCw, Sparkles } from 'lucide-react';
import { useAuthStore } from '@/store/authStore';
import { authService } from '@/services/authService';
import { useNavigate } from 'react-router-dom';
import { useState, useEffect } from 'react';
import { useSocket } from '@/hooks/useSocket';

export function PendingApprovalPage() {
  const { user, logout, setAuth, accessToken, refreshToken } = useAuthStore();
  const navigate = useNavigate();
  const [refreshing, setRefreshing] = useState(false);
  const { socket } = useSocket();

  const restaurant = user?.restaurants?.[0];
  // Rejected: explicit rejectionReason exists
  // Pending: waiting for approval (no rejectionReason)
  const isRejected = restaurant?.rejectionReason ? true : false;

  // Socket.IO listener for approval notification
  useEffect(() => {
    if (!restaurant?.id) return;

    const handleApproval = async (data: { restaurantId: string }) => {
      if (data.restaurantId === restaurant.id) {
        // Refresh user data and redirect to dashboard
        try {
          const updated = await authService.getCurrentUser();
          if (accessToken && refreshToken) {
            setAuth(updated as any, accessToken, refreshToken);
            // RestaurantLayout will handle redirect to dashboard
            window.location.reload();
          }
        } catch (error) {
          console.error('Failed to refresh user data:', error);
        }
      }
    };

    socket?.on('restaurant-approved', handleApproval);
    return () => {
      socket?.off('restaurant-approved', handleApproval);
    };
  }, [restaurant?.id, accessToken, refreshToken, setAuth]);

  const handleLogout = async () => {
    try { await authService.logout(); } catch {}
    logout();
    navigate('/login');
  };

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      const updated = await authService.getCurrentUser();
      if (accessToken && refreshToken) {
        setAuth(updated as any, accessToken, refreshToken);
        // If now approved, navigation in RestaurantLayout will redirect automatically
      }
    } catch {}
    finally { setRefreshing(false); }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-indigo-950 via-indigo-900 to-purple-950 flex flex-col relative overflow-hidden">
      {/* Animated Background Orbs */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <motion.div
          animate={{ 
            x: [0, 100, 0],
            y: [0, -50, 0],
            scale: [1, 1.2, 1],
          }}
          transition={{ duration: 20, repeat: Infinity, ease: "linear" }}
          className="absolute top-20 left-20 w-96 h-96 bg-amber-500/10 rounded-full blur-3xl"
        />
        <motion.div
          animate={{ 
            x: [0, -80, 0],
            y: [0, 100, 0],
            scale: [1, 1.3, 1],
          }}
          transition={{ duration: 25, repeat: Infinity, ease: "linear" }}
          className="absolute bottom-20 right-20 w-[32rem] h-[32rem] bg-indigo-500/10 rounded-full blur-3xl"
        />
      </div>

      {/* Header */}
      <header className="bg-white/5 backdrop-blur-xl border-b border-white/10 relative z-10">
        <div className="max-w-2xl mx-auto px-4 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 bg-gradient-to-br from-indigo-500 to-purple-600 rounded-lg flex items-center justify-center shadow-lg shadow-indigo-500/50">
              <span className="text-white font-bold">Q</span>
            </div>
            <span className="font-heading font-bold text-lg text-white">QueueDine</span>
          </div>
          <button
            onClick={handleLogout}
            className="flex items-center gap-2 text-sm text-white/70 hover:text-red-400 transition-colors"
          >
            <LogOut className="w-4 h-4" />
            Logout
          </button>
        </div>
      </header>

      {/* Body */}
      <div className="flex-1 flex items-center justify-center p-4 relative z-10">
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-white/95 backdrop-blur-xl rounded-2xl shadow-2xl shadow-black/20 border border-white/20 w-full max-w-lg p-8 text-center"
        >
          {isRejected ? (
            <>
              <div className="w-16 h-16 bg-red-50 rounded-full flex items-center justify-center mx-auto mb-4 shadow-lg shadow-red-500/20">
                <XCircle className="w-8 h-8 text-red-500" />
              </div>
              <h1 className="text-2xl font-bold text-neutral-900 mb-2">Registration Declined</h1>
              <p className="text-neutral-600 mb-4">
                Your restaurant registration for{' '}
                <span className="font-semibold text-neutral-800">{restaurant?.name}</span> was not approved at this time.
              </p>
              {restaurant?.rejectionReason && (
                <div className="bg-red-50 border border-red-200 rounded-xl p-4 mb-6 text-left">
                  <p className="text-sm font-semibold text-red-700 mb-1">Reason from admin:</p>
                  <p className="text-sm text-red-600">{restaurant.rejectionReason}</p>
                </div>
              )}
              <div className="bg-gradient-to-br from-neutral-50 to-neutral-100 rounded-xl p-4 mb-6 text-left border border-neutral-200">
                <p className="text-sm text-neutral-700 mb-2">
                  We're here to help! If you'd like to discuss this decision or reapply with updated information:
                </p>
                <a
                  href="mailto:support@queuedine.com"
                  className="flex items-center gap-2 text-sm text-indigo-600 font-medium hover:text-indigo-700 transition-colors"
                >
                  <Mail className="w-4 h-4" />
                  support@queuedine.com
                </a>
              </div>
              <button
                onClick={handleLogout}
                className="w-full py-3 rounded-xl bg-gradient-to-r from-neutral-800 to-neutral-900 text-white font-medium hover:from-neutral-700 hover:to-neutral-800 transition-all shadow-lg"
              >
                Back to Login
              </button>
            </>
          ) : (
            <>
              <div className="relative w-16 h-16 mx-auto mb-4">
                <div className="absolute inset-0 bg-gradient-to-br from-amber-400 to-amber-500 rounded-full animate-pulse shadow-xl shadow-amber-500/50" />
                <div className="absolute inset-0 flex items-center justify-center">
                  <Sparkles className="w-8 h-8 text-white" />
                </div>
              </div>
              <h1 className="text-2xl font-bold bg-gradient-to-r from-indigo-600 to-purple-600 bg-clip-text text-transparent mb-2">
                ✨ Under Review
              </h1>
              <p className="text-neutral-700 mb-6 leading-relaxed">
                Excellent! Your restaurant{' '}
                <span className="font-semibold text-amber-600">{restaurant?.name ?? 'registration'}</span>{' '}
                is being reviewed by our team. We'll verify your details and get you started shortly.
              </p>

              <div className="grid grid-cols-1 gap-3 mb-6 text-left">
                {[
                  { step: '1', title: 'Submitted', desc: 'Registration received successfully', icon: '✓', done: true },
                  { step: '2', title: 'Under Review', desc: 'Our team is verifying your details', icon: '⏳', current: true },
                  { step: '3', title: 'Go Live', desc: 'Start managing your restaurant!', icon: '🚀' },
                ].map(({ step, title, desc, current, done, icon }) => (
                  <div
                    key={step}
                    className={`flex items-start gap-3 p-3 rounded-xl transition-all ${
                      current
                        ? 'bg-gradient-to-br from-amber-50 to-amber-100/50 border-2 border-amber-200 shadow-md shadow-amber-500/20'
                        : done
                        ? 'bg-gradient-to-br from-indigo-50 to-indigo-100/50 border border-indigo-200'
                        : 'bg-neutral-50 border border-neutral-200'
                    }`}
                  >
                    <div
                      className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold flex-shrink-0 mt-0.5 shadow-lg ${
                        current
                          ? 'bg-gradient-to-br from-amber-400 to-amber-500 text-white shadow-amber-500/50'
                          : done
                          ? 'bg-gradient-to-br from-indigo-500 to-indigo-600 text-white shadow-indigo-500/50'
                          : 'bg-neutral-200 text-neutral-500'
                      }`}
                    >
                      {icon}
                    </div>
                    <div className="flex-1">
                      <p className={`text-sm font-semibold ${current ? 'text-amber-900' : done ? 'text-indigo-900' : 'text-neutral-700'}`}>
                        {title}
                      </p>
                      <p className={`text-xs ${current ? 'text-amber-700' : done ? 'text-indigo-600' : 'text-neutral-500'}`}>
                        {desc}
                      </p>
                    </div>
                  </div>
                ))}
              </div>

              <div className="bg-gradient-to-br from-indigo-50 to-purple-50 rounded-xl p-4 mb-4 border border-indigo-100">
                <p className="text-xs text-indigo-800 font-medium mb-1">⚡ Quick Approval</p>
                <p className="text-xs text-indigo-600">
                  Most applications are approved within 1–2 business days. You'll receive an email notification instantly when approved.
                </p>
              </div>

              <button
                onClick={handleRefresh}
                disabled={refreshing}
                className="w-full py-3 rounded-xl bg-gradient-to-r from-indigo-600 to-purple-600 text-white font-medium hover:from-indigo-500 hover:to-purple-500 transition-all shadow-lg shadow-indigo-500/50 flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`} />
                {refreshing ? 'Checking status…' : 'Check Status Now'}
              </button>
            </>
          )}
        </motion.div>
      </div>
    </div>
  );
}
