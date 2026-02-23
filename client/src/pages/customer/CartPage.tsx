import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Trash2, Plus, Minus, ShoppingBag, ArrowLeft, Zap, Clock, CheckCircle } from 'lucide-react';
import { useMutation } from '@tanstack/react-query';
import { Button, Card, CardContent, Badge } from '@/components/ui';
import { useCartStore } from '@/store/cartStore';
import { customerService } from '@/services/customerService';
import toast from 'react-hot-toast';

import { OrderSuccessModal } from '@/components/customer/OrderSuccessModal';

export function CartPage() {
  const navigate = useNavigate();
  const cart = useCartStore();
  const [showSuccess, setShowSuccess] = useState(false);
  const [lastOrderId, setLastOrderId] = useState('');

  const createOrderMutation = useMutation({
    mutationFn: customerService.createOrder,
    onSuccess: (order: any) => {
      cart.clearCart();
      setLastOrderId(order.data?.id || 'pending');
      setShowSuccess(true);
    },
    onError: (error: any) => {
      toast.error(error?.response?.data?.message || 'Failed to create order');
    },
  });

  if (cart.items.length === 0) {
    return (
      <div className="text-center py-12">
        <div className="w-20 h-20 bg-neutral-100 rounded-full flex items-center justify-center mx-auto mb-4">
          <ShoppingBag className="w-10 h-10 text-neutral-400" />
        </div>
        <h2 className="text-xl font-semibold text-neutral-900 mb-2">
          Your cart is empty
        </h2>
        <p className="text-neutral-600 mb-6">
          Browse restaurants and add items to your cart
        </p>
        <Button onClick={() => navigate('/home')}>Find Restaurants</Button>
      </div>
    );
  }

  const handleCheckout = async () => {
    if (!cart.restaurantId || cart.items.length === 0) {
      toast.error('Your cart is empty');
      return;
    }

    createOrderMutation.mutate({
      restaurantId: cart.restaurantId,
      orderType: 'PRE_ORDER',
      items: cart.items.map((item) => ({
        menuItemId: item.menuItem.id,
        quantity: item.quantity,
        customizations: item.customizations,
        notes: item.notes,
      })),
    });
  };

  return (
    <div className="pb-32 max-w-2xl mx-auto px-4">
      {/* Step Indicator */}
      <div className="flex items-center justify-center gap-4 mb-8 pt-4">
        {[
          { icon: ShoppingBag, label: 'Cart' },
          { icon: Clock, label: 'Time' },
          { icon: CheckCircle, label: 'Confirm' }
        ].map((step, i) => (
          <div key={i} className="flex items-center">
            <div className={`w-8 h-8 rounded-full flex items-center justify-center ${i === 0 ? 'bg-primary text-white shadow-lg shadow-primary/20' : 'bg-neutral-100 text-neutral-400'}`}>
              <step.icon className="w-4 h-4" />
            </div>
            {i < 2 && <div className="w-12 h-0.5 bg-neutral-100 mx-2" />}
          </div>
        ))}
      </div>

      {/* Header */}
      <div className="flex items-center gap-4 mb-8">
        <button
          onClick={() => navigate(-1)}
          className="w-12 h-12 rounded-2xl bg-white shadow-xl shadow-neutral-100 flex items-center justify-center hover:bg-neutral-50 transition-all active:scale-95"
        >
          <ArrowLeft className="w-5 h-5 text-neutral-900" />
        </button>
        <div>
          <h1 className="text-3xl font-black text-neutral-900 tracking-tight">
            Checkout
          </h1>
          <p className="text-neutral-500 font-medium">
            Review your AI-timed pre-order
          </p>
        </div>
      </div>

      {/* AI Intelligence Tip */}
      <Card className="mb-8 border-none bg-gradient-to-br from-primary to-primary-dark text-white shadow-xl shadow-primary/20 overflow-hidden relative">
        <div className="absolute top-0 right-0 p-6 opacity-20 rotate-12">
          <Zap className="w-16 h-16" />
        </div>
        <CardContent className="p-6 relative z-10">
          <div className="flex items-center gap-2 mb-2">
            <Zap className="w-4 h-4 text-amber-400 fill-amber-400" />
            <span className="text-xs font-black uppercase tracking-widest text-white/80">AI Efficiency Tip</span>
          </div>
          <p className="text-sm font-medium leading-relaxed">
            Your items will be prepared based on your <span className="text-amber-400 font-bold">Predicted Arrival Time</span>.
            Pre-ordering now saves an estimated <span className="bg-white/20 px-2 py-0.5 rounded-lg">8 mins</span> of kitchen delay!
          </p>
        </CardContent>
      </Card>

      {/* Cart Items */}
      <div className="space-y-4 mb-8">
        {cart.items.map((item, index) => (
          <motion.div
            key={item.menuItem.id}
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: index * 0.1 }}
          >
            <Card className="border-none shadow-sm hover:shadow-md transition-shadow group overflow-hidden">
              <CardContent className="p-4 flex gap-4">
                <div className="w-20 h-20 rounded-2xl overflow-hidden relative flex-shrink-0">
                  {item.menuItem.imageUrl ? (
                    <img
                      src={item.menuItem.imageUrl}
                      alt={item.menuItem.name}
                      className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-500"
                    />
                  ) : (
                    <div className="w-full h-full bg-neutral-100 flex items-center justify-center">
                      <ShoppingBag className="w-6 h-6 text-neutral-300" />
                    </div>
                  )}
                </div>

                <div className="flex-1 min-w-0">
                  <div className="flex items-start justify-between">
                    <h3 className="font-bold text-neutral-900 text-lg leading-tight truncate">
                      {item.menuItem.name}
                    </h3>
                    <button
                      onClick={() => {
                        for (let i = 0; i < item.quantity; i++) {
                          cart.removeItem(item.menuItem.id);
                        }
                      }}
                      className="text-neutral-300 hover:text-red-500 transition-colors p-1"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="flex items-center justify-between mt-4">
                    <p className="font-black text-primary italic">
                      ₹{(item.menuItem.price * item.quantity).toFixed(2)}
                    </p>

                    <div className="flex items-center gap-3 bg-neutral-50 px-2 py-1.5 rounded-xl border border-neutral-100">
                      <button
                        onClick={() => cart.removeItem(item.menuItem.id)}
                        className="w-8 h-8 rounded-lg bg-white shadow-sm flex items-center justify-center text-neutral-600 hover:text-primary transition-colors"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <span className="font-black text-neutral-900 w-4 text-center">
                        {item.quantity}
                      </span>
                      <button
                        onClick={() => cart.addItem(item.menuItem)}
                        className="w-8 h-8 rounded-lg bg-white shadow-sm flex items-center justify-center text-neutral-600 hover:text-primary transition-colors"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          </motion.div>
        ))}
      </div>

      <Button
        variant="ghost"
        className="w-full mb-12 text-neutral-400 font-bold hover:text-primary"
        onClick={() => navigate(`/restaurant/${cart.restaurantId}`)}
      >
        <span className="flex items-center gap-2">
          <Plus className="w-4 h-4" /> Add more items
        </span>
      </Button>

      {/* Order Summary */}
      <div className="bg-neutral-50 rounded-[2.5rem] p-8 space-y-4 mb-8 border border-neutral-100">
        <h3 className="text-lg font-black text-neutral-900 mb-6 uppercase tracking-widest text-center">Receipt Details</h3>
        <div className="flex justify-between text-sm font-medium text-neutral-500">
          <span>Items Subtotal</span>
          <span className="text-neutral-900">₹{cart.getTotalAmount().toFixed(2)}</span>
        </div>
        <div className="flex justify-between text-sm font-medium text-neutral-500">
          <span>AI Convenience Tax (5%)</span>
          <span className="text-neutral-900">₹{(cart.getTotalAmount() * 0.05).toFixed(2)}</span>
        </div>
        <div className="pt-6 border-t border-neutral-200 border-dashed flex justify-between">
          <div>
            <span className="block text-[10px] font-black uppercase text-neutral-400 mb-1">Total Amount</span>
            <span className="text-4xl font-black text-neutral-900 tracking-tighter">
              ₹{(cart.getTotalAmount() * 1.05).toFixed(2)}
            </span>
          </div>
          <div className="text-right flex flex-col justify-end">
            <Badge className="bg-emerald-500 text-white border-none py-1.5 font-bold">
              AI Optimized
            </Badge>
          </div>
        </div>
      </div>

      {/* Checkout Button */}
      <div className="fixed bottom-0 inset-x-0 bg-white/80 backdrop-blur-xl border-t border-neutral-100 p-6 z-40">
        <div className="max-w-2xl mx-auto flex gap-4">
          <Button
            className="flex-1 h-16 rounded-2xl bg-neutral-900 shadow-2xl shadow-neutral-200 active:scale-95 transition-all"
            size="lg"
            onClick={handleCheckout}
            disabled={createOrderMutation.isPending}
          >
            <div className="flex items-center justify-between w-full px-4">
              <span className="font-black text-lg">
                {createOrderMutation.isPending ? 'Syncing...' : 'Place Pre-order'}
              </span>
              <div className="w-px h-6 bg-white/20 mx-4" />
              <Zap className="w-5 h-5 text-amber-400 group-hover:scale-125 transition-transform" />
            </div>
          </Button>
        </div>
      </div>

      {/* Success Modal */}
      <OrderSuccessModal
        isOpen={showSuccess}
        onClose={() => {
          setShowSuccess(false);
          navigate('/orders');
        }}
        orderId={lastOrderId}
      />
    </div>
  );
}
