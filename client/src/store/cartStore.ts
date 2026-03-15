import { create } from 'zustand';
import { CartItem, MenuItem, PortionSize } from '@/types';
import { getCartItemId, getPortionPrice } from '@/utils/portionPricing';

interface CartState {
  items: CartItem[];
  restaurantId: string | null;
  addItem: (menuItem: MenuItem, quantity?: number, notes?: string, portionSize?: PortionSize) => void;
  updateQuantity: (menuItemId: string, quantity: number, portionSize?: PortionSize) => void;
  removeItem: (menuItemId: string, portionSize?: PortionSize) => void;
  getItemQuantity: (menuItemId: string, portionSize?: PortionSize) => number;
  clearCart: () => void;
  setRestaurant: (restaurantId: string) => void;
  getTotalItems: () => number;
  getTotalAmount: () => number;
}

export const useCartStore = create<CartState>((set, get) => ({
  items: [],
  restaurantId: null,

  addItem: (menuItem, quantity = 1, notes, portionSize) => {
    const { items, restaurantId } = get();
    const lineId = getCartItemId(menuItem.id, portionSize);
    const unitPrice = getPortionPrice(menuItem, portionSize);
    
    // If adding from different restaurant, clear cart first
    if (restaurantId && restaurantId !== menuItem.restaurantId) {
      set({ items: [], restaurantId: menuItem.restaurantId });
    }
    
    // Set restaurant ID if not set
    if (!restaurantId) {
      set({ restaurantId: menuItem.restaurantId });
    }

    const existingItem = items.find((item) => item.id === lineId);
    
    if (existingItem) {
      set({
        items: items.map((item) =>
          item.id === lineId
            ? { ...item, quantity: item.quantity + quantity }
            : item
        ),
      });
    } else {
      set({
        items: [
          ...items,
          {
            id: lineId,
            menuItem,
            quantity,
            unitPrice,
            portionSize,
            customizations: portionSize ? { portionSize } : undefined,
            notes,
          },
        ],
        restaurantId: menuItem.restaurantId,
      });
    }
  },

  updateQuantity: (menuItemId, quantity, portionSize) => {
    if (quantity <= 0) {
      get().removeItem(menuItemId, portionSize);
      return;
    }

    set((state) => ({
      items: state.items.map((item) =>
        item.menuItem.id === menuItemId && (portionSize === undefined || item.portionSize === portionSize)
          ? { ...item, quantity }
          : item
      ),
    }));
  },

  removeItem: (menuItemId, portionSize) => {
    set((state) => ({
      items: state.items.filter(
        (item) =>
          item.menuItem.id !== menuItemId ||
          (portionSize !== undefined && item.portionSize !== portionSize)
      ),
    }));
  },

  getItemQuantity: (menuItemId, portionSize) => {
    return get()
      .items.filter(
        (item) =>
          item.menuItem.id === menuItemId &&
          (portionSize === undefined || item.portionSize === portionSize)
      )
      .reduce((total, item) => total + item.quantity, 0);
  },

  clearCart: () => set({ items: [], restaurantId: null }),

  setRestaurant: (restaurantId) => set({ restaurantId }),

  getTotalItems: () => {
    return get().items.reduce((total, item) => total + item.quantity, 0);
  },

  getTotalAmount: () => {
    return get().items.reduce(
      (total, item) => total + item.unitPrice * item.quantity,
      0
    );
  },
}));
