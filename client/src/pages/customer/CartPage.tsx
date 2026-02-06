import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Trash2, Plus, Minus, ShoppingBag, ArrowLeft } from 'lucide-react';
import { useMutation } from '@tanstack/react-query';
import { Button, Card, CardContent } from '@/components/ui';
import { useCartStore } from '@/store/cartStore';
import { customerService } from '@/services/customerService';
import toast from 'react-hot-toast';

export function CartPage() {
  const navigate = useNavigate();
  const cart = useCartStore();

  const createOrderMutation = useMutation({
    mutationFn: customerService.createOrder,
    onSuccess: (order) => {
      cart.clearCart();
      toast.success('Order placed successfully!');
      navigate(`/orders`);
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
    <div className="pb-32">
      {/* Header */}
      <div className="flex items-center gap-4 mb-6">
        <button
          onClick={() => navigate(-1)}
          className="w-10 h-10 rounded-full bg-neutral-100 flex items-center justify-center hover:bg-neutral-200 transition-colors"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <div>
          <h1 className="text-2xl font-heading font-bold text-neutral-900">
            Your Cart
          </h1>
          <p className="text-neutral-600 text-sm">
            {cart.getTotalItems()} items
          </p>
        </div>
      </div>

      {/* Cart Items */}
      <div className="space-y-4 mb-6">
        {cart.items.map((item, index) => (
          <motion.div
            key={item.menuItem.id}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: index * 0.05 }}
          >
            <Card>
              <CardContent className="p-4 flex gap-4">
                {item.menuItem.imageUrl ? (
                  <img
                    src={item.menuItem.imageUrl}
                    alt={item.menuItem.name}
                    className="w-20 h-20 rounded-lg object-cover flex-shrink-0"
                  />
                ) : (
                  <div className="w-20 h-20 rounded-lg bg-neutral-100 flex items-center justify-center flex-shrink-0">
                    <ShoppingBag className="w-8 h-8 text-neutral-300" />
                  </div>
                )}

                <div className="flex-1 min-w-0">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="font-medium text-neutral-900">
                      {item.menuItem.name}
                    </h3>
                    <button
                      onClick={() => {
                        for (let i = 0; i < item.quantity; i++) {
                          cart.removeItem(item.menuItem.id);
                        }
                      }}
                      className="text-neutral-400 hover:text-error transition-colors"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>

                  {item.specialInstructions && (
                    <p className="text-xs text-neutral-500 mt-1">
                      Note: {item.specialInstructions}
                    </p>
                  )}

                  <div className="flex items-center justify-between mt-3">
                    <span className="font-semibold text-primary">
                      ₹{(item.menuItem.price * item.quantity).toFixed(2)}
                    </span>

                    <div className="flex items-center gap-2 bg-neutral-100 rounded-full p-1">
                      <button
                        onClick={() => cart.removeItem(item.menuItem.id)}
                        className="w-7 h-7 rounded-full bg-white text-neutral-600 flex items-center justify-center shadow-sm hover:shadow transition-shadow"
                      >
                        <Minus className="w-4 h-4" />
                      </button>
                      <span className="font-medium w-6 text-center">
                        {item.quantity}
                      </span>
                      <button
                        onClick={() => cart.addItem(item.menuItem, cart.restaurantId!)}
                        className="w-7 h-7 rounded-full bg-primary text-white flex items-center justify-center shadow-sm hover:shadow transition-shadow"
                      >
                        <Plus className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          </motion.div>
        ))}
      </div>

      {/* Add More Items */}
      <Button
        variant="outline"
        className="w-full mb-6"
        onClick={() => navigate(`/restaurant/${cart.restaurantId}`)}
        leftIcon={<Plus className="w-4 h-4" />}
      >
        Add More Items
      </Button>

      {/* Order Summary */}
      <Card className="mb-6">
        <CardContent className="p-4 space-y-3">
          <h3 className="font-medium text-neutral-900">Order Summary</h3>
          <div className="flex justify-between text-sm">
            <span className="text-neutral-600">Subtotal</span>
            <span>₹{cart.getTotalAmount().toFixed(2)}</span>
          </div>
          <div className="flex justify-between text-sm">
            <span className="text-neutral-600">Tax (10%)</span>
            <span>₹{(cart.getTotalAmount() * 0.1).toFixed(2)}</span>
          </div>
          <div className="border-t border-neutral-200 pt-3 flex justify-between font-semibold">
            <span>Total</span>
            <span className="text-primary">
              ₹{(cart.getTotalAmount() * 1.1).toFixed(2)}
            </span>
          </div>
        </CardContent>
      </Card>

      {/* Clear Cart */}
      <button
        onClick={cart.clearCart}
        className="w-full text-center text-sm text-neutral-500 hover:text-error transition-colors"
      >
        Clear Cart
      </button>

      {/* Checkout Button */}
      <div className="fixed bottom-20 md:bottom-0 left-0 right-0 bg-white border-t border-neutral-200 p-4 md:p-6">
        <div className="max-w-lg mx-auto">
          <Button 
            className="w-full" 
            size="lg" 
            onClick={handleCheckout}
            disabled={createOrderMutation.isPending}
          >
            <div className="flex items-center justify-between w-full">
              <span>
                {createOrderMutation.isPending ? 'Placing Order...' : 'Proceed to Checkout'}
              </span>
              <span className="font-bold">
                ₹{(cart.getTotalAmount() * 1.1).toFixed(2)}
              </span>
            </div>
          </Button>
        </div>
      </div>
    </div>
  );
}
