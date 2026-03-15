import { useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AnimatePresence, motion } from 'framer-motion';
import {
  CheckCircle2,
  ChefHat,
  ChevronDown,
  ChevronUp,
  Clock3,
  Download,
  Edit2,
  Plus,
  Search,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import toast from 'react-hot-toast';

import {
  Badge,
  Button,
  Card,
  CardContent,
  Input,
  Modal,
  Skeleton,
} from '@/components/ui';
import { restaurantService } from '@/services/restaurantService';
import { useAuthStore } from '@/store/authStore';
import type { MenuCategory, MenuItem, PortionPrices } from '@/types';
import { cn } from '@/utils/cn';

type PortionKey = 'quarter' | 'half' | 'full';
type PortionDraft = Record<PortionKey, number | ''>;

const portionOptions: Array<{ key: PortionKey; label: string }> = [
  { key: 'quarter', label: 'Quarter' },
  { key: 'half', label: 'Half' },
  { key: 'full', label: 'Full' },
];

const emptyPortionDraft = (): PortionDraft => ({
  quarter: '',
  half: '',
  full: '',
});

const toPortionDraft = (portionPrices?: PortionPrices | null): PortionDraft => ({
  quarter:
    typeof portionPrices?.quarter === 'number' ? portionPrices.quarter : '',
  half: typeof portionPrices?.half === 'number' ? portionPrices.half : '',
  full: typeof portionPrices?.full === 'number' ? portionPrices.full : '',
});

const getPrimaryItemPrice = (item: MenuItem) =>
  item.portionPrices?.full ?? item.portionPrices?.half ?? item.portionPrices?.quarter ?? item.price;

const formatCurrency = (value: number) => `${'\u20B9'} ${value.toFixed(2)}`;

const getPortionLabel = (item: MenuItem) => {
  const parts = portionOptions
    .map(({ key, label }) => {
      const value = item.portionPrices?.[key];
      if (typeof value !== 'number') return null;
      return `${label}: ${formatCurrency(value)}`;
    })
    .filter(Boolean) as string[];

  return parts;
};

type AddMenuItemPayload = {
  categoryId: string;
  name: string;
  description?: string;
  price: number;
  portionPrices?: PortionPrices;
  imageUrl?: string;
  preparationTime?: number;
  dietaryTags?: string[];
  allergens?: string[];
  isAvailable?: boolean;
  isPopular?: boolean;
};

type EditorMode = 'create' | 'edit';

type DisplayMenuItem = MenuItem & {
  categoryName: string;
};

type MenuEditorDraft = {
  id?: string;
  categoryId: string;
  name: string;
  description: string;
  price: number | '';
  portionPrices: PortionDraft;
  imageUrl: string;
  preparationTime: number | '';
  dietaryTags: string[];
  allergens: string[];
  isAvailable: boolean;
  isPopular: boolean;
  nutritionNotes: string;
  addonNotes: string;
};

const dietaryOptions = ['vegetarian', 'vegan', 'gluten-free', 'dairy-free', 'spicy'];
const allergenOptions = ['nuts', 'dairy', 'gluten', 'soy', 'shellfish', 'eggs'];

const createEmptyDraft = (categoryId: string): MenuEditorDraft => ({
  categoryId,
  name: '',
  description: '',
  price: '',
  portionPrices: emptyPortionDraft(),
  imageUrl: '',
  preparationTime: '',
  dietaryTags: [],
  allergens: [],
  isAvailable: true,
  isPopular: false,
  nutritionNotes: '',
  addonNotes: '',
});

export function MenuPage() {
  const user = useAuthStore((state) => state.user);
  const restaurantId = user?.restaurantId;
  const queryClient = useQueryClient();

  const [showAddCategory, setShowAddCategory] = useState(false);
  const [showEditor, setShowEditor] = useState(false);
  const [editorMode, setEditorMode] = useState<EditorMode>('create');
  const [selectedCategory, setSelectedCategory] = useState<'all' | string>('all');
  const [categorySearch, setCategorySearch] = useState('');
  const [showNutritionPanel, setShowNutritionPanel] = useState(false);
  const [showAddonsPanel, setShowAddonsPanel] = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState<{ show: boolean; item: DisplayMenuItem | null }>({
    show: false,
    item: null,
  });

  const [newCategory, setNewCategory] = useState({ name: '', description: '' });
  const [editorDraft, setEditorDraft] = useState<MenuEditorDraft>(createEmptyDraft(''));

  const { data: menu, isLoading } = useQuery({
    queryKey: ['menu', restaurantId],
    queryFn: () => restaurantService.getMenu(restaurantId!),
    enabled: !!restaurantId,
  });

  const categories: MenuCategory[] = menu?.data || [];

  const totalItems = useMemo(
    () => categories.reduce((count, category) => count + (category.items?.length || 0), 0),
    [categories]
  );

  const filteredCategories = useMemo(() => {
    const q = categorySearch.trim().toLowerCase();
    if (!q) return categories;
    return categories.filter((category) => {
      return (
        category.name.toLowerCase().includes(q) ||
        category.description?.toLowerCase().includes(q)
      );
    });
  }, [categories, categorySearch]);

  const allItems = useMemo<DisplayMenuItem[]>(() => {
    return categories.flatMap((category) => {
      return (category.items || []).map((item) => ({
        ...item,
        categoryName: category.name,
      }));
    });
  }, [categories]);

  const visibleItems = useMemo(() => {
    if (selectedCategory === 'all') return allItems;
    return allItems.filter((item) => item.categoryId === selectedCategory);
  }, [allItems, selectedCategory]);

  const activeCategoryName = useMemo(() => {
    if (selectedCategory === 'all') return 'All Items';
    return categories.find((category) => category.id === selectedCategory)?.name || 'Category';
  }, [categories, selectedCategory]);

  useEffect(() => {
    if (categories.length === 0) {
      setSelectedCategory('all');
      return;
    }

    if (selectedCategory !== 'all' && !categories.some((category) => category.id === selectedCategory)) {
      setSelectedCategory('all');
    }
  }, [categories, selectedCategory]);

  const addCategoryMutation = useMutation({
    mutationFn: (data: { name: string; description?: string }) => {
      return restaurantService.addCategory(restaurantId!, data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['menu', restaurantId] });
      setShowAddCategory(false);
      setNewCategory({ name: '', description: '' });
      toast.success('Category created');
    },
    onError: (error: any) => {
      const message = error?.response?.data?.message || 'Unable to create category';
      toast.error(message);
    },
  });

  const addItemMutation = useMutation({
    mutationFn: (data: AddMenuItemPayload) => {
      return restaurantService.addMenuItem(restaurantId!, data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['menu', restaurantId] });
      setShowEditor(false);
      toast.success('Menu item added');
    },
    onError: (error: any) => {
      const message = error?.response?.data?.message || 'Unable to add menu item';
      toast.error(message);
    },
  });

  const updateItemMutation = useMutation({
    mutationFn: ({ itemId, data }: { itemId: string; data: Partial<AddMenuItemPayload> }) => {
      return restaurantService.updateMenuItem(restaurantId!, itemId, data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['menu', restaurantId] });
      setShowEditor(false);
      toast.success('Menu item updated');
    },
    onError: (error: any) => {
      const message = error?.response?.data?.message || 'Unable to update menu item';
      toast.error(message);
    },
  });

  const deleteItemMutation = useMutation({
    mutationFn: (itemId: string) => {
      return restaurantService.deleteMenuItem(restaurantId!, itemId);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['menu', restaurantId] });
      setDeleteConfirm({ show: false, item: null });
      toast.success('Menu item deleted');
    },
    onError: (error: any) => {
      const message = error?.response?.data?.message || 'Unable to delete menu item';
      toast.error(message);
      setDeleteConfirm({ show: false, item: null });
    },
  });

  const openCreateEditor = () => {
    if (categories.length === 0) {
      toast.error('Create a category first');
      setShowAddCategory(true);
      return;
    }

    const categoryId = selectedCategory === 'all' ? categories[0].id : selectedCategory;
    setEditorMode('create');
    setEditorDraft(createEmptyDraft(categoryId));
    setShowNutritionPanel(false);
    setShowAddonsPanel(false);
    setShowEditor(true);
  };

  const openEditEditor = (item: DisplayMenuItem) => {
    setEditorMode('edit');
    setEditorDraft({
      id: item.id,
      categoryId: item.categoryId,
      name: item.name,
      description: item.description || '',
      price: item.price,
      portionPrices: toPortionDraft(item.portionPrices),
      imageUrl: item.imageUrl || '',
      preparationTime: item.preparationTime ?? '',
      dietaryTags: item.dietaryTags || [],
      allergens: item.allergens || [],
      isAvailable: item.isAvailable,
      isPopular: item.isPopular,
      nutritionNotes: '',
      addonNotes: '',
    });
    setShowNutritionPanel(false);
    setShowAddonsPanel(false);
    setShowEditor(true);
  };

  const handleEditorClose = () => {
    setShowEditor(false);
  };

  const toggleValue = (
    field: 'dietaryTags' | 'allergens',
    value: string
  ) => {
    setEditorDraft((prev) => {
      const current = prev[field] || [];
      const next = current.includes(value)
        ? current.filter((entry) => entry !== value)
        : [...current, value];
      return { ...prev, [field]: next };
    });
  };

  const submitEditor = (event: React.FormEvent) => {
    event.preventDefault();

    const name = editorDraft.name.trim();
    const typedPrice =
      editorDraft.price === '' ? undefined : Number(editorDraft.price);

    let hasInvalidPortionPrice = false;
    const portionPrices = portionOptions.reduce<PortionPrices>((acc, { key }) => {
      const value = editorDraft.portionPrices[key];
      if (value === '') {
        return acc;
      }

      const numeric = Number(value);
      if (!Number.isFinite(numeric) || numeric < 0) {
        hasInvalidPortionPrice = true;
        return acc;
      }

      acc[key] = numeric;
      return acc;
    }, {});

    const hasPortionPrices = Object.keys(portionPrices).length > 0;

    if (!name) {
      toast.error('Item name is required');
      return;
    }

    if (typedPrice !== undefined && (!Number.isFinite(typedPrice) || typedPrice < 0)) {
      toast.error('Price must be a valid non-negative number');
      return;
    }

    if (hasInvalidPortionPrice) {
      toast.error('Each portion price must be a valid non-negative number');
      return;
    }

    if (typedPrice === undefined && !hasPortionPrices) {
      toast.error('Add a default price or at least one portion price');
      return;
    }

    let resolvedPrice = typedPrice;
    if (resolvedPrice === undefined) {
      resolvedPrice =
        portionPrices.full ?? portionPrices.half ?? portionPrices.quarter;
    }

    if (resolvedPrice === undefined) {
      toast.error('Unable to determine a valid price');
      return;
    }

    if (!editorDraft.categoryId) {
      toast.error('Select a category');
      return;
    }

    const payload: AddMenuItemPayload = {
      categoryId: editorDraft.categoryId,
      name,
      description: editorDraft.description.trim() || undefined,
      price: resolvedPrice,
      portionPrices: hasPortionPrices ? portionPrices : undefined,
      imageUrl: editorDraft.imageUrl.trim() || undefined,
      preparationTime:
        editorDraft.preparationTime === ''
          ? undefined
          : Number(editorDraft.preparationTime),
      dietaryTags: editorDraft.dietaryTags,
      allergens: editorDraft.allergens,
      isAvailable: editorDraft.isAvailable,
      isPopular: editorDraft.isPopular,
    };

    if (editorMode === 'edit' && editorDraft.id) {
      const { categoryId, ...updatePayload } = payload;
      updateItemMutation.mutate({
        itemId: editorDraft.id,
        data: updatePayload,
      });
      return;
    }

    addItemMutation.mutate(payload);
  };

  const toggleAvailability = (item: DisplayMenuItem) => {
    updateItemMutation.mutate({
      itemId: item.id,
      data: { isAvailable: !item.isAvailable },
    });
  };

  const exportMenu = () => {
    if (categories.length === 0) {
      toast.error('No menu items to export');
      return;
    }

    const fileName = `menu-${restaurantId || 'restaurant'}-${new Date().toISOString().slice(0, 10)}.json`;
    const blob = new Blob([JSON.stringify(categories, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = fileName;
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
    URL.revokeObjectURL(url);
    toast.success('Menu exported');
  };

  const currentCategoryLabel =
    categories.find((category) => category.id === editorDraft.categoryId)?.name || 'Menu Item';

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <Skeleton className="h-9 w-56" />
          <div className="flex gap-2">
            <Skeleton className="h-11 w-32" />
            <Skeleton className="h-11 w-36" />
          </div>
        </div>
        <div className="grid gap-6 lg:grid-cols-[260px_1fr]">
          <Skeleton className="h-[520px] rounded-2xl" />
          <Skeleton className="h-[520px] rounded-2xl" />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div>
          <h1 className="text-3xl font-heading font-extrabold text-neutral-900 tracking-tight">
            Menu Management
          </h1>
          <p className="text-neutral-600 mt-1">
            {totalItems} items across {categories.length} categories
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={exportMenu} leftIcon={<Download className="w-4 h-4" />}>
            Export Menu
          </Button>
          <Button onClick={openCreateEditor} leftIcon={<Plus className="w-4 h-4" />}>
            New Menu Item
          </Button>
        </div>
      </div>

      {categories.length === 0 ? (
        <Card className="border-neutral-200">
          <CardContent className="py-16 text-center">
            <ChefHat className="w-14 h-14 text-neutral-300 mx-auto mb-4" />
            <h2 className="text-xl font-bold text-neutral-900">No categories yet</h2>
            <p className="text-neutral-600 mt-2 mb-6">
              Create your first category to start building the menu.
            </p>
            <Button onClick={() => setShowAddCategory(true)} leftIcon={<Plus className="w-4 h-4" />}>
              Add Category
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-6 lg:grid-cols-[260px_1fr]">
          <Card className="h-fit border-neutral-200">
            <CardContent className="p-4 space-y-4">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-neutral-400" />
                <input
                  value={categorySearch}
                  onChange={(event) => setCategorySearch(event.target.value)}
                  placeholder="Search categories"
                  className="w-full h-10 rounded-xl border border-neutral-200 bg-white pl-9 pr-3 text-sm focus:outline-none focus:ring-2 focus:ring-primary/30"
                />
              </div>

              <div className="space-y-1">
                <button
                  className={cn(
                    'w-full rounded-xl px-3 py-2 text-left text-sm font-semibold transition-colors',
                    selectedCategory === 'all'
                      ? 'bg-primary text-white'
                      : 'text-neutral-700 hover:bg-neutral-100'
                  )}
                  onClick={() => setSelectedCategory('all')}
                >
                  <span>All Items</span>
                  <span className={cn('float-right text-xs', selectedCategory === 'all' ? 'text-white/90' : 'text-neutral-400')}>
                    {totalItems}
                  </span>
                </button>

                {filteredCategories.map((category) => {
                  const isActive = selectedCategory === category.id;
                  return (
                    <button
                      key={category.id}
                      className={cn(
                        'w-full rounded-xl px-3 py-2 text-left text-sm font-semibold transition-colors',
                        isActive ? 'bg-primary text-white' : 'text-neutral-700 hover:bg-neutral-100'
                      )}
                      onClick={() => setSelectedCategory(category.id)}
                    >
                      <span className="truncate inline-block max-w-[170px] align-middle">{category.name}</span>
                      <span className={cn('float-right text-xs', isActive ? 'text-white/90' : 'text-neutral-400')}>
                        {category.items?.length || 0}
                      </span>
                    </button>
                  );
                })}

                {filteredCategories.length === 0 && (
                  <p className="text-xs text-neutral-500 px-2 py-3">No categories match this search.</p>
                )}
              </div>

              <Button
                fullWidth
                variant="outline"
                size="sm"
                leftIcon={<Plus className="w-4 h-4" />}
                onClick={() => setShowAddCategory(true)}
              >
                Add Category
              </Button>
            </CardContent>
          </Card>

          <div className="space-y-4">
            <div className="rounded-2xl border border-neutral-200 bg-white p-4 flex items-center justify-between">
              <div>
                <p className="text-xs uppercase tracking-[0.12em] font-bold text-neutral-400">Category View</p>
                <h2 className="text-2xl font-heading font-black text-neutral-900 mt-1">{activeCategoryName}</h2>
              </div>
              <Badge variant="secondary" className="font-bold">
                {visibleItems.length} visible
              </Badge>
            </div>

            {visibleItems.length === 0 ? (
              <Card className="border-neutral-200">
                <CardContent className="py-16 text-center">
                  <ChefHat className="w-12 h-12 text-neutral-300 mx-auto mb-4" />
                  <h3 className="text-lg font-semibold text-neutral-900">No items in this view</h3>
                  <p className="text-sm text-neutral-600 mt-2 mb-5">
                    Add an item to start building your menu collection.
                  </p>
                  <Button onClick={openCreateEditor} leftIcon={<Plus className="w-4 h-4" />}>
                    Add Menu Item
                  </Button>
                </CardContent>
              </Card>
            ) : (
              <div className="grid gap-4 md:grid-cols-2">
                {visibleItems.map((item) => {
                  const prep = item.preparationTime ?? 0;
                  const primaryPrice = getPrimaryItemPrice(item);
                  const portionBreakdown = getPortionLabel(item);
                  return (
                    <motion.article
                      key={item.id}
                      layout
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      className="overflow-hidden rounded-2xl border border-neutral-200 bg-white shadow-sm"
                    >
                      <div className="relative h-44 bg-neutral-100">
                        {item.imageUrl ? (
                          <img
                            src={item.imageUrl}
                            alt={item.name}
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <div className="h-full w-full bg-gradient-to-br from-neutral-100 via-neutral-200 to-neutral-100 flex items-center justify-center">
                            <ChefHat className="w-8 h-8 text-neutral-400" />
                          </div>
                        )}

                        <div className="absolute left-3 top-3 flex flex-wrap items-center gap-2">
                          {item.isPopular && (
                            <Badge variant="secondary" className="bg-accent-100 text-accent-800 border-accent-200">
                              <Sparkles className="w-3 h-3 mr-1" />
                              AI Recommended
                            </Badge>
                          )}
                          <Badge variant="default" className="bg-white/90 text-neutral-700 border-neutral-200">
                            {item.categoryName}
                          </Badge>
                        </div>

                        <button
                          className="absolute right-3 top-3 h-9 w-9 rounded-xl bg-white/90 border border-neutral-200 flex items-center justify-center text-neutral-600 hover:text-primary hover:border-primary/40 transition-colors"
                          onClick={() => openEditEditor(item)}
                          type="button"
                        >
                          <Edit2 className="w-4 h-4" />
                        </button>
                      </div>

                      <div className="p-4 space-y-3">
                        <div className="flex items-start justify-between gap-3">
                          <h3 className="font-bold text-lg text-neutral-900 leading-tight">{item.name}</h3>
                          <span className="font-black text-primary text-lg whitespace-nowrap">{formatCurrency(primaryPrice)}</span>
                        </div>

                        <p className="text-sm text-neutral-600 leading-relaxed min-h-[40px]">
                          {item.description || 'No description provided.'}
                        </p>

                        {portionBreakdown.length > 0 && (
                          <div className="rounded-lg border border-neutral-200 bg-neutral-50 px-2.5 py-2 text-xs font-semibold text-neutral-600">
                            {portionBreakdown.join(' | ')}
                          </div>
                        )}

                        <div className="flex flex-wrap gap-1.5">
                          {(item.dietaryTags || []).slice(0, 3).map((tag) => (
                            <Badge key={tag} variant="default" size="sm" className="capitalize">
                              {tag}
                            </Badge>
                          ))}
                        </div>

                        <div className="flex items-center justify-between text-xs font-semibold text-neutral-500">
                          <div className="flex items-center gap-1">
                            <Clock3 className="w-3.5 h-3.5" />
                            <span>{prep}m Prep</span>
                          </div>
                          <div className="flex items-center gap-1">
                            <CheckCircle2 className={cn('w-3.5 h-3.5', item.isAvailable ? 'text-success' : 'text-neutral-400')} />
                            <span>{item.isAvailable ? 'Available' : 'Unavailable'}</span>
                          </div>
                        </div>

                        <div className="flex gap-2 pt-1">
                          <Button variant="ghost" size="sm" className="flex-1" onClick={() => openEditEditor(item)}>
                            Edit
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            className="flex-1"
                            onClick={() => toggleAvailability(item)}
                            isLoading={updateItemMutation.isPending}
                          >
                            {item.isAvailable ? 'Hide' : 'Show'}
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            className="text-error hover:bg-error/10 hover:text-error"
                            onClick={() => setDeleteConfirm({ show: true, item })}
                          >
                            <Trash2 className="w-4 h-4" />
                          </Button>
                        </div>
                      </div>
                    </motion.article>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      <Modal
        isOpen={showAddCategory}
        onClose={() => setShowAddCategory(false)}
        title="Add Category"
        size="md"
      >
        <form
          className="space-y-4"
          onSubmit={(event) => {
            event.preventDefault();
            const categoryName = newCategory.name.trim();
            if (!categoryName) {
              toast.error('Category name is required');
              return;
            }
            addCategoryMutation.mutate({
              name: categoryName,
              description: newCategory.description.trim() || undefined,
            });
          }}
        >
          <Input
            label="Category Name"
            value={newCategory.name}
            onChange={(event) => setNewCategory((prev) => ({ ...prev, name: event.target.value }))}
            placeholder="e.g., Starters, Signature Dishes"
            required
          />
          <div>
            <label className="block text-sm font-semibold text-neutral-700 mb-2">Description (Optional)</label>
            <textarea
              value={newCategory.description}
              onChange={(event) => setNewCategory((prev) => ({ ...prev, description: event.target.value }))}
              rows={3}
              placeholder="Short category description"
              className="w-full rounded-xl border border-neutral-200 bg-white px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary/30 resize-none"
            />
          </div>
          <div className="flex gap-3 pt-2">
            <Button type="button" fullWidth variant="outline" onClick={() => setShowAddCategory(false)}>
              Cancel
            </Button>
            <Button type="submit" fullWidth isLoading={addCategoryMutation.isPending}>
              Create Category
            </Button>
          </div>
        </form>
      </Modal>

      <Modal
        isOpen={showEditor}
        onClose={handleEditorClose}
        size="xl"
        showCloseButton={false}
        contentClassName="p-0"
      >
        <form className="max-h-[88vh] overflow-y-auto" onSubmit={submitEditor}>
          <div className="flex items-center justify-between px-4 py-3 border-b border-neutral-200 bg-neutral-50">
            <span className="text-[11px] font-black uppercase tracking-[0.16em] text-neutral-500">
              {currentCategoryLabel}
            </span>
            <button
              type="button"
              onClick={handleEditorClose}
              className="h-8 w-8 rounded-lg border border-neutral-200 bg-white text-neutral-500 hover:text-neutral-700 hover:bg-neutral-100 transition-colors flex items-center justify-center"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="h-40 bg-neutral-100">
            {editorDraft.imageUrl ? (
              <img src={editorDraft.imageUrl} alt={editorDraft.name || 'Menu item'} className="h-full w-full object-cover" />
            ) : (
              <div className="h-full w-full bg-gradient-to-br from-neutral-100 via-neutral-200 to-neutral-100 flex items-center justify-center">
                <ChefHat className="w-10 h-10 text-neutral-400" />
              </div>
            )}
          </div>

          <div className="p-6 space-y-5">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="text-3xl font-heading font-black text-neutral-900 tracking-tight">
                  {editorDraft.name || 'New Menu Item'}
                </h2>
                <p className="text-sm text-neutral-500 mt-1">
                  Configure item details, AI metadata, and platform visibility.
                </p>
              </div>

              <label className="inline-flex items-center gap-2 text-sm font-semibold text-neutral-600">
                <span>Available</span>
                <input
                  type="checkbox"
                  checked={editorDraft.isAvailable}
                  onChange={(event) => {
                    const checked = event.target.checked;
                    setEditorDraft((prev) => ({ ...prev, isAvailable: checked }));
                  }}
                  className="h-4 w-4 accent-primary"
                />
              </label>
            </div>

            {editorMode === 'create' && (
              <div>
                <label className="block text-sm font-semibold text-neutral-700 mb-2">Category</label>
                <select
                  value={editorDraft.categoryId}
                  onChange={(event) => {
                    const value = event.target.value;
                    setEditorDraft((prev) => ({ ...prev, categoryId: value }));
                  }}
                  className="w-full rounded-xl border border-neutral-200 bg-white px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary/30"
                  required
                >
                  {categories.map((category) => (
                    <option key={category.id} value={category.id}>
                      {category.name}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="grid gap-4 md:grid-cols-2">
              <Input
                label="Item Name"
                value={editorDraft.name}
                onChange={(event) => {
                  const value = event.target.value;
                  setEditorDraft((prev) => ({ ...prev, name: value }));
                }}
                placeholder="Truffle Infused Wagyu Sliders"
                required
              />

              <Input
                label={'Default Price (\u20B9)'}
                type="number"
                min="0"
                step="0.01"
                value={editorDraft.price}
                onChange={(event) => {
                  const value = event.target.value;
                  setEditorDraft((prev) => ({
                    ...prev,
                    price: value === '' ? '' : Number(value),
                  }));
                }}
                placeholder="Optional fallback price"
              />
            </div>

            <div className="rounded-2xl border border-neutral-200 bg-neutral-50 p-4">
              <p className="text-sm font-bold text-neutral-800">Portion Pricing</p>
              <p className="text-xs text-neutral-500 mt-1">
                Add prices for Quarter/Half/Full so you do not need separate menu items.
              </p>

              <div className="mt-3 grid gap-3 md:grid-cols-3">
                {portionOptions.map(({ key, label }) => (
                  <Input
                    key={key}
                    label={`${label} (${"\u20B9"})`}
                    type="number"
                    min="0"
                    step="0.01"
                    value={editorDraft.portionPrices[key]}
                    onChange={(event) => {
                      const value = event.target.value;
                      setEditorDraft((prev) => ({
                        ...prev,
                        portionPrices: {
                          ...prev.portionPrices,
                          [key]: value === '' ? '' : Number(value),
                        },
                      }));
                    }}
                    placeholder={`Optional ${label.toLowerCase()} price`}
                  />
                ))}
              </div>
            </div>

            <div>
              <label className="block text-sm font-semibold text-neutral-700 mb-2">Description</label>
              <textarea
                value={editorDraft.description}
                onChange={(event) => {
                  const value = event.target.value;
                  setEditorDraft((prev) => ({ ...prev, description: value }));
                }}
                rows={3}
                placeholder="Describe flavor profile, ingredients, and plating notes"
                className="w-full rounded-xl border border-neutral-200 bg-white px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary/30 resize-none"
              />
            </div>

            <Input
              label="Image URL (Optional)"
              value={editorDraft.imageUrl}
              onChange={(event) => {
                const value = event.target.value;
                setEditorDraft((prev) => ({ ...prev, imageUrl: value }));
              }}
              placeholder="https://images.example.com/dish.jpg"
            />

            <div className="rounded-2xl border border-primary-100 bg-primary-50/45 p-4">
              <div className="flex items-center gap-2 text-primary-800 font-bold text-base">
                <Sparkles className="w-4 h-4" />
                AI Performance Optimization
              </div>

              <div className="mt-4 grid gap-4 md:grid-cols-2">
                <div>
                  <Input
                    label="Target Prep Time (Mins)"
                    type="number"
                    min="0"
                    value={editorDraft.preparationTime}
                    onChange={(event) => {
                      const value = event.target.value;
                      setEditorDraft((prev) => ({
                        ...prev,
                        preparationTime: value === '' ? '' : Number(value),
                      }));
                    }}
                    leftIcon={<Clock3 className="w-4 h-4" />}
                    placeholder="12"
                  />
                  <p className="text-xs text-neutral-500 mt-2 leading-relaxed">
                    This value helps our AI accurately predict queue wait times for guests.
                  </p>
                </div>

                <div className="rounded-xl border border-neutral-200 bg-white px-4 py-3">
                  <p className="text-xs font-bold uppercase tracking-[0.12em] text-neutral-400">
                    Recommendation Engine
                  </p>
                  <div className="mt-2 flex items-center justify-between gap-4">
                    <div>
                      <p className="font-semibold text-neutral-800">Promote Item</p>
                      <p className="text-xs text-neutral-500">Show in AI-discovery feeds</p>
                    </div>
                    <input
                      type="checkbox"
                      checked={editorDraft.isPopular}
                      onChange={(event) => {
                        const checked = event.target.checked;
                        setEditorDraft((prev) => ({ ...prev, isPopular: checked }));
                      }}
                      className="h-4 w-4 accent-primary"
                    />
                  </div>
                </div>
              </div>
            </div>

            <div className="border-y border-neutral-200">
              <button
                type="button"
                onClick={() => setShowNutritionPanel((prev) => !prev)}
                className="w-full py-3 flex items-center justify-between text-sm font-semibold text-neutral-700"
              >
                <span>Nutritional Info & Allergens</span>
                {showNutritionPanel ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
              </button>
              <AnimatePresence>
                {showNutritionPanel && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    exit={{ opacity: 0, height: 0 }}
                    className="pb-4 space-y-3"
                  >
                    <textarea
                      value={editorDraft.nutritionNotes}
                      onChange={(event) => {
                        const value = event.target.value;
                        setEditorDraft((prev) => ({ ...prev, nutritionNotes: value }));
                      }}
                      rows={2}
                      placeholder="Optional nutrition notes"
                      className="w-full rounded-xl border border-neutral-200 bg-white px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary/30 resize-none"
                    />

                    <div className="flex flex-wrap gap-2">
                      {allergenOptions.map((option) => {
                        const active = editorDraft.allergens.includes(option);
                        return (
                          <button
                            key={option}
                            type="button"
                            onClick={() => toggleValue('allergens', option)}
                            className={cn(
                              'px-3 py-1 rounded-full text-xs font-semibold capitalize border transition-colors',
                              active
                                ? 'bg-warning text-amber-900 border-amber-200'
                                : 'bg-white text-neutral-600 border-neutral-200 hover:border-neutral-300'
                            )}
                          >
                            {option}
                          </button>
                        );
                      })}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            <div className="border-b border-neutral-200">
              <button
                type="button"
                onClick={() => setShowAddonsPanel((prev) => !prev)}
                className="w-full py-3 flex items-center justify-between text-sm font-semibold text-neutral-700"
              >
                <span>Customization Options (Add-ons)</span>
                {showAddonsPanel ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
              </button>
              <AnimatePresence>
                {showAddonsPanel && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    exit={{ opacity: 0, height: 0 }}
                    className="pb-4 space-y-3"
                  >
                    <textarea
                      value={editorDraft.addonNotes}
                      onChange={(event) => {
                        const value = event.target.value;
                        setEditorDraft((prev) => ({ ...prev, addonNotes: value }));
                      }}
                      rows={2}
                      placeholder="Optional notes for staff-facing add-ons"
                      className="w-full rounded-xl border border-neutral-200 bg-white px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary/30 resize-none"
                    />

                    <div className="flex flex-wrap gap-2">
                      {dietaryOptions.map((option) => {
                        const active = editorDraft.dietaryTags.includes(option);
                        return (
                          <button
                            key={option}
                            type="button"
                            onClick={() => toggleValue('dietaryTags', option)}
                            className={cn(
                              'px-3 py-1 rounded-full text-xs font-semibold capitalize border transition-colors',
                              active
                                ? 'bg-primary text-white border-primary'
                                : 'bg-white text-neutral-600 border-neutral-200 hover:border-neutral-300'
                            )}
                          >
                            {option}
                          </button>
                        );
                      })}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            <div className="pt-2 flex items-center justify-between gap-3">
              {editorMode === 'edit' && editorDraft.id ? (
                <button
                  type="button"
                  className="text-sm font-semibold text-error hover:text-error-dark transition-colors"
                  onClick={() => {
                    const currentItem = allItems.find((item) => item.id === editorDraft.id) || null;
                    if (currentItem) {
                      setDeleteConfirm({ show: true, item: currentItem });
                    }
                    setShowEditor(false);
                  }}
                >
                  Delete Item
                </button>
              ) : (
                <span />
              )}

              <div className="flex items-center gap-2">
                <Button type="button" variant="outline" onClick={handleEditorClose}>
                  Discard
                </Button>
                <Button
                  type="submit"
                  isLoading={addItemMutation.isPending || updateItemMutation.isPending}
                >
                  {editorMode === 'edit' ? 'Save Changes' : 'Create Item'}
                </Button>
              </div>
            </div>
          </div>
        </form>
      </Modal>

      <Modal
        isOpen={deleteConfirm.show}
        onClose={() => setDeleteConfirm({ show: false, item: null })}
        title="Delete Item"
        size="sm"
      >
        <div className="space-y-4">
          <p className="text-sm text-neutral-600">
            Permanently delete <strong>{deleteConfirm.item?.name}</strong>? This will also remove its related order items.
          </p>
          <div className="flex gap-2">
            <Button
              type="button"
              variant="outline"
              fullWidth
              onClick={() => setDeleteConfirm({ show: false, item: null })}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="danger"
              fullWidth
              isLoading={deleteItemMutation.isPending}
              onClick={() => {
                if (!deleteConfirm.item) return;
                deleteItemMutation.mutate(deleteConfirm.item.id);
              }}
            >
              Delete
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
