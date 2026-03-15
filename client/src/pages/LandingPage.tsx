import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  Calendar,
  Clock3,
  Sparkles,
  Store,
  Utensils,
  Zap,
  MapPin,
} from 'lucide-react';
import { Button } from '@/components/ui';
import { useAuthStore } from '@/store/authStore';

export function LandingPage() {
  const { user } = useAuthStore();
  const isCustomer = user?.role === 'CUSTOMER';

  return (
    <div className="min-h-screen bg-white relative overflow-hidden">
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_20%_0%,rgba(40,48,214,0.08),transparent_45%),radial-gradient(circle_at_80%_40%,rgba(22,217,221,0.08),transparent_40%)] pointer-events-none" />

      <header className="sticky top-0 z-50 bg-white/85 backdrop-blur-xl border-b border-neutral-200/90">
        <div className="max-w-[1240px] mx-auto px-4 h-16 flex items-center justify-between">
          <Link to="/" className="flex items-center gap-2">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-primary to-primary-700 text-white flex items-center justify-center shadow-glow font-bold">Q</div>
            <span className="font-heading text-xl font-bold text-neutral-900">QueueDine</span>
          </Link>

          <nav className="hidden md:flex items-center gap-8 text-sm font-semibold text-neutral-600">
            <button className="hover:text-neutral-900 transition-colors">Solutions</button>
            <Link to="/partner" className="hover:text-neutral-900 transition-colors">For Restaurants</Link>
            <button className="hover:text-neutral-900 transition-colors">Design System</button>
          </nav>

          <div className="flex items-center gap-2">
            <Link to="/register/restaurant" className="hidden md:block">
              <Button variant="ghost" size="sm">List Your Restaurant</Button>
            </Link>
            <Link to={isCustomer ? '/home' : '/login/customer'}>
              <Button variant="outline" size="sm">Sign In</Button>
            </Link>
            <Link to={isCustomer ? '/home' : '/register'}>
              <Button size="sm">Get App</Button>
            </Link>
          </div>
        </div>
      </header>

      <section className="relative z-10 px-4 pt-16 pb-20">
        <div className="max-w-[1080px] mx-auto text-center">
          <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.45 }}>
            <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full border border-primary-100 bg-primary-50 text-primary text-sm font-semibold mb-8">
              <Sparkles className="w-4 h-4" /> Introducing QueueDine 2.0 with Smart ETA
            </div>

            <h1 className="text-5xl md:text-7xl font-heading font-extrabold tracking-tight text-neutral-900 leading-[0.95]">
              Don&apos;t Wait in Line,
              <br />
              <span className="text-gradient-premium italic">Dine with Intelligence.</span>
            </h1>

            <p className="mt-8 text-lg md:text-2xl text-neutral-600 max-w-3xl mx-auto leading-relaxed">
              Experience the future of dining. QueueDine uses real-time AI to predict wait times,
              manage queues, and secure your table before you even arrive.
            </p>
          </motion.div>

          <motion.div initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, delay: 0.12 }} className="mt-12 max-w-3xl mx-auto">
            <div className="bg-white rounded-2xl border border-neutral-200 shadow-card p-2 flex flex-col md:flex-row gap-2">
              <div className="flex-1 h-14 rounded-xl border border-neutral-200 bg-neutral-50 px-4 flex items-center gap-2 text-neutral-500">
                <MapPin className="w-4 h-4" />
                <span className="text-sm font-semibold">Mumbai, Maharashtra</span>
              </div>
              <div className="flex-1 h-14 rounded-xl border border-neutral-200 bg-neutral-50 px-4 flex items-center text-sm font-semibold text-neutral-400">
                Cuisine or restaurant...
              </div>
              <Link to={isCustomer ? '/home' : '/register'} className="md:w-[210px]">
                <Button size="lg" fullWidth className="h-14">Find Tables</Button>
              </Link>
            </div>
          </motion.div>

          <div className="mt-16 text-xs uppercase tracking-[0.22em] font-bold text-neutral-400">Trusted by leading culinary destinations across India</div>
          <div className="mt-6 flex items-center justify-center gap-8 opacity-45">
            {[1, 2, 3, 4, 5].map((x) => (
              <div key={x} className="w-7 h-7 rounded-full border border-neutral-300" />
            ))}
          </div>
        </div>
      </section>

      <section className="bg-gradient-to-r from-primary via-primary-700 to-primary-600 py-8 px-4 text-white">
        <div className="max-w-[1180px] mx-auto grid grid-cols-2 md:grid-cols-4 gap-6">
          {[
            { value: '12,480+', label: 'Partner Venues', icon: Store },
            { value: '452,109', label: 'Live Queues', icon: Clock3 },
            { value: '99.99%', label: 'Platform Health', icon: Zap },
            { value: '₹42.5Cr', label: 'Monthly Volume', icon: Utensils },
          ].map((item) => (
            <div key={item.label} className="flex items-center gap-3 border-white/20 border-r last:border-r-0 pr-4 last:pr-0">
              <div className="w-9 h-9 rounded-full bg-white/10 flex items-center justify-center">
                <item.icon className="w-4 h-4" />
              </div>
              <div>
                <p className="text-xl font-bold leading-none">{item.value}</p>
                <p className="text-xs uppercase tracking-[0.12em] text-white/75 font-semibold mt-1">{item.label}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="px-4 py-20">
        <div className="max-w-[1180px] mx-auto grid md:grid-cols-3 gap-6">
          {[
            {
              title: 'Live Queue Intelligence',
              desc: 'Predictive ETA, priority balancing, and real-time updates keep guests informed and calm.',
              icon: Clock3,
            },
            {
              title: 'Seamless Pre-Order',
              desc: 'AI-timed pre-orders synchronize with seating events so food arrives at the right moment.',
              icon: Calendar,
            },
            {
              title: 'Operator Command Suite',
              desc: 'Floor planning, queue console, kitchen control, and admin governance in one system.',
              icon: ArrowRight,
            },
          ].map((item, idx) => (
            <motion.div
              key={item.title}
              initial={{ opacity: 0, y: 14 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: idx * 0.06 }}
              className="card card-hover"
            >
              <div className="w-12 h-12 rounded-2xl bg-primary-50 text-primary flex items-center justify-center mb-5">
                <item.icon className="w-5 h-5" />
              </div>
              <h3 className="text-xl font-heading font-bold text-neutral-900 mb-2">{item.title}</h3>
              <p className="text-neutral-600 leading-relaxed">{item.desc}</p>
            </motion.div>
          ))}
        </div>
      </section>

      <footer className="border-t border-neutral-200 bg-white py-10 px-4">
        <div className="max-w-[1180px] mx-auto flex flex-col md:flex-row items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-primary to-primary-700 text-white flex items-center justify-center font-bold">Q</div>
            <span className="font-heading font-bold text-neutral-900">QueueDine</span>
          </div>
          <p className="text-sm text-neutral-500">© {new Date().getFullYear()} QueueDine. All rights reserved.</p>
        </div>
      </footer>
    </div>
  );
}
