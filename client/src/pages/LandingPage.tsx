import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Utensils, Clock, Calendar, ShoppingBag, Star, ArrowRight } from 'lucide-react';
import { Button } from '@/components/ui';

export function LandingPage() {
  return (
    <div className="min-h-screen bg-white">
      {/* Header */}
      <header className="fixed top-0 left-0 right-0 z-50 bg-white/80 backdrop-blur-md border-b border-neutral-100">
        <div className="container mx-auto px-4">
          <div className="flex items-center justify-between h-16">
            <div className="flex items-center gap-2">
              <div className="w-10 h-10 bg-primary rounded-xl flex items-center justify-center">
                <span className="text-white font-bold text-xl">Q</span>
              </div>
              <span className="font-heading font-bold text-xl text-neutral-900">
                QueueDine
              </span>
            </div>
            <div className="flex items-center gap-4">
              <Link
                to="/login"
                className="text-neutral-600 hover:text-primary transition-colors"
              >
                Login
              </Link>
              <Link to="/register">
                <Button>Get Started</Button>
              </Link>
            </div>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="pt-32 pb-20 px-4">
        <div className="container mx-auto text-center">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
          >
            <h1 className="text-4xl md:text-6xl font-heading font-bold text-neutral-900 mb-6">
              Skip the Wait,
              <br />
              <span className="text-primary">Enjoy Your Meal</span>
            </h1>
            <p className="text-lg md:text-xl text-neutral-600 max-w-2xl mx-auto mb-8">
              Real-time queue management and table booking for restaurants. 
              Pre-order your food and get notified when your table is ready.
            </p>
            <div className="flex flex-col sm:flex-row gap-4 justify-center">
              <Link to="/register">
                <Button size="lg" rightIcon={<ArrowRight className="w-5 h-5" />}>
                  Find Restaurants
                </Button>
              </Link>
              <Link to="/register/restaurant">
                <Button size="lg" variant="outline">
                  Register Your Restaurant
                </Button>
              </Link>
            </div>
          </motion.div>

          {/* Hero Image/Illustration */}
          <motion.div
            initial={{ opacity: 0, y: 40 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.2 }}
            className="mt-16"
          >
            <div className="bg-gradient-to-b from-primary-50 to-white rounded-3xl p-8 max-w-4xl mx-auto">
              <div className="bg-white rounded-2xl shadow-xl p-4 md:p-8">
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4 md:gap-8">
                  <div className="text-center p-4">
                    <div className="w-16 h-16 bg-primary-100 rounded-2xl flex items-center justify-center mx-auto mb-4">
                      <Utensils className="w-8 h-8 text-primary" />
                    </div>
                    <p className="font-semibold text-neutral-900">Browse Menus</p>
                    <p className="text-sm text-neutral-500 mt-1">
                      View menus and prices
                    </p>
                  </div>
                  <div className="text-center p-4">
                    <div className="w-16 h-16 bg-secondary-100 rounded-2xl flex items-center justify-center mx-auto mb-4">
                      <Clock className="w-8 h-8 text-secondary" />
                    </div>
                    <p className="font-semibold text-neutral-900">Join Queue</p>
                    <p className="text-sm text-neutral-500 mt-1">
                      Real-time updates
                    </p>
                  </div>
                  <div className="text-center p-4">
                    <div className="w-16 h-16 bg-success/10 rounded-2xl flex items-center justify-center mx-auto mb-4">
                      <Calendar className="w-8 h-8 text-success" />
                    </div>
                    <p className="font-semibold text-neutral-900">Book Tables</p>
                    <p className="text-sm text-neutral-500 mt-1">
                      Reserve in advance
                    </p>
                  </div>
                  <div className="text-center p-4">
                    <div className="w-16 h-16 bg-warning/10 rounded-2xl flex items-center justify-center mx-auto mb-4">
                      <ShoppingBag className="w-8 h-8 text-warning" />
                    </div>
                    <p className="font-semibold text-neutral-900">Pre-Order</p>
                    <p className="text-sm text-neutral-500 mt-1">
                      Food ready when you arrive
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </motion.div>
        </div>
      </section>

      {/* Features Section */}
      <section className="py-20 bg-neutral-50">
        <div className="container mx-auto px-4">
          <div className="text-center mb-16">
            <h2 className="text-3xl md:text-4xl font-heading font-bold text-neutral-900 mb-4">
              Why Choose QueueDine?
            </h2>
            <p className="text-neutral-600 max-w-2xl mx-auto">
              Transform your dining experience with our smart queue and booking system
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
                <Clock className="w-7 h-7 text-primary" />
              </div>
              <h3 className="text-xl font-semibold text-neutral-900 mb-3">
                Real-Time Updates
              </h3>
              <p className="text-neutral-600">
                Get instant notifications about your queue position and table
                availability. No more guessing or waiting in line.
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
              <div className="w-14 h-14 bg-secondary-100 rounded-xl flex items-center justify-center mb-6">
                <Calendar className="w-7 h-7 text-secondary" />
              </div>
              <h3 className="text-xl font-semibold text-neutral-900 mb-3">
                Easy Booking
              </h3>
              <p className="text-neutral-600">
                Reserve your table in advance and see real-time floor plans.
                Choose your preferred seating and time slot.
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
              <div className="w-14 h-14 bg-success/10 rounded-xl flex items-center justify-center mb-6">
                <ShoppingBag className="w-7 h-7 text-success" />
              </div>
              <h3 className="text-xl font-semibold text-neutral-900 mb-3">
                Pre-Order Food
              </h3>
              <p className="text-neutral-600">
                Order your food while waiting in queue or before your reservation.
                Your meal will be ready when you arrive.
              </p>
            </motion.div>
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="py-20">
        <div className="container mx-auto px-4">
          <div className="bg-gradient-to-r from-primary to-primary-dark rounded-3xl p-8 md:p-16 text-center text-white">
            <h2 className="text-3xl md:text-4xl font-heading font-bold mb-4">
              Ready to Transform Your Dining Experience?
            </h2>
            <p className="text-white/80 max-w-2xl mx-auto mb-8">
              Join thousands of happy diners who save time and enjoy seamless
              restaurant experiences with QueueDine.
            </p>
            <div className="flex flex-col sm:flex-row gap-4 justify-center">
              <Link to="/register">
                <Button
                  size="lg"
                  className="bg-white text-primary hover:bg-neutral-100"
                >
                  Get Started Free
                </Button>
              </Link>
              <Link to="/register/restaurant">
                <Button
                  size="lg"
                  variant="outline"
                  className="border-white text-white hover:bg-white/10"
                >
                  For Restaurants
                </Button>
              </Link>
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
                <span className="text-white font-bold text-xl">Q</span>
              </div>
              <span className="font-heading font-bold text-xl">QueueDine</span>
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
