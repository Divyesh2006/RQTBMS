import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  Activity,
  ArrowRight,
  Globe,
  Lock,
  Shield,
  Sparkles,
  Users,
  Wallet,
} from 'lucide-react';
import { Button } from '@/components/ui';
import { useAuthStore } from '@/store/authStore';

export function AdminPortalLanding() {
  const { user } = useAuthStore();
  const isAdmin = user?.role === 'ADMIN';

  return (
    <div className="min-h-screen bg-[#f4f5fb]">
      <header className="sticky top-0 z-40 border-b border-neutral-200 bg-white/90 backdrop-blur-xl">
        <div className="max-w-[1240px] mx-auto px-4">
          <div className="h-16 flex items-center justify-between">
            <Link to="/" className="flex items-center gap-2">
              <div className="w-9 h-9 rounded-xl bg-primary text-white flex items-center justify-center shadow-glow">
                <Shield className="w-5 h-5" />
              </div>
              <span className="font-heading font-extrabold text-xl text-primary">QueueDine</span>
            </Link>

            <nav className="hidden md:flex items-center gap-8 text-sm font-semibold text-neutral-600">
              <Link to="/" className="hover:text-neutral-900 transition-colors">Solutions</Link>
              <Link to="/partner" className="hover:text-neutral-900 transition-colors">For Restaurants</Link>
              <button className="hover:text-neutral-900 transition-colors">Design System</button>
            </nav>

            <div className="flex items-center gap-2">
              <Link to="/register/restaurant" className="hidden md:block">
                <Button variant="ghost" size="sm">List Your Restaurant</Button>
              </Link>

              {isAdmin ? (
                <Link to="/admin">
                  <Button variant="outline" size="sm">Control Center</Button>
                </Link>
              ) : (
                <Link to="/login/admin">
                  <Button variant="outline" size="sm">Sign In</Button>
                </Link>
              )}

              <Link to={isAdmin ? '/admin' : '/login/admin'}>
                <Button size="sm">Get App</Button>
              </Link>
            </div>
          </div>
        </div>
      </header>

      <main className="px-4 pt-14 pb-16">
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4 }}
          className="max-w-[1240px] mx-auto rounded-[2rem] overflow-hidden border border-neutral-200 bg-white shadow-[0_35px_80px_-45px_rgba(15,23,42,0.35)]"
        >
          <section className="grid lg:grid-cols-[1.05fr_1fr] gap-8 p-8 md:p-12 bg-[radial-gradient(circle_at_15%_10%,rgba(40,48,214,0.08),transparent_40%)]">
            <div className="flex flex-col justify-center">
              <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-neutral-100 border border-neutral-200 text-neutral-700 text-sm font-semibold w-fit">
                <Lock className="w-4 h-4" /> Internal Portal Access
              </div>
              <h1 className="mt-5 text-5xl md:text-6xl font-heading font-extrabold text-neutral-900 leading-[0.94] tracking-tight">
                Master the Art of
                <br />
                <span className="text-primary">
                  Ecosystem Efficiency
                </span>
              </h1>

              <p className="mt-4 max-w-xl text-lg text-neutral-600 leading-relaxed">
                The QueueDine Admin Control Center provides real-time oversight across all partner restaurants,
                advanced moderation workflows, and global AI-driven operational intelligence.
              </p>

              <div className="mt-8 flex flex-wrap gap-3">
                {isAdmin ? (
                  <Link to="/admin">
                    <Button size="lg" rightIcon={<ArrowRight className="w-4 h-4" />}>Access Control Center</Button>
                  </Link>
                ) : (
                  <Link to="/login/admin">
                    <Button size="lg" rightIcon={<ArrowRight className="w-4 h-4" />}>Access Control Center</Button>
                  </Link>
                )}

                <Link to="/partner">
                  <Button size="lg" variant="outline">Partner Onboarding</Button>
                </Link>
              </div>

              <div className="mt-10 grid grid-cols-2 sm:grid-cols-4 gap-3">
                {[
                  { label: 'Trust Score', value: '99.7%', icon: Sparkles },
                  { label: 'Live Venues', value: '12.4K', icon: Globe },
                  { label: 'Queue Ops', value: '4.2L', icon: Users },
                  { label: 'Daily Flow', value: '₹36Cr', icon: Wallet },
                ].map((metric) => (
                  <div key={metric.label} className="rounded-2xl border border-neutral-200 bg-white/80 p-3">
                    <metric.icon className="w-4 h-4 text-primary mb-2" />
                    <p className="text-lg font-extrabold text-neutral-900 leading-none">{metric.value}</p>
                    <p className="text-[10px] uppercase tracking-[0.12em] text-neutral-500 font-semibold mt-1">{metric.label}</p>
                  </div>
                ))}
              </div>
            </div>

            <div className="relative">
              <div className="absolute -inset-5 bg-gradient-to-br from-primary/20 via-accent/10 to-transparent blur-3xl" />
              <div className="relative rounded-[1.75rem] border border-neutral-200 bg-white p-5 shadow-[0_22px_60px_-35px_rgba(15,23,42,0.45)]">
                <div className="flex items-center justify-between mb-4">
                  <div className="w-3 h-3 rounded-full bg-rose-300" />
                  <div className="h-3 w-24 rounded-full bg-neutral-100" />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="rounded-2xl border border-neutral-200 p-4 bg-neutral-50">
                    <Activity className="w-5 h-5 text-primary mb-10" />
                    <div className="h-2 w-16 rounded-full bg-primary/30" />
                  </div>
                  <div className="rounded-2xl border border-neutral-200 p-4 bg-neutral-50">
                    <Globe className="w-5 h-5 text-accent mb-10" />
                    <div className="h-2 w-16 rounded-full bg-accent/40" />
                  </div>
                </div>
                <div className="rounded-2xl border border-neutral-200 p-4 bg-neutral-50 mt-3">
                  <div className="h-2 w-full rounded-full bg-neutral-200 mb-2" />
                  <div className="h-2 w-10/12 rounded-full bg-neutral-100 mb-2" />
                  <div className="h-24 rounded-xl border border-dashed border-primary/25 bg-primary/5" />
                </div>
              </div>
            </div>
          </section>

          <section className="bg-primary text-white px-4 py-5 md:px-10">
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              {[
                { icon: Globe, label: 'Partner Venues', value: '12,480+' },
                { icon: Users, label: 'Live Queues', value: '452,109' },
                { icon: Activity, label: 'Platform Health', value: '99.99%' },
                { icon: Wallet, label: 'Monthly Volume', value: '₹42.5Cr' },
              ].map((item) => (
                <div key={item.label} className="flex items-center gap-3 md:border-r md:border-white/20 md:pr-6 last:md:border-r-0">
                  <div className="w-9 h-9 rounded-full bg-white/10 flex items-center justify-center">
                    <item.icon className="w-4 h-4" />
                  </div>
                  <div>
                    <p className="text-2xl font-extrabold leading-none">{item.value}</p>
                    <p className="text-[11px] uppercase tracking-[0.1em] font-semibold text-white/75 mt-1">{item.label}</p>
                  </div>
                </div>
              ))}
            </div>
          </section>
        </motion.div>

        <div className="max-w-[1240px] mx-auto mt-6 px-2 text-center text-xs text-neutral-500 font-semibold tracking-wide">
          Authorized access only. Every admin action is encrypted and audited.
        </div>
      </main>
    </div>
  );
}
