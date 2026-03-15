import { useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft,
  IndianRupee,
  Percent,
  Receipt,
  Users,
  Wallet,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';

import { Badge, Button, Card, CardContent, CardHeader, CardTitle, Input, Skeleton } from '@/components/ui';
import { restaurantService } from '@/services/restaurantService';
import { useAuthStore } from '@/store/authStore';
import type { Order, Table } from '@/types';
import { formatPortionLabel, isPortionSize } from '@/utils/portionPricing';

const TAX_RATE = 0.05;

export function BillingPage() {
  const user = useAuthStore((state) => state.user);
  const restaurantId = user?.restaurantId;
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [selectedTableId, setSelectedTableId] = useState<string>('');
  const [discountInput, setDiscountInput] = useState('');
  const [discountMode, setDiscountMode] = useState<'amount' | 'percent'>('percent');
  const [selectedTipPercent, setSelectedTipPercent] = useState<number>(12);
  const [customTipAmount, setCustomTipAmount] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<'UPI' | 'CARD' | 'CASH'>('UPI');

  const { data: tables, isLoading: isTablesLoading } = useQuery({
    queryKey: ['tables', restaurantId],
    queryFn: () => restaurantService.getTables(restaurantId!),
    enabled: !!restaurantId,
    refetchInterval: 10000,
  });

  const { data: orders, isLoading: isOrdersLoading } = useQuery({
    queryKey: ['restaurantOrders', restaurantId],
    queryFn: () => restaurantService.getOrders(restaurantId!),
    enabled: !!restaurantId,
    refetchInterval: 10000,
  });

  const generateBillMutation = useMutation({
    mutationFn: (tableId: string) => restaurantService.generateBill(restaurantId!, tableId),
    onSuccess: (response) => {
      queryClient.invalidateQueries({ queryKey: ['tables', restaurantId] });
      queryClient.invalidateQueries({ queryKey: ['restaurantOrders', restaurantId] });
      const total = response?.data?.total ?? 0;
      toast.success(`Bill settled successfully. Total: ₹${Number(total).toFixed(2)}`);
    },
    onError: (error: any) => {
      toast.error(error?.response?.data?.message || 'Unable to settle bill');
    },
  });

  const tableList: Table[] = tables?.data || [];
  const activeTables = useMemo(
    () => tableList.filter((t) => ['OCCUPIED', 'RESERVED'].includes(t.status)),
    [tableList]
  );

  useEffect(() => {
    if (!selectedTableId && activeTables.length > 0) {
      setSelectedTableId(activeTables[0].id);
    }
  }, [activeTables, selectedTableId]);

  const selectedTable = activeTables.find((t) => t.id === selectedTableId) || null;
  const orderList: Order[] = orders?.data || [];
  const selectedOrders = useMemo(
    () => orderList.filter((order) => order.table?.tableNumber && selectedTable && order.table.tableNumber === selectedTable.tableNumber),
    [orderList, selectedTable]
  );

  const lineItems = useMemo(
    () =>
      selectedOrders.flatMap((order) =>
        order.items.map((item) => {
          const portionLabel = isPortionSize(item.customizations?.portionSize)
            ? formatPortionLabel(item.customizations.portionSize)
            : null;

          return {
            id: item.id,
            name: portionLabel
              ? `${item.menuItem?.name || 'Item'} (${portionLabel})`
              : item.menuItem?.name || 'Item',
            qty: item.quantity,
            unitPrice: item.priceAtOrder,
            total: item.quantity * item.priceAtOrder,
          };
        })
      ),
    [selectedOrders]
  );

  const subtotal = lineItems.reduce((sum, item) => sum + item.total, 0);
  const rawDiscount = Number(discountInput) || 0;
  const discount =
    discountMode === 'percent'
      ? Math.min(subtotal, (subtotal * rawDiscount) / 100)
      : Math.min(subtotal, rawDiscount);

  const taxableAmount = Math.max(0, subtotal - discount);
  const gstAmount = taxableAmount * TAX_RATE;

  const tipAmount =
    customTipAmount.trim() !== '' ? Number(customTipAmount) || 0 : (taxableAmount * selectedTipPercent) / 100;

  const grandTotal = taxableAmount + gstAmount + tipAmount;

  const handleSettleBill = () => {
    if (!selectedTableId) {
      toast.error('Select a table first');
      return;
    }
    generateBillMutation.mutate(selectedTableId);
  };

  if (isTablesLoading || isOrdersLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-12 w-72" />
        <div className="grid lg:grid-cols-[1.4fr_1fr] gap-6">
          <Skeleton className="h-[520px] rounded-2xl" />
          <Skeleton className="h-[520px] rounded-2xl" />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4">
        <div>
          <button
            onClick={() => navigate('/manage/tables')}
            className="inline-flex items-center gap-2 text-sm font-semibold text-neutral-500 hover:text-primary transition-colors"
          >
            <ArrowLeft className="w-4 h-4" /> Back to Floor Plan
          </button>
          <h1 className="text-3xl font-heading font-extrabold text-neutral-900 mt-2">Settlement</h1>
          <p className="text-neutral-600 mt-1">Finalize bills for dine-in tables with GST and payment tracking.</p>
        </div>

        <div className="flex items-center gap-3">
          <select
            value={selectedTableId}
            onChange={(e) => setSelectedTableId(e.target.value)}
            className="h-11 px-3 rounded-xl border border-neutral-200 bg-white text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-primary/30"
          >
            {activeTables.length === 0 && <option value="">No active tables</option>}
            {activeTables.map((table) => (
              <option key={table.id} value={table.id}>
                Table {table.tableNumber} • {table.capacity} Guests
              </option>
            ))}
          </select>
          <Badge variant="primary">{selectedTable ? `Table ${selectedTable.tableNumber}` : 'Select table'}</Badge>
        </div>
      </div>

      <div className="grid lg:grid-cols-[1.4fr_1fr] gap-6">
        <Card className="border-neutral-200">
          <CardHeader className="border-b border-neutral-100">
            <CardTitle className="flex items-center gap-2">
              <Receipt className="w-5 h-5 text-primary" />
              Order Details
            </CardTitle>
            <p className="text-sm text-neutral-500">Review items before finalizing payment.</p>
          </CardHeader>
          <CardContent className="p-0">
            <div className="overflow-hidden rounded-b-2xl">
              <div className="grid grid-cols-[1.2fr_90px_90px_90px] gap-2 px-4 py-3 text-xs font-bold text-neutral-500 uppercase tracking-[0.08em] border-b border-neutral-100">
                <span>Item Description</span>
                <span className="text-center">Qty</span>
                <span className="text-right">Unit</span>
                <span className="text-right">Total</span>
              </div>

              {lineItems.length === 0 ? (
                <div className="py-20 text-center text-neutral-500">
                  <p className="font-semibold">No billable items for this table yet.</p>
                  <p className="text-sm mt-1">Take an order from the floor plan or kitchen workflow first.</p>
                </div>
              ) : (
                <div className="divide-y divide-neutral-100">
                  {lineItems.map((item) => (
                    <div key={item.id} className="grid grid-cols-[1.2fr_90px_90px_90px] gap-2 px-4 py-3 text-sm items-center">
                      <p className="font-semibold text-neutral-900 truncate">{item.name}</p>
                      <p className="text-center font-semibold text-neutral-700">{item.qty}</p>
                      <p className="text-right text-neutral-700">₹{item.unitPrice.toFixed(2)}</p>
                      <p className="text-right font-bold text-neutral-900">₹{item.total.toFixed(2)}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </CardContent>
        </Card>

        <div className="space-y-6">
          <Card className="border-neutral-200">
            <CardHeader className="border-b border-neutral-100">
              <CardTitle>Bill Adjustments</CardTitle>
            </CardHeader>
            <CardContent className="space-y-5">
              <div>
                <label className="text-sm font-semibold text-neutral-700 mb-2 block">Apply Discount</label>
                <div className="flex gap-2">
                  <Input
                    value={discountInput}
                    onChange={(e) => setDiscountInput(e.target.value)}
                    placeholder={discountMode === 'percent' ? 'Amount %' : 'Amount in ₹'}
                    leftIcon={discountMode === 'percent' ? <Percent className="w-4 h-4" /> : <IndianRupee className="w-4 h-4" />}
                  />
                  <button
                    onClick={() => setDiscountMode(discountMode === 'percent' ? 'amount' : 'percent')}
                    className="px-4 rounded-xl border border-neutral-200 text-sm font-semibold hover:border-primary hover:text-primary transition-colors"
                  >
                    {discountMode === 'percent' ? '%' : '₹'}
                  </button>
                </div>
              </div>

              <div>
                <label className="text-sm font-semibold text-neutral-700 mb-2 block">Service Charge / Tip</label>
                <div className="grid grid-cols-4 gap-2">
                  {[10, 12, 15, 18].map((tip) => (
                    <button
                      key={tip}
                      onClick={() => {
                        setSelectedTipPercent(tip);
                        setCustomTipAmount('');
                      }}
                      className={`h-9 rounded-xl border text-sm font-bold transition-colors ${
                        selectedTipPercent === tip && customTipAmount.trim() === ''
                          ? 'border-primary bg-primary text-white'
                          : 'border-neutral-200 text-neutral-600 hover:border-primary hover:text-primary'
                      }`}
                    >
                      {tip}%
                    </button>
                  ))}
                </div>
                <div className="mt-2">
                  <Input
                    value={customTipAmount}
                    onChange={(e) => setCustomTipAmount(e.target.value)}
                    placeholder="Custom tip amount"
                    leftIcon={<IndianRupee className="w-4 h-4" />}
                  />
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="border-neutral-200">
            <CardHeader className="border-b border-neutral-100">
              <CardTitle>Payment Summary</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              <div className="flex justify-between text-neutral-600">
                <span>Subtotal</span>
                <span>₹{subtotal.toFixed(2)}</span>
              </div>
              <div className="flex justify-between text-neutral-600">
                <span>Discount</span>
                <span>- ₹{discount.toFixed(2)}</span>
              </div>
              <div className="flex justify-between text-neutral-600">
                <span>GST (5%)</span>
                <span>₹{gstAmount.toFixed(2)}</span>
              </div>
              <div className="flex justify-between text-neutral-600">
                <span>Tip / Service</span>
                <span>₹{tipAmount.toFixed(2)}</span>
              </div>
              <div className="pt-3 border-t border-neutral-200 flex justify-between items-center">
                <span className="text-lg font-bold text-neutral-900">Grand Total</span>
                <span className="text-3xl font-extrabold text-primary">₹{grandTotal.toFixed(2)}</span>
              </div>

              <div className="pt-2">
                <p className="text-xs font-bold uppercase tracking-[0.1em] text-neutral-500 mb-2">Select Payment Method</p>
                <div className="grid grid-cols-3 gap-2">
                  {(['UPI', 'CARD', 'CASH'] as const).map((method) => (
                    <button
                      key={method}
                      onClick={() => setPaymentMethod(method)}
                      className={`h-10 rounded-xl border text-xs font-black tracking-wide transition-colors ${
                        paymentMethod === method
                          ? 'border-primary bg-primary text-white'
                          : 'border-neutral-200 text-neutral-600 hover:border-primary hover:text-primary'
                      }`}
                    >
                      {method}
                    </button>
                  ))}
                </div>
              </div>

              <Button
                fullWidth
                size="lg"
                className="mt-3"
                onClick={handleSettleBill}
                isLoading={generateBillMutation.isPending}
                leftIcon={<Wallet className="w-4 h-4" />}
                disabled={!selectedTableId || lineItems.length === 0}
              >
                Settle Bill & Free Table
              </Button>
            </CardContent>
          </Card>

          <Card className="border-neutral-200 bg-neutral-50">
            <CardContent className="p-4 text-sm text-neutral-600">
              <div className="flex items-center gap-2 font-semibold text-neutral-800 mb-2">
                <Users className="w-4 h-4 text-primary" /> Active Context
              </div>
              <p>
                {selectedTable
                  ? `Table ${selectedTable.tableNumber} • ${selectedTable.capacity} guests • Payment mode: ${paymentMethod}`
                  : 'Select a table to continue settlement.'}
              </p>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
