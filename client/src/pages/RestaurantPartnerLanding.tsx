import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Store, TrendingUp, Users, BarChart3, ArrowRight, Clock, Calendar, ShoppingBag } from 'lucide-react';
import { Button } from '@/components/ui';
import { useAuthStore } from '@/store/authStore';

export function RestaurantPartnerLanding() {
  const { user } = useAuthStore();

  // Check if user is restaurant staff
  const isRestaurantUser = user && ['RESTAURANT_OWNER', 'MANAGER', 'KITCHEN_STAFF'].includes(user.role);

  return (
    <div className="min-h-screen bg-white relative overflow-hidden">
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_12%_0%,rgba(40,48,214,0.08),transparent_38%),radial-gradient(circle_at_90%_72%,rgba(22,217,221,0.09),transparent_42%)] pointer-events-none" />

      {/* Header */}
      <header className="fixed top-0 left-0 right-0 z-50 bg-white/85 backdrop-blur-xl border-b border-neutral-200/80">
        <div className="container mx-auto px-4">
          <div className="flex items-center justify-between h-16">
            <div className="flex items-center gap-2">
              <div className="w-10 h-10 bg-gradient-to-br from-primary to-primary-700 rounded-xl flex items-center justify-center shadow-glow">
                <Store className="w-6 h-6 text-white" />
              </div>
              <span className="font-heading font-bold text-xl text-neutral-900">
                QueueDine for Business
              </span>
            </div>
            <div className="flex items-center gap-4">
              {isRestaurantUser ? (
                <Link to="/manage">
                  <Button className="bg-primary hover:bg-primary-700">Go to Dashboard</Button>
                </Link>
              ) : (
                <>
                  <Link to="/login/restaurant">
                    <Button variant="outline">Sign In</Button>
                  </Link>
                  <Link to="/register/restaurant">
                    <Button className="bg-primary hover:bg-primary-700">Register Outlet</Button>
                  </Link>
                </>
              )}
            </div>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="pt-32 pb-20 px-4 relative z-10">
        <div className="container mx-auto text-center">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
          >
            <div className="inline-block mb-4 px-4 py-2 bg-primary-50 text-primary rounded-full text-sm font-semibold border border-primary-100">
              Built for Indian Restaurant Teams
            </div>
            <h1 className="text-4xl md:text-6xl font-heading font-bold text-neutral-900 mb-6">
              Scale Service Faster
              <br />
              <span className="text-primary">With AI Queue Operations</span>
            </h1>
            <p className="text-lg md:text-xl text-neutral-600 max-w-2xl mx-auto mb-8">
              From high-footfall metros to fast-growing tier-2 cities, QueueDine helps you
              reduce wait times, improve covers per table, and deliver a premium guest journey.
            </p>
            <div className="flex flex-col sm:flex-row gap-4 justify-center">
              {isRestaurantUser ? (
                <Link to="/manage">
                  <Button size="lg" className="bg-primary hover:bg-primary-700" rightIcon={<ArrowRight className="w-5 h-5" />}>
                    Go to Dashboard
                  </Button>
                </Link>
              ) : (
                <>
                  <Link to="/register/restaurant">
                    <Button size="lg" className="bg-primary hover:bg-primary-700" rightIcon={<ArrowRight className="w-5 h-5" />}>
                      Start Partner Onboarding
                    </Button>
                  </Link>
                  <Link to="/login/restaurant">
                    <Button size="lg" variant="outline" className="border-primary text-primary hover:bg-primary-50">
                      Open Restaurant Console
                    </Button>
                  </Link>
                </>
              )}
            </div>
          </motion.div>

          {/* Stats */}
          <motion.div
            initial={{ opacity: 0, y: 40 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.2 }}
            className="mt-16 grid grid-cols-2 md:grid-cols-4 gap-8 max-w-4xl mx-auto"
          >
            <div className="text-center">
              <div className="text-3xl md:text-4xl font-bold text-primary mb-2">38%</div>
              <p className="text-neutral-600">Faster Table Turnover</p>
            </div>
            <div className="text-center">
              <div className="text-3xl md:text-4xl font-bold text-primary mb-2">91%</div>
              <p className="text-neutral-600">Guest Satisfaction</p>
            </div>
            <div className="text-center">
              <div className="text-3xl md:text-4xl font-bold text-primary mb-2">24%</div>
              <p className="text-neutral-600">Higher Revenue per Cover</p>
            </div>
            <div className="text-center">
              <div className="text-3xl md:text-4xl font-bold text-primary mb-2">24x7</div>
              <p className="text-neutral-600">Live Queue Visibility</p>
            </div>
          </motion.div>
        </div>
      </section>

      {/* Features Section */}
      <section className="py-20 bg-neutral-50/90">
        <div className="container mx-auto px-4">
          <div className="text-center mb-16">
            <h2 className="text-3xl md:text-4xl font-heading font-bold text-neutral-900 mb-4">
              Everything You Need to Run Service Smoothly
            </h2>
            <p className="text-neutral-600 max-w-2xl mx-auto">
              Comprehensive tools for floor control, kitchen coordination, and guest communication.
            </p>
          </div>

          <div className="grid md:grid-cols-3 gap-8">
            {/* Feature 1 */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              className="bg-white rounded-2xl p-8 shadow-soft"
            >
              <div className="w-14 h-14 bg-primary-100 rounded-xl flex items-center justify-center mb-6">
                <Users className="w-7 h-7 text-primary" />
              </div>
              <h3 className="text-xl font-semibold text-neutral-900 mb-3">
                Smart Queue Management
              </h3>
              <p className="text-neutral-600">
                AI wait-time predictions, automated customer nudges, and real-time
                queue balancing to keep lobby congestion under control.
              </p>
            </motion.div>

            {/* Feature 2 */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: 0.1 }}
              className="bg-white rounded-2xl p-8 shadow-soft"
            >
              <div className="w-14 h-14 bg-accent-100 rounded-xl flex items-center justify-center mb-6">
                <BarChart3 className="w-7 h-7 text-accent" />
              </div>
              <h3 className="text-xl font-semibold text-neutral-900 mb-3">
                Advanced Analytics
              </h3>
              <p className="text-neutral-600">
                Track peak hour trends, table dwell time, and conversion from walk-ins
                to seated guests with live operational dashboards.
              </p>
            </motion.div>

            {/* Feature 3 */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: 0.2 }}
              className="bg-white rounded-2xl p-8 shadow-soft"
            >
              <div className="w-14 h-14 bg-secondary-100 rounded-xl flex items-center justify-center mb-6">
                <TrendingUp className="w-7 h-7 text-secondary" />
              </div>
              <h3 className="text-xl font-semibold text-neutral-900 mb-3">
                Boost Revenue
              </h3>
              <p className="text-neutral-600">
                Accept pre-orders, manage reservations, and optimize table assignment
                to increase throughput without compromising service quality.
              </p>
            </motion.div>

            {/* Feature 4 */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: 0.3 }}
              className="bg-white rounded-2xl p-8 shadow-soft"
            >
              <div className="w-14 h-14 bg-primary-100 rounded-xl flex items-center justify-center mb-6">
                <Calendar className="w-7 h-7 text-primary" />
              </div>
              <h3 className="text-xl font-semibold text-neutral-900 mb-3">
                Table & Booking Management
              </h3>
              <p className="text-neutral-600">
                Visual floor maps, live table states, and automated booking slot controls
                for cleaner handoffs between host and floor teams.
              </p>
            </motion.div>

            {/* Feature 5 */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: 0.4 }}
              className="bg-white rounded-2xl p-8 shadow-soft"
            >
              <div className="w-14 h-14 bg-accent-100 rounded-xl flex items-center justify-center mb-6">
                <ShoppingBag className="w-7 h-7 text-accent" />
              </div>
              <h3 className="text-xl font-semibold text-neutral-900 mb-3">
                Kitchen Display System
              </h3>
              <p className="text-neutral-600">
                Streamline ticket flow with live kitchen status, prep sequencing, and
                transparent communication between kitchen and service staff.
              </p>
            </motion.div>

            {/* Feature 6 */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: 0.5 }}
              className="bg-white rounded-2xl p-8 shadow-soft"
            >
              <div className="w-14 h-14 bg-secondary-100 rounded-xl flex items-center justify-center mb-6">
                <Clock className="w-7 h-7 text-secondary" />
              </div>
              <h3 className="text-xl font-semibold text-neutral-900 mb-3">
                Staff Management
              </h3>
              <p className="text-neutral-600">
                Use role-based controls and structured workflows so host, manager, and
                kitchen teams collaborate without operational confusion.
              </p>
            </motion.div>
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="py-20">
        <div className="container mx-auto px-4">
          <div className="bg-gradient-to-r from-primary to-primary-700 rounded-3xl p-8 md:p-16 text-center text-white">
            <h2 className="text-3xl md:text-4xl font-heading font-bold mb-4">
              Ready to Modernize Your Restaurant Ops?
            </h2>
            <p className="text-white/90 max-w-2xl mx-auto mb-8">
              Join leading brands already using QueueDine to improve seating efficiency,
              reduce wait uncertainty, and unlock better service consistency.
            </p>
            <div className="flex flex-col sm:flex-row gap-4 justify-center">
              {isRestaurantUser ? (
                <Link to="/manage">
                  <Button
                    size="lg"
                    className="bg-white text-primary hover:bg-neutral-100"
                  >
                    Go to Dashboard
                  </Button>
                </Link>
              ) : (
                <Link to="/register/restaurant">
                  <Button
                    size="lg"
                    className="bg-white text-primary hover:bg-neutral-100"
                  >
                    Start Partnership
                  </Button>
                </Link>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="bg-neutral-900 text-white py-12">
        <div className="container mx-auto px-4">
          <div className="flex flex-col md:flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-2">
              <div className="w-10 h-10 bg-primary rounded-xl flex items-center justify-center">
                <Store className="w-6 h-6 text-white" />
              </div>
              <span className="font-heading font-bold text-xl">QueueDine for Business</span>
            </div>
            <p className="text-neutral-400">
              © {new Date().getFullYear()} QueueDine. All rights reserved.
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
}
