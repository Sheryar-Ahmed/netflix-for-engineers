import {create} from 'zustand';

export const useCartStore = create((set) => ({
  cart: [],
  count: 0,
  addToCart: (product) => set((state) => ({
    cart: [...state.cart, product],
    count: state.count + 1,
  })),
  removeFromCart: (productId) => set((state) => ({
    cart: state.cart.filter((item) => item.id !== productId),
    count: state.count - 1,
  })),
}));