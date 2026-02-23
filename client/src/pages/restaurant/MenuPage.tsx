import { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Plus,
  Edit2,
  Trash2,
  ChefHat,
  Eye,
  EyeOff,
  GripVertical,
  ChevronDown,
  ChevronUp,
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
  DietaryTag,
  Skeleton,
} from '@/components/ui';
import { restaurantService } from '@/services/restaurantService';
import { useAuthStore } from '@/store/authStore';
import type { MenuItem, MenuCategory } from '@/types';

export function MenuPage() {
  const user = useAuthStore((state) => state.user);
  const restaurantId = user?.restaurantId;
  const queryClient = useQueryClient();

  const [showAddCategory, setShowAddCategory] = useState(false);
  const [showAddItem, setShowAddItem] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [editingItem, setEditingItem] = useState<MenuItem | null>(null);
  const [expandedCategories, setExpandedCategories] = useState<Set<string>>(new Set());
  const [hasInitializedExpanded, setHasInitializedExpanded] = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState<{ show: boolean; item: MenuItem | null }>({ show: false, item: null });

  const [newCategory, setNewCategory] = useState({ name: '', description: '' });
  const [newItem, setNewItem] = useState<Partial<MenuItem>>({
    name: '',
    description: '',
    price: undefined,
    dietaryInfo: [],
    isAvailable: true,
  });

  const { data: menu, isLoading } = useQuery({
    queryKey: ['menu', restaurantId],
    queryFn: () => restaurantService.getMenu(restaurantId!),
    enabled: !!restaurantId,
  });

  const addCategoryMutation = useMutation({
    mutationFn: (data: { name: string; description?: string }) =>
      restaurantService.addCategory(restaurantId!, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['menu', restaurantId] });
      setShowAddCategory(false);
      setNewCategory({ name: '', description: '' });
    },
  });

  const addItemMutation = useMutation({
    mutationFn: (data: Partial<MenuItem> & { categoryId: string }) =>
      restaurantService.addMenuItem(restaurantId!, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['menu', restaurantId] });
      setShowAddItem(false);
      setNewItem({
        name: '',
        description: '',
        price: undefined,
        dietaryInfo: [],
        isAvailable: true,
      });
    },
  });

  const updateItemMutation = useMutation({
    mutationFn: ({ itemId, data }: { itemId: string; data: Partial<MenuItem> }) =>
      restaurantService.updateMenuItem(restaurantId!, itemId, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['menu', restaurantId] });
      setEditingItem(null);
    },
  });

  const deleteItemMutation = useMutation({
    mutationFn: (itemId: string) =>
      restaurantService.deleteMenuItem(restaurantId!, itemId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['menu', restaurantId] });
      setDeleteConfirm({ show: false, item: null });
      // Success - item and associated orders deleted
    },
    onError: (error: any) => {
      const message = error?.response?.data?.message || 'Failed to delete menu item';
      alert(`Error: ${message}`);
      setDeleteConfirm({ show: false, item: null });
    },
  });

  const toggleItemAvailability = (item: MenuItem) => {
    updateItemMutation.mutate({
      itemId: item.id,
      data: { isAvailable: !item.isAvailable },
    });
  };

  const toggleCategory = (categoryId: string) => {
    setExpandedCategories((prev) => {
      const next = new Set(prev);
      if (next.has(categoryId)) {
        next.delete(categoryId);
      } else {
        next.add(categoryId);
      }
      return next;
    });
  };

  const categories: MenuCategory[] = menu?.data || [];
  const dietaryOptions = ['vegetarian', 'vegan', 'gluten-free', 'dairy-free', 'spicy'];

  // Auto-expand all categories when they first load
  useEffect(() => {
    if (!hasInitializedExpanded && categories.length > 0) {
      setExpandedCategories(new Set(categories.map(c => c.id)));
      setHasInitializedExpanded(true);
    }
  }, [categories, hasInitializedExpanded]);

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <Skeleton className="h-8 w-48" />
          <div className="flex gap-2">
            <Skeleton className="h-10 w-32" />
            <Skeleton className="h-10 w-32" />
          </div>
        </div>
        {[...Array(3)].map((_, i) => (
          <Skeleton key={i} className="h-48 rounded-xl" />
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-heading font-bold text-neutral-900">
            Menu Management
          </h1>
          <p className="text-neutral-600">
            {categories.reduce((acc, c) => acc + (c.items?.length || 0), 0)} items
            across {categories.length} categories
          </p>
        </div>
        <div className="flex gap-2">
          <Button
            variant="outline"
            onClick={() => setShowAddCategory(true)}
            leftIcon={<Plus className="w-4 h-4" />}
          >
            Add Category
          </Button>
          <Button
            onClick={() => {
              if (categories.length > 0) {
                setSelectedCategory(categories[0].id);
                setShowAddItem(true);
              }
            }}
            disabled={categories.length === 0}
            leftIcon={<Plus className="w-4 h-4" />}
          >
            Add Item
          </Button>
        </div>
      </div>

      {/* Categories */}
      {categories.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center">
            <ChefHat className="w-16 h-16 text-neutral-300 mx-auto mb-4" />
            <h2 className="text-xl font-semibold text-neutral-900 mb-2">
              No menu items yet
            </h2>
            <p className="text-neutral-600 mb-6">
              Start by creating a category, then add menu items
            </p>
            <Button
              onClick={() => setShowAddCategory(true)}
              leftIcon={<Plus className="w-4 h-4" />}
            >
              Create First Category
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {categories.map((category) => (
            <Card key={category.id}>
              <CardHeader
                className="cursor-pointer hover:bg-neutral-50 transition-colors"
                onClick={() => toggleCategory(category.id)}
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <GripVertical className="w-5 h-5 text-neutral-400" />
                    <div>
                      <CardTitle>{category.name}</CardTitle>
                      {category.description && (
                        <p className="text-sm text-neutral-500 mt-1">
                          {category.description}
                        </p>
                      )}
                    </div>
                    <Badge>{category.items?.length || 0} items</Badge>
                  </div>
                  {expandedCategories.has(category.id) ? (
                    <ChevronUp className="w-5 h-5 text-neutral-400" />
                  ) : (
                    <ChevronDown className="w-5 h-5 text-neutral-400" />
                  )}
                </div>
              </CardHeader>

              <AnimatePresence>
                {expandedCategories.has(category.id) && (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: 'auto', opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    transition={{ duration: 0.2 }}
                  >
                    <CardContent className="border-t border-neutral-100">
                      <div className="space-y-3 pt-4">
                        {category.items?.map((item) => (
                          <div
                            key={item.id}
                            className={`flex items-center gap-4 p-3 rounded-lg border ${
                              item.isAvailable
                                ? 'border-neutral-200 bg-white'
                                : 'border-neutral-100 bg-neutral-50 opacity-60'
                            }`}
                          >
                            <GripVertical className="w-5 h-5 text-neutral-400 flex-shrink-0" />

                            {item.imageUrl ? (
                              <img
                                src={item.imageUrl}
                                alt={item.name}
                                className="w-16 h-16 rounded-lg object-cover flex-shrink-0"
                              />
                            ) : (
                              <div className="w-16 h-16 rounded-lg bg-neutral-100 flex items-center justify-center flex-shrink-0">
                                <ChefHat className="w-6 h-6 text-neutral-300" />
                              </div>
                            )}

                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-2 mb-1">
                                <h4 className="font-medium text-neutral-900">
                                  {item.name}
                                </h4>
                                {item.dietaryInfo?.map((diet) => (
                                  <DietaryTag key={diet} type={diet} />
                                ))}
                              </div>
                              <p className="text-sm text-neutral-500 line-clamp-1">
                                {item.description}
                              </p>
                            </div>

                            <span className="font-semibold text-primary flex-shrink-0">
                              ₹{item.price.toFixed(2)}
                            </span>

                            <div className="flex items-center gap-2 flex-shrink-0">
                              <button
                                onClick={() => toggleItemAvailability(item)}
                                className={`p-2 rounded-lg transition-colors ${
                                  item.isAvailable
                                    ? 'text-success hover:bg-success/10'
                                    : 'text-neutral-400 hover:bg-neutral-100'
                                }`}
                                title={
                                  item.isAvailable
                                    ? 'Mark as unavailable'
                                    : 'Mark as available'
                                }
                              >
                                {item.isAvailable ? (
                                  <Eye className="w-5 h-5" />
                                ) : (
                                  <EyeOff className="w-5 h-5" />
                                )}
                              </button>
                              <button
                                onClick={() => setEditingItem(item)}
                                className="p-2 rounded-lg text-neutral-400 hover:text-primary hover:bg-primary/10 transition-colors"
                              >
                                <Edit2 className="w-5 h-5" />
                              </button>
                              <button
                                onClick={() => setDeleteConfirm({ show: true, item })}
                                className="p-2 rounded-lg text-neutral-400 hover:text-error hover:bg-error/10 transition-colors"
                              >
                                <Trash2 className="w-5 h-5" />
                              </button>
                            </div>
                          </div>
                        ))}

                        <button
                          onClick={() => {
                            setSelectedCategory(category.id);
                            setShowAddItem(true);
                          }}
                          className="w-full p-3 border-2 border-dashed border-neutral-200 rounded-lg text-neutral-500 hover:border-primary hover:text-primary transition-colors flex items-center justify-center gap-2"
                        >
                          <Plus className="w-4 h-4" />
                          Add Item to {category.name}
                        </button>
                      </div>
                    </CardContent>
                  </motion.div>
                )}
              </AnimatePresence>
            </Card>
          ))}
        </div>
      )}

      {/* Add Category Modal */}
      <Modal
        isOpen={showAddCategory}
        onClose={() => setShowAddCategory(false)}
        title="Add Category"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            addCategoryMutation.mutate(newCategory);
          }}
          className="space-y-4"
        >
          <Input
            label="Category Name"
            value={newCategory.name}
            onChange={(e) => setNewCategory({ ...newCategory, name: e.target.value })}
            placeholder="e.g., Appetizers, Main Course"
            required
          />
          <div>
            <label className="block text-sm font-medium text-neutral-700 mb-2">
              Description (Optional)
            </label>
            <textarea
              value={newCategory.description}
              onChange={(e) =>
                setNewCategory({ ...newCategory, description: e.target.value })
              }
              placeholder="Brief description of this category"
              rows={2}
              className="w-full px-4 py-3 bg-white border border-neutral-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary resize-none"
            />
          </div>
          <div className="flex gap-4 pt-4">
            <Button
              type="button"
              variant="outline"
              className="flex-1"
              onClick={() => setShowAddCategory(false)}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              className="flex-1"
              isLoading={addCategoryMutation.isPending}
            >
              Add Category
            </Button>
          </div>
        </form>
      </Modal>

      {/* Add/Edit Item Modal */}
      <Modal
        isOpen={showAddItem || !!editingItem}
        onClose={() => {
          setShowAddItem(false);
          setEditingItem(null);
        }}
        title={editingItem ? 'Edit Item' : 'Add Menu Item'}
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (editingItem) {
              updateItemMutation.mutate({
                itemId: editingItem.id,
                data: editingItem,
              });
            } else if (selectedCategory) {
              addItemMutation.mutate({
                ...newItem,
                categoryId: selectedCategory,
              });
            }
          }}
          className="space-y-4"
        >
          {!editingItem && (
            <div>
              <label className="block text-sm font-medium text-neutral-700 mb-2">
                Category
              </label>
              <select
                value={selectedCategory || ''}
                onChange={(e) => setSelectedCategory(e.target.value)}
                className="w-full px-4 py-3 bg-white border border-neutral-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary"
                required
              >
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          <Input
            label="Item Name"
            value={editingItem?.name || newItem.name}
            onChange={(e) =>
              editingItem
                ? setEditingItem({ ...editingItem, name: e.target.value })
                : setNewItem({ ...newItem, name: e.target.value })
            }
            placeholder="e.g., Margherita Pizza"
            required
          />

          <div>
            <label className="block text-sm font-medium text-neutral-700 mb-2">
              Description
            </label>
            <textarea
              value={editingItem?.description || newItem.description}
              onChange={(e) =>
                editingItem
                  ? setEditingItem({ ...editingItem, description: e.target.value })
                  : setNewItem({ ...newItem, description: e.target.value })
              }
              placeholder="Describe the dish..."
              rows={2}
              className="w-full px-4 py-3 bg-white border border-neutral-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary resize-none"
            />
          </div>

          <Input
            label="Price"
            type="number"
            step="0.01"
            min="0"
            value={editingItem?.price !== undefined ? editingItem.price : (newItem.price !== undefined ? newItem.price : '')}
            onChange={(e) => {
              const value = e.target.value === '' ? undefined : parseFloat(e.target.value);
              if (editingItem) {
                setEditingItem({ ...editingItem, price: value });
              } else {
                setNewItem({ ...newItem, price: value });
              }
            }}
            placeholder="0.00"
            required
          />

          <div>
            <label className="block text-sm font-medium text-neutral-700 mb-2">
              Dietary Tags
            </label>
            <div className="flex flex-wrap gap-2">
              {dietaryOptions.map((diet) => {
                const isSelected = editingItem
                  ? editingItem.dietaryInfo?.includes(diet)
                  : newItem.dietaryInfo?.includes(diet);
                return (
                  <button
                    key={diet}
                    type="button"
                    onClick={() => {
                      const current = editingItem
                        ? editingItem.dietaryInfo || []
                        : newItem.dietaryInfo || [];
                      const updated = isSelected
                        ? current.filter((d) => d !== diet)
                        : [...current, diet];
                      if (editingItem) {
                        setEditingItem({ ...editingItem, dietaryInfo: updated });
                      } else {
                        setNewItem({ ...newItem, dietaryInfo: updated });
                      }
                    }}
                    className={`px-3 py-1 rounded-full text-sm transition-colors ${
                      isSelected
                        ? 'bg-primary text-white'
                        : 'bg-neutral-100 text-neutral-600 hover:bg-neutral-200'
                    }`}
                  >
                    {diet}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex gap-4 pt-4">
            <Button
              type="button"
              variant="outline"
              className="flex-1"
              onClick={() => {
                setShowAddItem(false);
                setEditingItem(null);
              }}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              className="flex-1"
              isLoading={addItemMutation.isPending || updateItemMutation.isPending}
            >
              {editingItem ? 'Save Changes' : 'Add Item'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Delete Confirmation Modal */}
      <Modal
        isOpen={deleteConfirm.show}
        onClose={() => setDeleteConfirm({ show: false, item: null })}
        title="Delete Menu Item"
        size="sm"
      >
        <div className="space-y-4">
          <p className="text-neutral-600">
            Are you sure you want to permanently delete <strong>{deleteConfirm.item?.name}</strong>?
          </p>
          <p className="text-sm text-amber-600 bg-amber-50 p-3 rounded-lg">
            ⚠️ This will permanently remove the item and any associated order history from the database.
          </p>
          
          <div className="flex gap-3 pt-2">
            <Button
              variant="outline"
              className="flex-1"
              onClick={() => setDeleteConfirm({ show: false, item: null })}
              disabled={deleteItemMutation.isPending}
            >
              Cancel
            </Button>
            <Button
              variant="outline"
              className="flex-1 border-error text-error hover:bg-error hover:text-white"
              onClick={() => {
                if (deleteConfirm.item) {
                  deleteItemMutation.mutate(deleteConfirm.item.id);
                }
              }}
              isLoading={deleteItemMutation.isPending}
            >
              Delete Permanently
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
