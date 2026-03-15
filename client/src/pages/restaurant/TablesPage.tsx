import { useState, useEffect, useMemo } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Plus,
  Edit2,
  Trash2,
  Users,
  RotateCcw,
  Check,
  Settings,
  Zap,
  Layout,
  ChefHat,
  Timer,
  CheckCircle,
  StickyNote,
  ShoppingBag,
  Search,
  Flame,
  Minus,
  UtensilsCrossed,
  Receipt,
  Sparkles as SparklesIcon,
  X,
} from 'lucide-react';
import {
  Button,
  Card,
  CardContent,
  Modal,
  Input,
  Badge,
  Skeleton,
  GlobalStateOverlay,
} from '@/components/ui';
import { restaurantService } from '@/services/restaurantService';
import { useAuthStore } from '@/store/authStore';
import { useSocket } from '@/hooks/useSocket';
import { cn } from '@/utils/cn';
import {
  formatPortionLabel,
  getAvailablePortions,
  getCartItemId,
  getDefaultPortion,
  getPortionPrice,
  isPortionSize,
} from '@/utils/portionPricing';
import type { PortionSize, Table } from '@/types';
import toast from 'react-hot-toast';

export function TablesPage() {
  const user = useAuthStore((state) => state.user);
  const restaurantId = user?.restaurantId;
  const { socket, on, joinRestaurantManagement } = useSocket();
  const queryClient = useQueryClient();

  const [showAddTable, setShowAddTable] = useState(false);
  const [editingTable, setEditingTable] = useState<Table | null>(null);
  const [newTable, setNewTable] = useState({ number: '', capacity: 2, section: '' });
  const [selectedTableIds, setSelectedTableIds] = useState<string[]>([]);
  const [showNotesModal, setShowNotesModal] = useState<Table | null>(null);
  const [showOrderModal, setShowOrderModal] = useState<Table | null>(null);
  const [isSelectionMode, setIsSelectionMode] = useState(false);
  const [showBillPreviewForTable, setShowBillPreviewForTable] = useState<Table | null>(null);
  const [showManualCustomerModal, setShowManualCustomerModal] = useState<Table | null>(null);
  const [manualCustomerName, setManualCustomerName] = useState('');
  const [manualCustomerPhone, setManualCustomerPhone] = useState('');
  const [manualCustomerPartySize, setManualCustomerPartySize] = useState(2);

  const { data: tables, isLoading } = useQuery({
    queryKey: ['tables', restaurantId],
    queryFn: () => restaurantService.getTables(restaurantId!),
    enabled: !!restaurantId,
  });

  const { data: menu } = useQuery({
    queryKey: ['menu', restaurantId],
    queryFn: () => restaurantService.getMenu(restaurantId!),
    enabled: !!restaurantId,
  });

  const addTableMutation = useMutation({
    mutationFn: (data: { number: string; capacity: number; section?: string }) =>
      restaurantService.addTable(restaurantId!, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['tables', restaurantId] });
      setShowAddTable(false);
      setNewTable({ number: '', capacity: 2, section: '' });
    },
  });

  const updateTableMutation = useMutation({
    mutationFn: ({ tableId, data }: { tableId: string; data: Partial<Table> }) =>
      restaurantService.updateTable(restaurantId!, tableId, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['tables', restaurantId] });
      setEditingTable(null);
    },
  });

  const createManualCustomerMutation = useMutation({
    mutationFn: async ({ name, phone, partySize, tableId }: { name: string; phone: string; partySize: number; tableId: string }) => {
      // Create a walk-in customer record
      const customer = await restaurantService.createWalkInCustomer(restaurantId!, name, phone, partySize, tableId);
      return customer;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['tables', restaurantId] });
      setShowManualCustomerModal(null);
      setManualCustomerName('');
      setManualCustomerPhone('');
      setManualCustomerPartySize(2);
      toast.success(`Customer "${data.customer.fullName}" seated successfully!`);
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.message || 'Failed to seat customer');
    },
  });

  const createOrderMutation = useMutation({
    mutationFn: (data: {
      tableId: string;
      items: {
        menuItemId: string;
        quantity: number;
        customizations?: {
          portionSize?: PortionSize;
          [key: string]: any;
        };
        notes?: string;
      }[];
    }) =>
      restaurantService.createOrder(restaurantId!, data.tableId, data.items),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['tables', restaurantId] });
      queryClient.invalidateQueries({ queryKey: ['orders', restaurantId] });
      queryClient.invalidateQueries({ queryKey: ['orders', variables.tableId] });
      queryClient.invalidateQueries({ queryKey: ['kitchenOrders', restaurantId] });
      setShowOrderModal(null);
      toast.success('Sequence deployed to kitchen!');
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.message || 'Deployment failed. Check permissions.');
    }
  });

  const generateBillMutation = useMutation({
    mutationFn: (tableId: string) => restaurantService.generateBill(restaurantId!, tableId),
    onSuccess: (response) => {
      queryClient.invalidateQueries({ queryKey: ['tables', restaurantId] });
      queryClient.invalidateQueries({ queryKey: ['kitchenOrders', restaurantId] });
      setShowOrderModal(null);
      const total = response.data?.total || 0;
      toast.success(`Bill generated: ₹${total.toFixed(2)}`);
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.message || 'Billing failed. Check permissions.');
    }
  });

  const deleteTableMutation = useMutation({
    mutationFn: (tableId: string) =>
      restaurantService.deleteTable(restaurantId!, tableId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['tables', restaurantId] });
    },
  });

  useEffect(() => {
    if (socket && restaurantId) {
      joinRestaurantManagement(restaurantId);

      const refresh = () => queryClient.invalidateQueries({ queryKey: ['tables', restaurantId] });

      const unsubscribe1 = on('table:status-changed', refresh);
      const unsubscribe2 = on('table:layout-updated', refresh);

      return () => {
        unsubscribe1?.();
        unsubscribe2?.();
      };
    }
  }, [socket, restaurantId, queryClient, on, joinRestaurantManagement]);

  const handleStatusChange = (table: Table, newStatus: Table['status']) => {
    // If setting to OCCUPIED, prompt for customer details
    if (newStatus === 'OCCUPIED' && table.status !== 'OCCUPIED') {
      setShowManualCustomerModal(table);
    } else {
      updateTableMutation.mutate({
        tableId: table.id,
        data: { status: newStatus },
      });
    }
  };

  const tableList = tables?.data || [];
  const sectors = [...new Set(tableList.map((t: Table) => t.section).filter(Boolean))] as string[];

  const nextVacancy = useMemo(() => {
    const occupiedTables = tableList.filter((t: Table) => t.status === 'OCCUPIED' && t.estimatedFreeAt);
    if (occupiedTables.length === 0) return null;

    return occupiedTables.sort((a: Table, b: Table) =>
      new Date(a.estimatedFreeAt!).getTime() - new Date(b.estimatedFreeAt!).getTime()
    )[0];
  }, [tableList]);

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <Skeleton className="h-8 w-48" />
          <Skeleton className="h-10 w-32" />
        </div>
        <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-4">
          {[...Array(12)].map((_, i) => (
            <Skeleton key={i} className="aspect-square rounded-xl" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-8 pb-32">
      {/* Header */}
      <div className="flex items-center justify-between bg-white p-6 rounded-3xl shadow-sm border border-neutral-100">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <Layout className="w-5 h-5 text-primary" />
            <h1 className="text-3xl font-black text-neutral-900 tracking-tight">
              Interactive Floor Plan
            </h1>
          </div>
          <p className="text-neutral-500 font-medium">
            <span className="text-success font-bold">{tableList.filter((t: Table) => t.status === 'AVAILABLE').length}</span> available • AI Tracking enabled
          </p>
        </div>
        <div className="flex gap-2">
          <Button
            variant={isSelectionMode ? "primary" : "outline"}
            onClick={() => {
              setIsSelectionMode(!isSelectionMode);
              setSelectedTableIds([]);
            }}
            className="hidden md:flex"
          >
            {isSelectionMode ? "Cancel Selection" : "Batch Actions"}
          </Button>
          <Button onClick={() => setShowAddTable(true)} leftIcon={<Plus className="w-4 h-4" />} className="shadow-lg shadow-primary/20">
            Add Table
          </Button>
        </div>
      </div>

      {/* Batch Update Bar */}
      <AnimatePresence>
        {isSelectionMode && (
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.95 }}
            className="fixed bottom-10 left-1/2 -translate-x-1/2 z-50 bg-neutral-900 border border-white/10 p-4 rounded-3xl shadow-2xl flex items-center gap-6"
          >
            <div className="flex items-center gap-3 border-r border-white/10 pr-6">
              <div className="w-10 h-10 rounded-2xl bg-primary flex items-center justify-center text-white text-base font-black italic">
                {selectedTableIds.length}
              </div>
              <div>
                <p className="text-xs font-black uppercase tracking-widest text-white/40 leading-none mb-1">Tables</p>
                <p className="text-sm font-bold text-white leading-none">Selected</p>
              </div>
            </div>
            <div className="flex gap-2">
              {(['AVAILABLE', 'OCCUPIED', 'RESERVED', 'CLEANING'] as const).map(status => (
                <Button
                  key={status}
                  size="sm"
                  disabled={selectedTableIds.length === 0}
                  onClick={() => {
                    selectedTableIds.forEach(id => {
                      updateTableMutation.mutate({ tableId: id, data: { status } });
                    });
                    setIsSelectionMode(false);
                    setSelectedTableIds([]);
                  }}
                  className={`text-[10px] font-black uppercase tracking-widest h-10 px-4 ${status === 'AVAILABLE' ? "bg-success hover:bg-success/90" :
                    status === 'OCCUPIED' ? "bg-primary hover:bg-primary/90" :
                      "bg-white/10 hover:bg-white/20 text-white"
                    }`}
                >
                  {status}
                </Button>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* AI Intelligence Stats */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <Card className="border-none shadow-sm bg-neutral-900 text-white overflow-hidden relative">
          <div className="absolute top-0 right-0 p-4 opacity-20">
            <Zap className="w-12 h-12" />
          </div>
          <CardContent className="p-6">
            <p className="text-xs font-bold text-white/50 uppercase tracking-widest mb-1">Next Expected Vacancy</p>
            {nextVacancy ? (
              <>
                <p className="text-3xl font-black mb-1">
                  ~{Math.max(1, Math.round((new Date(nextVacancy.estimatedFreeAt!).getTime() - Date.now()) / 60000))} minutes
                </p>
                <p className="text-xs font-medium text-white/70">
                  Based on Table {nextVacancy.number || nextVacancy.tableNumber} ({nextVacancy.aiCurrentStage || 'Eating'} stage)
                </p>
              </>
            ) : (
              <>
                <p className="text-3xl font-black mb-1">Ready for checkout</p>
                <p className="text-xs font-medium text-white/70">No occupied tables with active AI tracking</p>
              </>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Tables Grid */}
      <div className="space-y-12">
        {sectors.length > 0 ? (
          sectors.map((section) => (
            <div key={section} className="space-y-6">
              <div className="flex items-center gap-4">
                <h2 className="text-xl font-black text-neutral-900">
                  {section}
                </h2>
                <div className="h-0.5 flex-1 bg-neutral-100 rounded-full" />
              </div>
              <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 xl:grid-cols-7 gap-6">
                {tableList
                  .filter((t: Table) => t.section === section)
                  .map((table: Table) => (
                    <TableCard
                      key={table.id}
                      table={table}
                      isSelected={selectedTableIds.includes(table.id)}
                      isSelectionMode={isSelectionMode}
                      onSelect={(id) => {
                        setSelectedTableIds(prev =>
                          prev.includes(id) ? prev.filter(t => t !== id) : [...prev, id]
                        );
                      }}
                      onStatusChange={handleStatusChange}
                      onEdit={setEditingTable}
                      onDelete={(id) => deleteTableMutation.mutate(id)}
                      onShowNotes={() => setShowNotesModal(table)}
                      onOrder={() => setShowOrderModal(table)}
                      onGenerateBill={() => setShowBillPreviewForTable(table)}
                    />
                  ))}
              </div>
            </div>
          ))
        ) : (
          <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 xl:grid-cols-7 gap-6">
            {tableList.map((table: Table) => (
              <TableCard
                key={table.id}
                table={table}
                isSelected={selectedTableIds.includes(table.id)}
                isSelectionMode={isSelectionMode}
                onSelect={(id) => {
                  setSelectedTableIds(prev =>
                    prev.includes(id) ? prev.filter(t => t !== id) : [...prev, id]
                  );
                }}
                onStatusChange={handleStatusChange}
                onEdit={setEditingTable}
                onDelete={(id) => deleteTableMutation.mutate(id)}
                onShowNotes={() => setShowNotesModal(table)}
                onOrder={() => setShowOrderModal(table)}
                onGenerateBill={() => setShowBillPreviewForTable(table)}
              />
            ))}
          </div>
        )}
      </div>

      {tableList.length === 0 && (
        <GlobalStateOverlay
          type="empty"
          title="Design your floor plan"
          message="Add tables to visualize your restaurant and enable AI-powered turnover tracking."
          inline
          className="bg-neutral-50 rounded-[3rem] border-2 border-dashed border-neutral-200 py-20"
        />
      )}

      {/* Add Table Modal */}
      <Modal
        isOpen={showAddTable}
        onClose={() => setShowAddTable(false)}
        title="Add New Table"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            addTableMutation.mutate(newTable);
          }}
          className="space-y-6 p-2"
        >
          <Input
            label="Table Number"
            value={newTable.number}
            onChange={(e) => setNewTable({ ...newTable, number: e.target.value })}
            placeholder="e.g., T1, 15, B2"
            required
            className="h-12 text-lg font-bold rounded-xl"
          />
          <div className="bg-neutral-50 p-4 rounded-2xl border border-neutral-100">
            <label className="block text-xs font-black text-neutral-400 uppercase tracking-widest mb-3">
              Seating Capacity
            </label>
            <div className="flex items-center justify-between">
              <button
                type="button"
                onClick={() => setNewTable({ ...newTable, capacity: Math.max(1, newTable.capacity - 1) })}
                className="w-12 h-12 rounded-xl bg-white border border-neutral-200 shadow-sm flex items-center justify-center font-bold text-xl hover:bg-neutral-50"
              >
                -
              </button>
              <span className="text-4xl font-black w-24 text-center">
                {newTable.capacity}
              </span>
              <button
                type="button"
                onClick={() => setNewTable({ ...newTable, capacity: newTable.capacity + 1 })}
                className="w-12 h-12 rounded-xl bg-white border border-neutral-200 shadow-sm flex items-center justify-center font-bold text-xl hover:bg-neutral-50"
              >
                +
              </button>
            </div>
          </div>
          <Input
            label="Section"
            value={newTable.section}
            onChange={(e) => setNewTable({ ...newTable, section: e.target.value })}
            placeholder="e.g., Main, Terrace, Bar"
            className="h-12 rounded-xl"
          />
          <div className="flex gap-4 pt-4">
            <Button
              type="button"
              variant="ghost"
              className="flex-1 h-12 rounded-xl"
              onClick={() => setShowAddTable(false)}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              className="flex-1 h-12 rounded-xl shadow-lg shadow-primary/20"
              isLoading={addTableMutation.isPending}
            >
              Save Table
            </Button>
          </div>
        </form>
      </Modal>

      {/* Edit Table Modal */}
      <Modal
        isOpen={!!editingTable}
        onClose={() => setEditingTable(null)}
        title="Edit Table"
      >
        {editingTable && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              updateTableMutation.mutate({
                tableId: editingTable.id,
                data: editingTable,
              });
            }}
            className="space-y-6 p-2"
          >
            <Input
              label="Table Number"
              value={editingTable.number}
              onChange={(e) =>
                setEditingTable({ ...editingTable, number: e.target.value })
              }
              required
              className="h-12 text-lg font-bold rounded-xl"
            />
            <div className="bg-neutral-50 p-4 rounded-2xl border border-neutral-100">
              <label className="block text-xs font-black text-neutral-400 uppercase tracking-widest mb-3">
                Seating Capacity
              </label>
              <div className="flex items-center justify-between">
                <button
                  type="button"
                  onClick={() =>
                    setEditingTable({
                      ...editingTable,
                      capacity: Math.max(1, editingTable.capacity - 1),
                    })
                  }
                  className="w-12 h-12 rounded-xl bg-white border border-neutral-200 shadow-sm flex items-center justify-center font-bold text-xl hover:bg-neutral-50"
                >
                  -
                </button>
                <span className="text-4xl font-black w-24 text-center">
                  {editingTable.capacity}
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setEditingTable({
                      ...editingTable,
                      capacity: editingTable.capacity + 1,
                    })
                  }
                  className="w-12 h-12 rounded-xl bg-white border border-neutral-200 shadow-sm flex items-center justify-center font-bold text-xl hover:bg-neutral-50"
                >
                  +
                </button>
              </div>
            </div>
            <Input
              label="Section"
              value={editingTable.section || ''}
              onChange={(e) =>
                setEditingTable({ ...editingTable, section: e.target.value })
              }
              className="h-12 rounded-xl"
            />
            <div className="flex gap-4 pt-4">
              <Button
                type="button"
                variant="ghost"
                className="flex-1 h-12 rounded-xl"
                onClick={() => setEditingTable(null)}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                className="flex-1 h-12 rounded-xl shadow-lg shadow-primary/20"
                isLoading={updateTableMutation.isPending}
              >
                Update Table
              </Button>
            </div>
          </form>
        )}
      </Modal>

      {/* Table Notes Modal */}
      <Modal
        isOpen={!!showNotesModal}
        onClose={() => setShowNotesModal(null)}
        title={showNotesModal ? `Staff Notes - Table ${showNotesModal.number}` : 'Staff Notes'}
      >
        <div className="space-y-4">
          <textarea
            className="w-full h-32 p-4 rounded-2xl bg-neutral-50 border border-neutral-100 focus:outline-none focus:ring-2 focus:ring-primary/20 transition-all text-sm font-medium"
            placeholder="Enter table notes (e.g., VIP, dietary requirements, timing constraints)..."
            value={(showNotesModal as any)?.notes || ''}
            onChange={(e) => setShowNotesModal(prev => prev ? { ...prev, notes: e.target.value } as any : null)}
          />
          <Button
            className="w-full"
            onClick={() => {
              if (showNotesModal) {
                updateTableMutation.mutate({
                  tableId: showNotesModal.id,
                  data: { notes: (showNotesModal as any).notes } as any
                });
                setShowNotesModal(null);
              }
            }}
            isLoading={updateTableMutation.isPending}
          >
            Save Notes
          </Button>
        </div>
      </Modal>

      {/* Order & Billing Modal */}
      {showOrderModal && (
        <OrderModal
          isOpen={!!showOrderModal}
          onClose={() => setShowOrderModal(null)}
          table={showOrderModal}
          menu={(menu as any)?.data || []}
          onSubmit={(items) => createOrderMutation.mutate({ tableId: showOrderModal.id, items })}
          onGenerateBill={() => {
            setShowOrderModal(null);
            // Assuming setShowBillPreviewForTable and restaurantId are defined in the parent component
            // This change requires adding `const [showBillPreviewForTable, setShowBillPreviewForTable] = useState<Table | null>(null);`
            // and `const { restaurantId } = useRestaurant();` or similar in the parent component.
            // For now, I'll assume these are available in the scope where this code is placed.
            setShowBillPreviewForTable(showOrderModal);
          }}
          isSubmitting={createOrderMutation.isPending}
          isBilling={generateBillMutation.isPending}
        />
      )}

      <BillPreviewModal
        isOpen={!!showBillPreviewForTable}
        onClose={() => setShowBillPreviewForTable(null)}
        onConfirm={() => {
          if (showBillPreviewForTable) {
            generateBillMutation.mutate(showBillPreviewForTable.id);
          }
        }}
        table={showBillPreviewForTable}
        restaurantId={restaurantId || ''} // Assuming restaurantId is available
        isGenerating={generateBillMutation.isPending}
      />

      {/* Manual Customer Seating Modal */}
      <Modal
        isOpen={!!showManualCustomerModal}
        onClose={() => {
          setShowManualCustomerModal(null);
          setManualCustomerName('');
          setManualCustomerPhone('');
          setManualCustomerPartySize(2);
        }}
        title={`Walk-in Customer - Table ${showManualCustomerModal?.number || ''}`}
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (showManualCustomerModal) {
              createManualCustomerMutation.mutate({
                name: manualCustomerName,
                phone: manualCustomerPhone,
                partySize: manualCustomerPartySize,
                tableId: showManualCustomerModal.id,
              });
            }
          }}
          className="space-y-6 p-2"
        >
          <div className="bg-primary/5 border border-primary/20 rounded-2xl p-4">
            <p className="text-xs font-bold text-primary mb-1">Walk-in Customer</p>
            <p className="text-xs text-neutral-600 leading-relaxed">
              Enter customer details for manual seating at Table {showManualCustomerModal?.number}.
            </p>
          </div>

          <Input
            label="Customer Name"
            value={manualCustomerName}
            onChange={(e) => setManualCustomerName(e.target.value)}
            placeholder="e.g., John Smith"
            required
            className="h-12 text-base font-semibold rounded-xl"
          />

          <Input
            label="Phone Number"
            value={manualCustomerPhone}
            onChange={(e) => setManualCustomerPhone(e.target.value)}
            placeholder="e.g., +1 234-567-8900"
            type="tel"
            className="h-12 rounded-xl"
          />

          <div className="bg-neutral-50 p-4 rounded-2xl border border-neutral-100">
            <label className="block text-xs font-black text-neutral-400 uppercase tracking-widest mb-3">
              Party Size
            </label>
            <div className="flex items-center justify-between">
              <button
                type="button"
                onClick={() => setManualCustomerPartySize(Math.max(1, manualCustomerPartySize - 1))}
                className="w-12 h-12 rounded-xl bg-white border border-neutral-200 shadow-sm flex items-center justify-center font-bold text-xl hover:bg-neutral-50"
              >
                -
              </button>
              <span className="text-4xl font-black w-24 text-center">
                {manualCustomerPartySize}
              </span>
              <button
                type="button"
                onClick={() => setManualCustomerPartySize(Math.min(showManualCustomerModal?.capacity || 10, manualCustomerPartySize + 1))}
                className="w-12 h-12 rounded-xl bg-white border border-neutral-200 shadow-sm flex items-center justify-center font-bold text-xl hover:bg-neutral-50"
              >
                +
              </button>
            </div>
            {showManualCustomerModal && manualCustomerPartySize > showManualCustomerModal.capacity && (
              <p className="text-xs text-amber-600 font-bold mt-2 text-center">
                ⚠️ Party size exceeds table capacity ({showManualCustomerModal.capacity})
              </p>
            )}
          </div>

          <div className="flex gap-4 pt-4">
            <Button
              type="button"
              variant="ghost"
              className="flex-1 h-12 rounded-xl"
              onClick={() => {
                setShowManualCustomerModal(null);
                setManualCustomerName('');
                setManualCustomerPhone('');
                setManualCustomerPartySize(2);
              }}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              className="flex-1 h-12 rounded-xl shadow-lg shadow-primary/20"
              isLoading={createManualCustomerMutation.isPending}
              disabled={!manualCustomerName || manualCustomerPartySize < 1}
            >
              Seat Customer
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

function OrderModal({
  isOpen,
  onClose,
  table,
  menu,
  onSubmit,
  onGenerateBill,
  isSubmitting,
  isBilling
}: {
  isOpen: boolean;
  onClose: () => void;
  table: Table | null;
  menu: any[];
  onSubmit: (
    items: {
      menuItemId: string;
      quantity: number;
      customizations?: {
        portionSize?: PortionSize;
        [key: string]: any;
      };
      notes?: string;
    }[]
  ) => void;
  onGenerateBill: () => void;
  isSubmitting: boolean;
  isBilling: boolean;
}) {
  const [cart, setCart] = useState<
    Record<
      string,
      {
        id: string;
        menuItemId: string;
        quantity: number;
        portionSize?: PortionSize;
        unitPrice: number;
      }
    >
  >({});
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);

  useEffect(() => {
    setCart({});
    setSearchQuery('');
    setSelectedCategory(null);
  }, [table?.id]);

  const { data: tableOrders } = useQuery({
    queryKey: ['orders', table?.id],
    queryFn: () => restaurantService.getOrders(table!.restaurantId, { tableId: table!.id, status: 'active' }),
    enabled: !!table,
  });

  const addToCart = (item: any, portionSize?: PortionSize) => {
    const lineId = getCartItemId(item.id, portionSize);
    const unitPrice = getPortionPrice(item, portionSize);

    setCart((prev) => {
      const existing = prev[lineId];

      return {
        ...prev,
        [lineId]: existing
          ? { ...existing, quantity: existing.quantity + 1 }
          : {
              id: lineId,
              menuItemId: item.id,
              quantity: 1,
              portionSize,
              unitPrice,
            },
      };
    });
  };

  const removeFromCart = (item: any, portionSize?: PortionSize) => {
    const lineId = getCartItemId(item.id, portionSize);

    setCart((prev) => {
      const existing = prev[lineId];
      if (!existing) {
        return prev;
      }

      if (existing.quantity <= 1) {
        const { [lineId]: _removed, ...rest } = prev;
        return rest;
      }

      return {
        ...prev,
        [lineId]: {
          ...existing,
          quantity: existing.quantity - 1,
        },
      };
    });
  };

  const flattenedItems = menu.flatMap(cat => cat.items.map((item: any) => ({ ...item, categoryName: cat.name, categoryId: cat.id })));

  const filteredItems = flattenedItems.filter(item => {
    const matchesSearch = item.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.categoryName.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesCategory = !selectedCategory || item.categoryId === selectedCategory;
    return matchesSearch && matchesCategory;
  });

  const total = Object.values(cart).reduce((sum, line) => {
    return sum + line.unitPrice * line.quantity;
  }, 0);

  const existingTotal = tableOrders?.data?.reduce((sum: number, order: any) => sum + order.totalAmount, 0) || 0;
  const grandTotal = total + existingTotal;

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      showCloseButton={false}
      className="max-w-6xl w-[95vw] h-[90vh] p-0 overflow-hidden bg-neutral-950 border border-white/10 shadow-[0_0_100px_-20px_rgba(0,0,0,1)] rounded-[2.5rem]"
      contentClassName="h-full p-0"
    >
      <div className="flex h-full flex-col md:flex-row">
        {/* Left Side: Product Selection */}
        <div className="flex-1 flex flex-col min-w-0 bg-[#0A0A0B]">
          {/* Header & Search */}
          <div className="p-8 border-b border-white/5 space-y-6 shrink-0">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-3xl font-black tracking-tighter text-white flex items-center gap-3">
                  <UtensilsCrossed className="w-7 h-7 text-primary" />
                  Table {table?.number} Selection
                </h3>
                <p className="text-[10px] font-black text-white/30 uppercase tracking-[0.2em] mt-1">Live Menu Engine • AI Enhanced</p>
              </div>
              <Button variant="ghost" size="icon" onClick={onClose} className="rounded-full hover:bg-white/5 text-white/40 hover:text-white">
                <X className="w-6 h-6" />
              </Button>
            </div>

            <div className="relative group">
              <Search className="absolute left-5 top-1/2 -translate-y-1/2 w-5 h-5 text-white/20 group-focus-within:text-primary transition-colors" />
              <input
                type="text"
                placeholder="Search flavors, dishes, or categories..."
                className="w-full h-14 bg-white/5 border border-white/10 rounded-2xl pl-14 pr-6 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-primary/50 transition-all placeholder:text-white/20"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>

            <div className="flex gap-2 overflow-x-auto pb-2 custom-scrollbar">
              <button
                onClick={() => setSelectedCategory(null)}
                className={cn(
                  "px-5 py-2.5 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all shrink-0 border",
                  !selectedCategory ? "bg-primary text-white border-primary shadow-lg shadow-primary/20" : "bg-white/5 text-white/40 border-white/10 hover:border-white/20"
                )}
              >
                All items
              </button>
              {menu.map(cat => (
                <button
                  key={cat.id}
                  onClick={() => setSelectedCategory(cat.id)}
                  className={cn(
                    "px-5 py-2.5 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all shrink-0 border",
                    selectedCategory === cat.id ? "bg-primary text-white border-primary shadow-lg shadow-primary/20" : "bg-white/5 text-white/40 border-white/10 hover:border-white/20"
                  )}
                >
                  {cat.name}
                </button>
              ))}
            </div>
          </div>

          {/* Items Grid */}
          <div className="flex-1 min-h-0 overflow-y-auto p-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 custom-scrollbar">
            <AnimatePresence>
              {filteredItems.map((item) => {
                const availablePortions = getAvailablePortions(item);
                const defaultPortion = getDefaultPortion(item);
                const defaultLineId = getCartItemId(item.id, defaultPortion);
                const defaultQuantity = cart[defaultLineId]?.quantity || 0;
                const fromPrice =
                  availablePortions.length > 0
                    ? Math.min(...availablePortions.map((portion) => getPortionPrice(item, portion)))
                    : Number(item.price);

                return (
                  <motion.div
                    key={item.id}
                    layout
                    initial={{ opacity: 0, scale: 0.95 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.95 }}
                    whileHover={{ y: -4 }}
                    className="group relative bg-white/5 border border-white/10 rounded-3xl p-5 hover:border-primary/50 hover:bg-white/[0.07] transition-all flex flex-col gap-4 shadow-xl"
                  >
                    <div className="flex justify-between items-start">
                      <div className="w-16 h-16 bg-white/5 rounded-2xl flex items-center justify-center overflow-hidden border border-white/10">
                        {item.imageUrl ? (
                          <img src={item.imageUrl} className="w-full h-full object-cover" alt={item.name} />
                        ) : (
                          <ChefHat className="w-8 h-8 text-white/10" />
                        )}
                      </div>
                      {item.isPopular && (
                        <Badge className="bg-amber-500/10 text-amber-500 border-amber-500/20 text-[8px] font-black tracking-tighter px-3 py-1">
                          <Flame className="w-3 h-3 mr-1" /> HOT
                        </Badge>
                      )}
                    </div>

                    <div>
                      <h4 className="text-sm font-black text-white group-hover:text-primary transition-colors line-clamp-1">{item.name}</h4>
                      <p className="text-[10px] font-bold uppercase tracking-widest text-white/30 mt-1">{item.categoryName}</p>
                    </div>

                    <div className="mt-auto pt-4 border-t border-white/5 space-y-2">
                      <span className="text-xl font-black text-white tracking-tighter">
                        {availablePortions.length > 0
                          ? `From ₹${fromPrice.toFixed(2)}`
                          : `₹${Number(item.price).toFixed(2)}`}
                      </span>

                      {availablePortions.length > 0 ? (
                        <div className="space-y-1.5">
                          {availablePortions.map((portion) => {
                            const lineId = getCartItemId(item.id, portion);
                            const quantity = cart[lineId]?.quantity || 0;
                            const portionPrice = getPortionPrice(item, portion);

                            return (
                              <div
                                key={`${item.id}-${portion}`}
                                className="flex items-center justify-between gap-2"
                              >
                                <span className="text-[10px] font-bold text-white/70">
                                  {formatPortionLabel(portion)} · ₹{portionPrice.toFixed(2)}
                                </span>
                                <div className="flex items-center gap-1 shrink-0">
                                  {quantity > 0 ? (
                                    <div className="flex items-center gap-2 bg-neutral-900 rounded-2xl border border-white/10 p-1">
                                      <button
                                        onClick={() => removeFromCart(item, portion)}
                                        className="w-7 h-7 flex items-center justify-center rounded-xl hover:bg-white/10 text-white transition-colors"
                                      >
                                        <Minus className="w-3.5 h-3.5" />
                                      </button>
                                      <span className="text-xs font-black w-5 text-center">{quantity}</span>
                                      <button
                                        onClick={() => addToCart(item, portion)}
                                        className="w-7 h-7 flex items-center justify-center rounded-xl bg-primary text-white transition-all shadow-lg shadow-primary/20 active:scale-95"
                                      >
                                        <Plus className="w-3.5 h-3.5" />
                                      </button>
                                    </div>
                                  ) : (
                                    <Button
                                      variant="outline"
                                      size="sm"
                                      onClick={() => addToCart(item, portion)}
                                      className="bg-white/5 border-white/10 hover:bg-primary hover:text-white hover:border-primary rounded-2xl h-9 px-3 text-[10px] font-black uppercase tracking-widest transition-all whitespace-nowrap"
                                    >
                                      <Plus className="w-3 h-3 mr-1" /> ADD
                                    </Button>
                                  )}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      ) : (
                        <div className="flex items-center gap-1 shrink-0 justify-end">
                          {defaultQuantity > 0 ? (
                            <div className="flex items-center gap-2 bg-neutral-900 rounded-2xl border border-white/10 p-1">
                              <button
                                onClick={() => removeFromCart(item, defaultPortion)}
                                className="w-8 h-8 flex items-center justify-center rounded-xl hover:bg-white/10 text-white transition-colors"
                              >
                                <Minus className="w-4 h-4" />
                              </button>
                              <span className="text-sm font-black w-6 text-center">{defaultQuantity}</span>
                              <button
                                onClick={() => addToCart(item, defaultPortion)}
                                className="w-8 h-8 flex items-center justify-center rounded-xl bg-primary text-white transition-all shadow-lg shadow-primary/20 active:scale-95"
                              >
                                <Plus className="w-4 h-4" />
                              </button>
                            </div>
                          ) : (
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => addToCart(item, defaultPortion)}
                              className="bg-white/5 border-white/10 hover:bg-primary hover:text-white hover:border-primary rounded-2xl h-10 px-3 text-[10px] font-black uppercase tracking-widest transition-all whitespace-nowrap"
                            >
                              <Plus className="w-3 h-3 mr-1" /> ADD
                            </Button>
                          )}
                        </div>
                      )}
                    </div>
                  </motion.div>
                );
              })}
            </AnimatePresence>
          </div>
        </div>

        {/* Right Side: Cart Summary */}
        <div className="w-full md:w-[400px] flex flex-col h-full bg-neutral-900 border-l border-white/10 p-6 overflow-hidden">
          <div className="flex items-center gap-3 mb-6 shrink-0">
            <div className="w-12 h-12 bg-primary/10 rounded-[1.25rem] flex items-center justify-center border border-primary/20">
              <ShoppingBag className="w-6 h-6 text-primary" />
            </div>
            <div>
              <h4 className="text-xl font-black text-white tracking-tight">Order Hub</h4>
              <p className="text-[9px] font-black text-white/30 uppercase tracking-[0.2em] mt-0.5">
                {Object.values(cart).reduce((total, line) => total + line.quantity, 0)} New • {tableOrders?.data?.reduce((a: number, b: any) => a + (b.items?.length || 0), 0) || 0} Ordered
              </p>
            </div>
          </div>

          <div className="flex-1 min-h-0 overflow-y-auto space-y-5 custom-scrollbar mb-10 pr-2">
            <AnimatePresence mode="popLayout">
              {Object.values(cart).map((line) => {
                const item = flattenedItems.find((i) => i.id === line.menuItemId);
                const lineTotal = line.unitPrice * line.quantity;
                return (
                  <motion.div
                    key={line.id}
                    layout
                    initial={{ opacity: 0, x: -20 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: 20 }}
                    className="flex items-center gap-4 group py-1"
                  >
                    <div className="w-10 h-10 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center shrink-0 relative overflow-hidden">
                      <span className="text-xs font-black italic text-primary z-10">{line.quantity}x</span>
                      <div className="absolute inset-0 bg-primary/5 group-hover:bg-primary/10 transition-colors" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-black text-white truncate">{item?.name}</p>
                      <p className="text-[9px] font-bold text-white/20 uppercase tracking-widest">
                        {line.portionSize ? `${formatPortionLabel(line.portionSize)} · ` : ''}₹{line.unitPrice.toFixed(2)}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-sm font-black text-white italic">₹{lineTotal.toFixed(2)}</p>
                    </div>
                  </motion.div>
                );
              })}
            </AnimatePresence>
            {Object.keys(cart).length === 0 && (tableOrders?.data?.length || 0) === 0 && (
              <div className="h-full flex flex-col items-center justify-center text-center p-12 space-y-6">
                <div className="w-24 h-24 rounded-full bg-white/5 border border-white/10 flex items-center justify-center opacity-20 animate-pulse">
                  <UtensilsCrossed className="w-10 h-10" />
                </div>
                <p className="font-black uppercase tracking-[0.3em] text-[10px] text-white/20">Awaiting dining sequence</p>
              </div>
            )}

            {tableOrders?.data?.length > 0 && (
              <div className="space-y-4 mt-8">
                <h5 className="text-[10px] font-black uppercase tracking-[0.3em] text-white/20 flex items-center gap-2">
                  Active Sequence
                  <div className="h-px flex-1 bg-white/5" />
                </h5>
                <div className="space-y-3 opacity-60">
                  {tableOrders.data.map((order: any) =>
                    order.items?.map((item: any) => (
                      <div key={item.id} className="flex items-center justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="w-8 h-8 rounded-lg bg-white/5 border border-white/10 flex items-center justify-center text-[10px] font-black text-white/40 shrink-0">
                            {item.quantity}x
                          </div>
                          <span className="text-xs font-bold text-white/60 truncate">
                            {item.menuItem?.name}
                            {isPortionSize(item.customizations?.portionSize)
                              ? ` (${formatPortionLabel(item.customizations.portionSize)})`
                              : ''}
                          </span>
                        </div>
                        <Badge variant="secondary" className="text-[8px] bg-white/5 border-white/10 text-white/40">{order.status}</Badge>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>

          <div className="space-y-8 pt-8 border-t border-white/10 shrink-0">
            <div className="space-y-4">
              <div className="flex justify-between text-[10px] font-black text-white/30 uppercase tracking-[0.2em]">
                <span>Selection Subtotal</span>
                <span>₹{total.toFixed(2)}</span>
              </div>
              <div className="flex justify-between text-[10px] font-black text-amber-500/50 uppercase tracking-[0.2em]">
                <span>Already Ordered</span>
                <span>₹{existingTotal.toFixed(2)}</span>
              </div>
              <div className="flex justify-between items-end pt-2 border-t border-white/5">
                <span className="text-[10px] font-black text-white/50 uppercase tracking-widest">Grand Total</span>
                <div className="text-right">
                  <p className="text-2xl font-black text-white tracking-tighter italic leading-none">₹{grandTotal.toFixed(2)}</p>
                  <p className="text-[7px] font-black text-primary uppercase mt-0.5">Total Table Value</p>
                </div>
              </div>
            </div>

            <div className="space-y-3">
              <Button
                className="w-full h-16 rounded-[1.5rem] bg-primary hover:bg-primary/90 text-white shadow-2xl shadow-primary/30 flex items-center justify-center gap-3 group/send disabled:opacity-50 disabled:grayscale transition-all active:scale-[0.98]"
                onClick={() => {
                  const items = Object.values(cart).map((line) => ({
                    menuItemId: line.menuItemId,
                    quantity: line.quantity,
                    customizations: line.portionSize
                      ? { portionSize: line.portionSize }
                      : undefined,
                  }));
                  onSubmit(items);
                }}
                disabled={Object.keys(cart).length === 0 || isSubmitting}
                isLoading={isSubmitting}
              >
                <ChefHat className="w-6 h-6 group-hover/send:rotate-12 transition-transform" />
                <span className="font-black uppercase tracking-[0.2em] text-xs">Deploy to Kitchen</span>
              </Button>

              <div className="flex items-center gap-3 py-2">
                <div className="h-px bg-white/5 flex-1" />
                <SparklesIcon className="w-3 h-3 text-white/10" />
                <div className="h-px bg-white/5 flex-1" />
              </div>

              <Button
                variant="ghost"
                className="w-full h-12 rounded-xl text-emerald-500 hover:bg-emerald-500/10 hover:text-emerald-400 group/bill border border-white/5 hover:border-emerald-500/30 transition-all font-black"
                onClick={onGenerateBill}
                isLoading={isBilling}
              >
                <div className="flex items-center gap-2">
                  <Receipt className="w-4 h-4 group-hover/bill:scale-110 transition-transform" />
                  <span className="uppercase tracking-[0.15em] text-[9px]">Preview & Finalize</span>
                </div>
              </Button>
            </div>
          </div>
        </div>
      </div>
    </Modal>
  );
}

function BillPreviewModal({
  isOpen,
  onClose,
  onConfirm,
  table,
  restaurantId,
  isGenerating
}: {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void;
  table: Table | null;
  restaurantId: string;
  isGenerating: boolean;
}) {
  const { data: tableOrders } = useQuery({
    queryKey: ['orders', table?.id],
    queryFn: () => restaurantService.getOrders(restaurantId, { tableId: table!.id, status: 'active' }),
    enabled: !!table && isOpen,
  });

  const subtotal = tableOrders?.data?.reduce((sum: number, order: any) => sum + order.totalAmount, 0) || 0;
  const tax = subtotal * 0.05; // 5% GST
  const grandTotal = subtotal + tax;

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Invoice Summary"
      className="max-w-md w-full p-0 overflow-hidden bg-white rounded-3xl"
    >
      <div className="p-8 space-y-6">
        <div className="text-center space-y-1">
          <h3 className="text-2xl font-black tracking-tight text-neutral-900">Table {table?.tableNumber}</h3>
          <p className="text-[10px] font-black text-neutral-400 uppercase tracking-widest">Preview Invoice</p>
        </div>

        <div className="space-y-4 max-h-[40vh] overflow-y-auto pr-2 custom-scrollbar">
          {tableOrders?.data?.map((order: any) => (
            <div key={order.id} className="space-y-2 pb-4 border-b border-neutral-100 last:border-0">
              <div className="flex justify-between items-center">
                <span className="text-[9px] font-black text-neutral-400 uppercase">#{order.orderNumber}</span>
                <Badge variant="default" className="text-[8px] border border-neutral-200 text-neutral-500 bg-transparent">{order.status}</Badge>
              </div>
              {order.items.map((item: any) => (
                <div key={item.id} className="flex justify-between items-center text-sm">
                  <span className="text-neutral-600 font-medium">
                    <span className="text-[10px] font-black mr-2 text-neutral-400">{item.quantity}x</span>
                    {item.menuItem?.name}
                    {isPortionSize(item.customizations?.portionSize)
                      ? ` (${formatPortionLabel(item.customizations.portionSize)})`
                      : ''}
                  </span>
                  <span className="font-bold text-neutral-900">₹{(item.priceAtOrder * item.quantity).toFixed(2)}</span>
                </div>
              ))}
            </div>
          ))}
        </div>

        <div className="pt-6 border-t-2 border-dashed border-neutral-100 space-y-3">
          <div className="flex justify-between text-sm">
            <span className="text-neutral-500 font-medium">Subtotal</span>
            <span className="font-bold text-neutral-900">₹{subtotal.toFixed(2)}</span>
          </div>
          <div className="flex justify-between text-sm">
            <span className="text-neutral-500 font-medium">GST (5%)</span>
            <span className="font-bold text-neutral-900">₹{tax.toFixed(2)}</span>
          </div>
          <div className="flex justify-between items-end pt-2">
            <div>
              <p className="text-[10px] font-black text-neutral-400 uppercase tracking-widest leading-none">Total Payable</p>
              <p className="text-3xl font-black text-emerald-600 tracking-tighter mt-1 italic">₹{grandTotal.toFixed(2)}</p>
            </div>
            <Button
              className="bg-emerald-600 hover:bg-emerald-700 text-white rounded-2xl h-14 px-8 font-black uppercase tracking-widest text-xs shadow-xl shadow-emerald-600/20"
              onClick={onConfirm}
              isLoading={isGenerating}
            >
              Generate Bill
            </Button>
          </div>
        </div>
      </div>
    </Modal>
  );
}
function TableCard({
  table,
  onStatusChange,
  onEdit,
  onDelete,
  isSelected,
  isSelectionMode,
  onSelect,
  onShowNotes,
  onOrder,
  onGenerateBill,
}: {
  table: Table & { aiCurrentStage?: string; estimatedFreeAt?: string; notes?: string };
  onStatusChange: (table: Table, status: Table['status']) => void;
  onEdit: (table: Table) => void;
  onDelete: (id: string) => void;
  isSelected?: boolean;
  isSelectionMode?: boolean;
  onSelect?: (id: string) => void;
  onShowNotes?: () => void;
  onOrder?: () => void;
  onGenerateBill?: () => void;
}) {
  const [showMenu, setShowMenu] = useState(false);

  const getStatusStyles = (status: Table['status']) => {
    switch (status) {
      case 'AVAILABLE':
        return 'border-success/20 bg-success/5 text-success ring-success/10';
      case 'OCCUPIED':
        return 'border-primary/20 bg-primary/5 text-primary ring-primary/10';
      case 'RESERVED':
        return 'border-amber-500/20 bg-amber-500/5 text-amber-500 ring-amber-500/10';
      default:
        return 'border-neutral-200 bg-white text-neutral-400';
    }
  };

  const getStageIcon = (stage: string) => {
    switch (stage?.toLowerCase()) {
      case 'starter': return <ChefHat className="w-3.5 h-3.5" />;
      case 'main': return <Timer className="w-3.5 h-3.5" />;
      case 'dessert': return <CheckCircle className="w-3.5 h-3.5" />;
      default: return null;
    }
  };

  const handleCardClick = () => {
    if (isSelectionMode) {
      onSelect?.(table.id);
    } else {
      setShowMenu(!showMenu);
    }
  };

  return (
    <motion.div
      layout
      whileHover={{ scale: 1.02, y: -4 }}
      className={`relative group aspect-square rounded-[2rem] border-2 flex flex-col items-center justify-center cursor-pointer transition-all shadow-sm ${getStatusStyles(table.status)} ${isSelected ? "ring-4 ring-primary ring-offset-4 scale-[0.98] border-primary shadow-xl" : "hover:shadow-xl"
        } ${isSelectionMode && !isSelected ? "opacity-60 grayscale-[0.5]" : ""}`}
      onClick={handleCardClick}
    >
      {/* Notes Indicator */}
      {table.notes && (
        <div className="absolute top-3 left-3">
          <StickyNote className="w-4 h-4 text-amber-500" />
        </div>
      )}

      <div className="absolute top-3 right-3 opacity-0 group-hover:opacity-100 transition-opacity">
        <Settings className="w-4 h-4 text-neutral-300" />
      </div>

      <span className="text-3xl font-black mb-1">{table.number}</span>

      <div className="flex items-center gap-1.5 px-3 py-1 bg-white/50 backdrop-blur-sm rounded-full border border-current/10">
        <Users className="w-3 h-3" />
        <span className="text-xs font-bold">{table.capacity}</span>
      </div>

      {table.status === 'OCCUPIED' && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="mt-2 flex flex-col items-center gap-1 px-2 w-full"
        >
          {table.currentCustomer?.fullName && (
            <span className="text-[10px] font-black text-center leading-tight w-full truncate px-1" title={table.currentCustomer.fullName}>
              {table.currentCustomer.fullName}
            </span>
          )}
          <Badge variant="primary" className="text-[10px] bg-white border-primary/20 flex items-center gap-1 py-0 px-2 h-5">
            {getStageIcon(table.aiCurrentStage || 'Main')}
            {table.aiCurrentStage || 'Main'}
          </Badge>
          <span className="text-[9px] font-black uppercase tracking-tighter opacity-60">
            Est. ~{table.estimatedFreeAt ? Math.max(1, Math.round((new Date(table.estimatedFreeAt).getTime() - Date.now()) / 60000)) : 15}m
          </span>
        </motion.div>
      )}

      {/* Action Menu Overlay */}
      <AnimatePresence>
        {showMenu && (
          <motion.div
            initial={{ opacity: 0, scale: 0.9, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.9, y: 10 }}
            className="absolute inset-0 bg-white rounded-[2rem] shadow-2xl p-4 flex flex-col gap-2 z-20 border border-neutral-100"
            onClick={(e) => e.stopPropagation()}
          >
            {table.currentCustomer?.fullName && (
              <div className="flex items-center gap-1.5 bg-primary/5 rounded-xl px-3 py-1.5">
                <Users className="w-3.5 h-3.5 text-primary flex-shrink-0" />
                <span className="text-[11px] font-black text-primary truncate">{table.currentCustomer.fullName}</span>
              </div>
            )}
            <div className="grid grid-cols-2 gap-1 flex-1">
              <button
                onClick={() => { onStatusChange(table, 'AVAILABLE'); setShowMenu(false); }}
                className="flex flex-col items-center justify-center gap-1 p-2 rounded-xl hover:bg-success/10 text-success text-[10px] font-black uppercase"
              >
                <Check className="w-4 h-4" /> AVAIL
              </button>
              <button
                onClick={() => { onStatusChange(table, 'OCCUPIED'); setShowMenu(false); }}
                className="flex flex-col items-center justify-center gap-1 p-2 rounded-xl hover:bg-primary/10 text-primary text-[10px] font-black uppercase"
              >
                <Users className="w-4 h-4" /> OCCUP
              </button>
              <button
                onClick={() => { onStatusChange(table, 'RESERVED'); setShowMenu(false); }}
                className="flex flex-col items-center justify-center gap-1 p-2 rounded-xl hover:bg-amber-500/10 text-amber-500 text-[10px] font-black uppercase"
              >
                <RotateCcw className="w-4 h-4" /> RESRV
              </button>
              <button
                onClick={() => { onShowNotes?.(); setShowMenu(false); }}
                className="flex flex-col items-center justify-center gap-1 p-2 rounded-xl hover:bg-neutral-100 text-neutral-500 text-[10px] font-black uppercase"
              >
                <StickyNote className="w-4 h-4" /> NOTES
              </button>
              {table.status === 'OCCUPIED' && (
                <button
                  onClick={() => { onOrder?.(); setShowMenu(false); }}
                  className="flex flex-col items-center justify-center gap-1 p-2 rounded-xl bg-primary text-white text-[10px] font-black uppercase"
                >
                  <ShoppingBag className="w-4 h-4" /> ORDER
                </button>
              )}
              {table.status === 'OCCUPIED' && (
                <button
                  onClick={() => {
                    onGenerateBill?.();
                    setShowMenu(false);
                  }}
                  className="flex flex-col items-center justify-center gap-1 p-2 rounded-xl text-emerald-500 border border-emerald-500/20 hover:bg-emerald-500/10 text-[10px] font-black uppercase"
                >
                  <Receipt className="w-4 h-4" /> BILL
                </button>
              )}
            </div>

            <div className="flex gap-1 mt-auto border-t border-neutral-100 pt-2">
              <button
                onClick={() => { onEdit(table); setShowMenu(false); }}
                className="flex-1 p-2 bg-neutral-50 rounded-xl hover:bg-neutral-100 flex items-center justify-center"
              >
                <Edit2 className="w-4 h-4 text-neutral-500" />
              </button>
              <button
                onClick={() => {
                  if (confirm('Delete table?')) {
                    onDelete(table.id);
                    setShowMenu(false);
                  }
                }}
                className="flex-1 p-2 bg-red-50 rounded-xl hover:bg-red-100 flex items-center justify-center"
              >
                <Trash2 className="w-4 h-4 text-red-500" />
              </button>
            </div>
            <button
              onClick={() => setShowMenu(false)}
              className="w-full mt-1 p-2 text-[10px] font-black uppercase text-neutral-300 hover:text-neutral-500 transition-colors"
            >
              Close
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}
