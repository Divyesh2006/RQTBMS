import { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import {
  Plus,
  Edit2,
  Trash2,
  Users,
  RotateCcw,
  Check,
  X,
  Settings,
} from 'lucide-react';
import {
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Modal,
  Input,
  Badge,
  Skeleton,
} from '@/components/ui';
import { restaurantService } from '@/services/restaurantService';
import { useAuthStore } from '@/store/authStore';
import { useSocket } from '@/hooks/useSocket';
import type { Table } from '@/types';

export function TablesPage() {
  const user = useAuthStore((state) => state.user);
  const restaurantId = user?.restaurantId;
  const socket = useSocket();
  const queryClient = useQueryClient();

  const [showAddTable, setShowAddTable] = useState(false);
  const [editingTable, setEditingTable] = useState<Table | null>(null);
  const [newTable, setNewTable] = useState({ number: '', capacity: 2, section: '' });

  const { data: tables, isLoading } = useQuery({
    queryKey: ['tables', restaurantId],
    queryFn: () => restaurantService.getTables(restaurantId!),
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

  const deleteTableMutation = useMutation({
    mutationFn: (tableId: string) =>
      restaurantService.deleteTable(restaurantId!, tableId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['tables', restaurantId] });
    },
  });

  useEffect(() => {
    if (socket) {
      socket.on('table:status-changed', () => {
        queryClient.invalidateQueries({ queryKey: ['tables', restaurantId] });
      });

      return () => {
        socket.off('table:status-changed');
      };
    }
  }, [socket, restaurantId, queryClient]);

  const handleStatusChange = (table: Table, newStatus: Table['status']) => {
    updateTableMutation.mutate({
      tableId: table.id,
      data: { status: newStatus },
    });
  };

  const getStatusColor = (status: Table['status']) => {
    switch (status) {
      case 'AVAILABLE':
        return 'border-success bg-success/5';
      case 'OCCUPIED':
        return 'border-error bg-error/5';
      case 'RESERVED':
        return 'border-warning bg-warning/5';
      default:
        return 'border-neutral-200';
    }
  };

  const tableList = tables?.data || [];
  const sections = [...new Set(tableList.map((t: Table) => t.section).filter(Boolean))];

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
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-heading font-bold text-neutral-900">
            Table Management
          </h1>
          <p className="text-neutral-600">
            {tableList.filter((t: Table) => t.status === 'AVAILABLE').length} of{' '}
            {tableList.length} tables available
          </p>
        </div>
        <Button onClick={() => setShowAddTable(true)} leftIcon={<Plus className="w-4 h-4" />}>
          Add Table
        </Button>
      </div>

      {/* Legend */}
      <div className="flex flex-wrap gap-4">
        <div className="flex items-center gap-2">
          <div className="w-4 h-4 rounded border-2 border-success bg-success/20" />
          <span className="text-sm text-neutral-600">Available</span>
        </div>
        <div className="flex items-center gap-2">
          <div className="w-4 h-4 rounded border-2 border-error bg-error/20" />
          <span className="text-sm text-neutral-600">Occupied</span>
        </div>
        <div className="flex items-center gap-2">
          <div className="w-4 h-4 rounded border-2 border-warning bg-warning/20" />
          <span className="text-sm text-neutral-600">Reserved</span>
        </div>
      </div>

      {/* Tables Grid */}
      {sections.length > 0 ? (
        sections.map((section) => (
          <div key={section}>
            <h2 className="text-lg font-semibold text-neutral-900 mb-4">
              {section || 'Main Area'}
            </h2>
            <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-4">
              {tableList
                .filter((t: Table) => t.section === section)
                .map((table: Table) => (
                  <TableCard
                    key={table.id}
                    table={table}
                    onStatusChange={handleStatusChange}
                    onEdit={setEditingTable}
                    onDelete={(id) => deleteTableMutation.mutate(id)}
                  />
                ))}
            </div>
          </div>
        ))
      ) : (
        <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-4">
          {tableList.map((table: Table) => (
            <TableCard
              key={table.id}
              table={table}
              onStatusChange={handleStatusChange}
              onEdit={setEditingTable}
              onDelete={(id) => deleteTableMutation.mutate(id)}
            />
          ))}
        </div>
      )}

      {tableList.length === 0 && (
        <div className="text-center py-12">
          <div className="w-20 h-20 bg-neutral-100 rounded-full flex items-center justify-center mx-auto mb-4">
            <Settings className="w-10 h-10 text-neutral-400" />
          </div>
          <h2 className="text-xl font-semibold text-neutral-900 mb-2">
            No tables configured
          </h2>
          <p className="text-neutral-600 mb-6">
            Add tables to start managing your floor plan
          </p>
          <Button onClick={() => setShowAddTable(true)} leftIcon={<Plus className="w-4 h-4" />}>
            Add First Table
          </Button>
        </div>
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
          className="space-y-4"
        >
          <Input
            label="Table Number"
            value={newTable.number}
            onChange={(e) => setNewTable({ ...newTable, number: e.target.value })}
            placeholder="e.g., 1, A1, etc."
            required
          />
          <div>
            <label className="block text-sm font-medium text-neutral-700 mb-2">
              Capacity
            </label>
            <select
              value={newTable.capacity}
              onChange={(e) =>
                setNewTable({ ...newTable, capacity: parseInt(e.target.value) })
              }
              className="w-full px-4 py-3 bg-white border border-neutral-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary"
            >
              {[1, 2, 3, 4, 5, 6, 8, 10, 12].map((num) => (
                <option key={num} value={num}>
                  {num} {num === 1 ? 'seat' : 'seats'}
                </option>
              ))}
            </select>
          </div>
          <Input
            label="Section (Optional)"
            value={newTable.section}
            onChange={(e) => setNewTable({ ...newTable, section: e.target.value })}
            placeholder="e.g., Patio, Indoor, etc."
          />
          <div className="flex gap-4 pt-4">
            <Button
              type="button"
              variant="outline"
              className="flex-1"
              onClick={() => setShowAddTable(false)}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              className="flex-1"
              isLoading={addTableMutation.isPending}
            >
              Add Table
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
            className="space-y-4"
          >
            <Input
              label="Table Number"
              value={editingTable.number}
              onChange={(e) =>
                setEditingTable({ ...editingTable, number: e.target.value })
              }
              required
            />
            <div>
              <label className="block text-sm font-medium text-neutral-700 mb-2">
                Capacity
              </label>
              <select
                value={editingTable.capacity}
                onChange={(e) =>
                  setEditingTable({
                    ...editingTable,
                    capacity: parseInt(e.target.value),
                  })
                }
                className="w-full px-4 py-3 bg-white border border-neutral-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary"
              >
                {[1, 2, 3, 4, 5, 6, 8, 10, 12].map((num) => (
                  <option key={num} value={num}>
                    {num} {num === 1 ? 'seat' : 'seats'}
                  </option>
                ))}
              </select>
            </div>
            <Input
              label="Section"
              value={editingTable.section || ''}
              onChange={(e) =>
                setEditingTable({ ...editingTable, section: e.target.value })
              }
            />
            <div className="flex gap-4 pt-4">
              <Button
                type="button"
                variant="outline"
                className="flex-1"
                onClick={() => setEditingTable(null)}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                className="flex-1"
                isLoading={updateTableMutation.isPending}
              >
                Save Changes
              </Button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}

function TableCard({
  table,
  onStatusChange,
  onEdit,
  onDelete,
}: {
  table: Table;
  onStatusChange: (table: Table, status: Table['status']) => void;
  onEdit: (table: Table) => void;
  onDelete: (id: string) => void;
}) {
  const [showMenu, setShowMenu] = useState(false);

  const getStatusColor = (status: Table['status']) => {
    switch (status) {
      case 'AVAILABLE':
        return 'border-success bg-success/5 hover:bg-success/10';
      case 'OCCUPIED':
        return 'border-error bg-error/5 hover:bg-error/10';
      case 'RESERVED':
        return 'border-warning bg-warning/5 hover:bg-warning/10';
      default:
        return 'border-neutral-200';
    }
  };

  return (
    <motion.div
      layout
      className={`relative aspect-square rounded-xl border-2 p-3 flex flex-col items-center justify-center cursor-pointer transition-colors ${getStatusColor(
        table.status
      )}`}
      onClick={() => setShowMenu(!showMenu)}
    >
      <span className="text-2xl font-bold text-neutral-900">{table.number}</span>
      <div className="flex items-center gap-1 text-sm text-neutral-500 mt-1">
        <Users className="w-3 h-3" />
        <span>{table.capacity}</span>
      </div>
      <Badge
        variant={
          table.status === 'AVAILABLE'
            ? 'success'
            : table.status === 'OCCUPIED'
            ? 'error'
            : 'warning'
        }
        className="mt-2 text-xs"
      >
        {table.status}
      </Badge>

      {/* Action Menu */}
      {showMenu && (
        <motion.div
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          className="absolute inset-0 bg-white rounded-xl shadow-lg p-2 flex flex-col gap-1 z-10"
          onClick={(e) => e.stopPropagation()}
        >
          <button
            onClick={() => {
              onStatusChange(table, 'AVAILABLE');
              setShowMenu(false);
            }}
            className="flex items-center gap-2 p-2 rounded-lg hover:bg-success/10 text-success text-sm"
          >
            <Check className="w-4 h-4" />
            Available
          </button>
          <button
            onClick={() => {
              onStatusChange(table, 'OCCUPIED');
              setShowMenu(false);
            }}
            className="flex items-center gap-2 p-2 rounded-lg hover:bg-error/10 text-error text-sm"
          >
            <Users className="w-4 h-4" />
            Occupied
          </button>
          <button
            onClick={() => {
              onStatusChange(table, 'RESERVED');
              setShowMenu(false);
            }}
            className="flex items-center gap-2 p-2 rounded-lg hover:bg-warning/10 text-warning text-sm"
          >
            <RotateCcw className="w-4 h-4" />
            Reserved
          </button>
          <div className="border-t border-neutral-100 my-1" />
          <button
            onClick={() => {
              onEdit(table);
              setShowMenu(false);
            }}
            className="flex items-center gap-2 p-2 rounded-lg hover:bg-neutral-100 text-neutral-600 text-sm"
          >
            <Edit2 className="w-4 h-4" />
            Edit
          </button>
          <button
            onClick={() => {
              if (confirm('Delete this table?')) {
                onDelete(table.id);
              }
              setShowMenu(false);
            }}
            className="flex items-center gap-2 p-2 rounded-lg hover:bg-error/10 text-error text-sm"
          >
            <Trash2 className="w-4 h-4" />
            Delete
          </button>
          <button
            onClick={() => setShowMenu(false)}
            className="flex items-center gap-2 p-2 rounded-lg hover:bg-neutral-100 text-neutral-400 text-sm mt-auto"
          >
            <X className="w-4 h-4" />
            Close
          </button>
        </motion.div>
      )}
    </motion.div>
  );
}
