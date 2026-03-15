import { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Trash2, Plus, Minus, ShoppingBag, ArrowLeft,
  Zap, Shield, ChevronRight, Sparkles, ChefHat,
} from 'lucide-react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { Button } from '@/components/ui';
import { useCartStore } from '@/store/cartStore';
import { customerService } from '@/services/customerService';
import { MenuItem } from '@/types';
import { formatPortionLabel, getDefaultPortion, getPortionPrice } from '@/utils/portionPricing';
import toast from 'react-hot-toast';
import { OrderSuccessModal } from '@/components/customer/OrderSuccessModal';

type PaymentMethod = 'UPI' | 'CARD' | 'CASH';

function buildTimeSlots() {
  const now = new Date();
  return Array.from({ length: 6 }, (_, i) => {
    const d = new Date(now.getTime() + (20 + i * 15) * 60_000);
    const h = d.getHours().toString().padStart(2, '0');
    const m = d.getMinutes().toString().padStart(2, '0');
    const period = d.getHours() >= 12 ? 'PM' : 'AM';
    return { time: `${h}:${m}`, period, isBest: i === 2 };
  });
}

export function CartPage() {
  const navigate = useNavigate();
  const cart = useCartStore();
  const [step, setStep] = useState(1);
  const [selectedSlot, setSelectedSlot] = useState(2);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('CARD');
  const [showSuccess, setShowSuccess] = useState(false);
  const [lastOrderId, setLastOrderId] = useState('');

  const timeSlots = useMemo(buildTimeSlots, []);

  /* Fetch restaurant menu for Perfect Pairings */
  const { data: restaurantData } = useQuery({
    queryKey: ['restaurant-detail', cart.restaurantId],
    queryFn: () => customerService.getRestaurantDetails(cart.restaurantId!),
    enabled: !!cart.restaurantId,
    staleTime: 5 * 60_000,
  });

  const cartItemIds = useMemo(() => new Set(cart.items.map((i) => i.menuItem.id)), [cart.items]);

  const pairings = useMemo<MenuItem[]>(() => {
    const allItems: MenuItem[] =
      restaurantData?.menuCategories?.flatMap((c: any) => (c.items as MenuItem[]) ?? []) ?? [];
    return allItems.filter((item) => !cartItemIds.has(item.id) && item.isAvailable).slice(0, 5);
  }, [restaurantData, cartItemIds]);

  const createOrderMutation = useMutation({
    mutationFn: customerService.createOrder,
    onSuccess: (order: any) => {
      cart.clearCart();
      setLastOrderId(order?.id || order?.data?.id || 'pending');
      setShowSuccess(true);
    },
    onError: (error: any) => {
      toast.error(error?.response?.data?.message || 'Failed to create order');
    },
  });

  /* ── Derived bill values ── */
  const subtotal = cart.getTotalAmount();
  const serviceFee = parseFloat((subtotal * 0.03).toFixed(2));
  const platformFee = 2.0;
  const total = subtotal + serviceFee + platformFee;

  /* ── Empty state ── */
  if (cart.items.length === 0 && !showSuccess) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] gap-4 px-6">
        <div className="w-20 h-20 bg-neutral-100 rounded-full flex items-center justify-center">
          <ShoppingBag className="w-10 h-10 text-neutral-400" />
        </div>
        <h2 className="text-xl font-bold text-neutral-900">Your cart is empty</h2>
        <p className="text-neutral-500 text-sm text-center">Browse restaurants and add items</p>
        <Button onClick={() => navigate('/home')}>Find Restaurants</Button>
      </div>
    );
  }

  const handleNext = () => {
    if (step === 1) { setStep(2); return; }
    if (!cart.restaurantId || cart.items.length === 0) { toast.error('Cart is empty'); return; }
    createOrderMutation.mutate({
      restaurantId: cart.restaurantId,
      orderType: 'PRE_ORDER',
      items: cart.items.map((item) => ({
        menuItemId: item.menuItem.id,
        quantity: item.quantity,
        customizations: item.portionSize
          ? { ...(item.customizations || {}), portionSize: item.portionSize }
          : item.customizations,
        notes: item.notes,
      })),
    });
  };

  return (
    <div className="bg-[#f5f5f8] min-h-screen pb-40">

      {/* ── STICKY HEADER ── */}
      <div className="bg-white sticky top-0 z-30 border-b border-neutral-100 shadow-sm">
        <div className="max-w-lg mx-auto flex items-center justify-between px-4 py-3">
          <button
            onClick={() => (step === 1 ? navigate(-1) : setStep(1))}
            className="w-9 h-9 rounded-full bg-neutral-100 flex items-center justify-center active:scale-95 transition-transform"
          >
            <ArrowLeft className="w-4 h-4 text-neutral-700" />
          </button>
          <div className="text-center">
            <p className="text-sm font-black text-neutral-900 leading-none">Review Order</p>
            <p className="text-[10px] text-neutral-400 font-semibold uppercase tracking-widest mt-0.5">
              {restaurantData?.name ? `${restaurantData.name.toUpperCase()} • SOHO` : 'YOUR ORDER'}
            </p>
          </div>
          <span className="bg-primary text-white text-[11px] font-bold px-3 py-1.5 rounded-full shadow-sm">
            Step {step} of 3
          </span>
        </div>
      </div>

      <div className="max-w-lg mx-auto px-4 pt-4 space-y-4">
        <AnimatePresence mode="wait">

          {/* ══════════════════════════════════════════════ STEP 1 ══ */}
          {step === 1 && (
            <motion.div
              key="step1"
              initial={{ opacity: 0, x: -16 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -16 }}
              transition={{ duration: 0.2 }}
              className="space-y-4"
            >
              {/* Your Selection */}
              <section className="bg-white rounded-2xl overflow-hidden border border-neutral-100 shadow-sm">
                <div className="flex items-center justify-between px-4 py-3 border-b border-neutral-100">
                  <span className="text-sm font-black text-neutral-900">Your Selection</span>
                  <span className="text-xs font-bold bg-neutral-100 text-neutral-600 px-2.5 py-1 rounded-full">
                    {cart.items.length} {cart.items.length === 1 ? 'Item' : 'Items'}
                  </span>
                </div>

                <div className="divide-y divide-neutral-100">
                  {cart.items.map((item) => (
                    <div key={item.id} className="px-4 py-3">
                      {/* Row 1 — thumbnail + name + price */}
                      <div className="flex gap-3 mb-2.5">
                        <div className="w-[60px] h-[60px] rounded-xl overflow-hidden flex-shrink-0 bg-neutral-100">
                          {item.menuItem.imageUrl ? (
                            <img
                              src={item.menuItem.imageUrl}
                              alt={item.menuItem.name}
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <div className="w-full h-full flex items-center justify-center">
                              <ChefHat className="w-6 h-6 text-neutral-300" />
                            </div>
                          )}
                        </div>
                        <div className="flex-1 min-w-0 flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <h3 className="font-bold text-neutral-900 text-sm leading-tight truncate">
                              {item.menuItem.name}
                            </h3>
                            <p className="text-xs text-neutral-400 mt-0.5">
                              {item.portionSize ? `${formatPortionLabel(item.portionSize)} portion` : 'Mains'}
                            </p>
                          </div>
                          <span className="font-black text-neutral-900 text-sm flex-shrink-0">
                            ₹{(item.unitPrice * item.quantity).toFixed(2)}
                          </span>
                        </div>
                      </div>

                      {/* Row 2 — stepper + delete, indented to align with text */}
                      <div className="flex items-center justify-between pl-[72px]">
                        <div className="flex items-center gap-2.5 bg-neutral-50 border border-neutral-200 rounded-full px-2 py-1">
                          <button
                            onClick={() => cart.removeItem(item.menuItem.id, item.portionSize)}
                            className="w-6 h-6 rounded-full flex items-center justify-center text-neutral-600 hover:text-primary transition-colors"
                          >
                            <Minus className="w-3 h-3" />
                          </button>
                          <span className="font-bold text-neutral-900 text-sm w-4 text-center">
                            {item.quantity}
                          </span>
                          <button
                            onClick={() => cart.addItem(item.menuItem, 1, item.notes, item.portionSize)}
                            className="w-6 h-6 rounded-full flex items-center justify-center text-neutral-600 hover:text-primary transition-colors"
                          >
                            <Plus className="w-3 h-3" />
                          </button>
                        </div>
                        <button
                          onClick={() => cart.removeItem(item.menuItem.id, item.portionSize)}
                          className="text-neutral-300 hover:text-red-500 transition-colors p-1"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </section>

              {/* Perfect Pairings */}
              {pairings.length > 0 && (
                <section className="bg-white rounded-2xl overflow-hidden border border-neutral-100 shadow-sm">
                  <div className="flex items-center gap-2 px-4 py-3 border-b border-neutral-100">
                    <Sparkles className="w-4 h-4 text-accent" />
                    <span className="text-sm font-black text-neutral-900">Perfect Pairings</span>
                  </div>
                  <div className="flex gap-4 overflow-x-auto px-4 py-4 no-scrollbar">
                    {pairings.map((item) => {
                      const defaultPortion = getDefaultPortion(item);
                      const displayPrice = getPortionPrice(item, defaultPortion);
                      const portionLabel = defaultPortion ? formatPortionLabel(defaultPortion) : null;

                      return (
                      <div key={item.id} className="flex flex-col items-center gap-1.5 min-w-[90px]">
                        <div className="w-[80px] h-[80px] rounded-xl overflow-hidden bg-neutral-100 flex items-center justify-center flex-shrink-0">
                          {item.imageUrl ? (
                            <img src={item.imageUrl} alt={item.name} className="w-full h-full object-cover" />
                          ) : (
                            <ChefHat className="w-7 h-7 text-neutral-300" />
                          )}
                        </div>
                        <p className="text-xs font-bold text-neutral-900 text-center line-clamp-2 leading-tight w-full">
                          {item.name}
                        </p>
                        <p className="text-xs text-neutral-400">₹{Number(displayPrice).toFixed(2)}</p>
                        {portionLabel && <p className="text-[10px] text-neutral-400 -mt-1">{portionLabel}</p>}
                        <button
                          onClick={() => {
                            cart.addItem(item, 1, undefined, defaultPortion);
                            toast.success(
                              portionLabel ? `${item.name} (${portionLabel}) added!` : `${item.name} added!`
                            );
                          }}
                          className="text-accent text-xs font-bold hover:underline"
                        >
                          Add to Cart
                        </button>
                      </div>
                      );
                    })}
                  </div>
                </section>
              )}
            </motion.div>
          )}

          {/* ══════════════════════════════════════════════ STEP 2 ══ */}
          {step === 2 && (
            <motion.div
              key="step2"
              initial={{ opacity: 0, x: 16 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 16 }}
              transition={{ duration: 0.2 }}
              className="space-y-4"
            >
              {/* AI Timing Recommendation banner */}
              <div className="bg-[#e4f9f9] border border-[#a8e6e6] rounded-2xl p-4 flex gap-3 items-start">
                <div className="w-9 h-9 rounded-full bg-accent flex-shrink-0 flex items-center justify-center shadow-sm">
                  <Zap className="w-4 h-4 text-white" />
                </div>
                <div>
                  <p className="text-xs font-black text-neutral-900 mb-1">AI Timing Recommendation</p>
                  <p className="text-xs text-neutral-600 leading-relaxed">
                    Kitchen load is high. Pre-ordering now with a{' '}
                    <span className="font-bold text-neutral-900">
                      {timeSlots[selectedSlot]?.time} {timeSlots[selectedSlot]?.period}
                    </span>{' '}
                    arrival ensures your meal is served{' '}
                    <span className="font-bold text-accent">immediately upon seating.</span>
                  </p>
                </div>
              </div>

              {/* Arrival Timing */}
              <section className="bg-white rounded-2xl overflow-hidden border border-neutral-100 shadow-sm">
                <div className="flex items-center justify-between px-4 py-3 border-b border-neutral-100">
                  <span className="text-sm font-black text-neutral-900">Arrival Timing</span>
                  <button
                    onClick={() => setSelectedSlot(0)}
                    className="text-xs font-bold text-primary hover:underline"
                  >
                    As Soon As Possible
                  </button>
                </div>
                <div className="flex gap-2 overflow-x-auto px-4 py-3 no-scrollbar">
                  {timeSlots.map((slot, i) => {
                    const active = selectedSlot === i;
                    return (
                      <button
                        key={i}
                        onClick={() => setSelectedSlot(i)}
                        className={`relative min-w-[62px] flex flex-col items-center rounded-2xl px-3 pt-2 pb-2.5 border-2 transition-all flex-shrink-0 ${
                          active
                            ? 'bg-primary border-primary text-white shadow-md'
                            : 'bg-white border-neutral-200 text-neutral-700'
                        }`}
                      >
                        {slot.isBest && (
                          <span className={`text-[9px] font-black uppercase mb-0.5 ${active ? 'text-white/80' : 'text-primary'}`}>
                            Best
                          </span>
                        )}
                        {!slot.isBest && <span className="h-3.5 mb-0.5 block" />}
                        <span className="text-sm font-black leading-none">{slot.time}</span>
                        <span className={`text-[10px] font-semibold mt-0.5 ${active ? 'text-white/70' : 'text-neutral-400'}`}>
                          {slot.period}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </section>

              {/* Payment Method */}
              <section className="bg-white rounded-2xl overflow-hidden border border-neutral-100 shadow-sm">
                <div className="px-4 py-3 border-b border-neutral-100">
                  <span className="text-sm font-black text-neutral-900">Payment Method</span>
                </div>
                <div className="grid grid-cols-2 gap-3 p-4">
                  {(
                    [
                      { method: 'UPI' as PaymentMethod, label: 'UPI', sub: 'Pay via UPI / QR', tagClass: 'bg-green-100 text-green-700' },
                      { method: 'CARD' as PaymentMethod, label: 'CARD', sub: 'Credit / Debit Card', tagClass: 'bg-blue-100 text-blue-700' },
                      { method: 'CASH' as PaymentMethod, label: 'CASH', sub: 'Pay at Counter', tagClass: 'bg-neutral-200 text-neutral-600' },
                    ] as const
                  ).map(({ method, label, sub, tagClass }) => {
                    const selected = paymentMethod === method;
                    return (
                      <button
                        key={method}
                        onClick={() => setPaymentMethod(method)}
                        className={`flex flex-col items-start gap-1.5 rounded-xl px-4 py-3 border-2 transition-all text-left ${
                          selected ? 'border-primary bg-primary/5' : 'border-neutral-200 bg-neutral-50'
                        }`}
                      >
                        <span className={`text-xs font-black uppercase tracking-wide px-1.5 py-0.5 rounded ${tagClass}`}>
                          {label}
                        </span>
                        <span className="text-xs font-semibold text-neutral-700 leading-snug">{sub}</span>
                        <span className={`text-[10px] font-medium ${selected ? 'text-primary' : 'text-neutral-400'}`}>
                          {selected ? '● Selected' : 'Tap to select'}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </section>

              {/* Bill Breakdown */}
              <section className="bg-white rounded-2xl px-4 py-4 space-y-3 border border-neutral-100 shadow-sm">
                <div className="flex justify-between text-sm">
                  <span className="text-neutral-500">Subtotal</span>
                  <span className="font-semibold text-neutral-900">₹{subtotal.toFixed(2)}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-neutral-500">Service Fee</span>
                  <span className="font-semibold text-neutral-900">₹{serviceFee.toFixed(2)}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-neutral-500">Platform Support</span>
                  <span className="font-semibold text-neutral-900">₹{platformFee.toFixed(2)}</span>
                </div>
                <div className="pt-3 border-t border-neutral-200 flex items-center justify-between">
                  <span className="font-black text-neutral-900">Total</span>
                  <span className="font-black text-primary text-base">₹{total.toFixed(2)}</span>
                </div>
              </section>
            </motion.div>
          )}

        </AnimatePresence>
      </div>

      {/* ── STICKY BOTTOM BAR ── */}
      <div className="fixed bottom-0 inset-x-0 bg-white border-t border-neutral-200 z-40 safe-area-bottom">
        <div className="max-w-lg mx-auto px-4 pt-3 pb-5">
          {/* Total row */}
          <div className="flex items-end justify-between mb-3">
            <div>
              <p className="text-[11px] text-neutral-400 font-medium mb-0.5">Total Amount</p>
              <p className="text-2xl font-black text-neutral-900 leading-none">₹{total.toFixed(2)}</p>
            </div>
            <div className="text-right">
              <div className="flex items-center justify-end gap-1 mb-0.5">
                <Shield className="w-3 h-3 text-neutral-400" />
                <span className="text-xs font-semibold text-neutral-500">AI Protected</span>
              </div>
              <p className="text-[10px] text-neutral-400">Prices include tax &amp; service</p>
            </div>
          </div>

          {/* CTA */}
          <button
            onClick={handleNext}
            disabled={createOrderMutation.isPending}
            className="w-full h-12 bg-primary rounded-2xl flex items-center justify-center gap-2 text-white font-black text-base shadow-[0_8px_24px_-8px_rgba(40,48,214,0.55)] active:brightness-90 disabled:opacity-60 transition-all"
          >
            {createOrderMutation.isPending ? (
              'Processing…'
            ) : (
              <>
                Confirm &amp; Pay
                <ChevronRight className="w-5 h-5" />
              </>
            )}
          </button>
        </div>
      </div>

      <OrderSuccessModal
        isOpen={showSuccess}
        onClose={() => { setShowSuccess(false); navigate('/orders'); }}
        orderId={lastOrderId}
      />
    </div>
  );
}
