import { create } from 'zustand';
import { CartItem, MenuItem } from '@/types';

interface CartState {
  items: CartItem[];
  restaurantId: string | null;
  addItem: (menuItem: MenuItem, quantity?: number, notes?: string) => void;
  updateQuantity: (menuItemId: string, quantity: number) => void;
  removeItem: (menuItemId: string) => void;
  clearCart: () => void;
  setRestaurant: (restaurantId: string) => void;
  getTotalItems: () => number;
  getTotalAmount: () => number;
}

export const useCartStore = create<CartState>((set, get) => ({
  items: [],
  restaurantId: null,

  addItem: (menuItem, quantity = 1, notes) => {
    const { items, restaurantId } = get();
    
    // If adding from different restaurant, clear cart first
    if (restaurantId && restaurantId !== menuItem.restaurantId) {
      set({ items: [], restaurantId: menuItem.restaurantId });
    }
    
    // Set restaurant ID if not set
    if (!restaurantId) {
      set({ restaurantId: menuItem.restaurantId });
    }

    const existingItem = items.find((item) => item.menuItem.id === menuItem.id);
    
    if (existingItem) {
      set({
        items: items.map((item) =>
          item.menuItem.id === menuItem.id
            ? { ...item, quantity: item.quantity + quantity }
            : item
        ),
      });
    } else {
      set({
        items: [...items, { menuItem, quantity, notes }],
        restaurantId: menuItem.restaurantId,
      });
    }
  },

  updateQuantity: (menuItemId, quantity) => {
    if (quantity <= 0) {
      get().removeItem(menuItemId);
      return;
    }

    set((state) => ({
      items: state.items.map((item) =>
        item.menuItem.id === menuItemId ? { ...item, quantity } : item
      ),
    }));
  },

  removeItem: (menuItemId) => {
    set((state) => ({
      items: state.items.filter((item) => item.menuItem.id !== menuItemId),
    }));
  },

  clearCart: () => set({ items: [], restaurantId: null }),

  setRestaurant: (restaurantId) => set({ restaurantId }),

  getTotalItems: () => {
    return get().items.reduce((total, item) => total + item.quantity, 0);
  },

  getTotalAmount: () => {
    return get().items.reduce(
      (total, item) => total + item.menuItem.price * item.quantity,
      0
    );
  },
}));
