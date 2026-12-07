"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { SizeCode } from "@/types/product";

export interface CartItem {
  productId: string;
  variantId?: number;
  slug: string;
  sku: string;
  name: string;
  colorName: string;
  size: SizeCode;
  unitPrice: number;
  compareAtPrice?: number;
  currency?: "USD" | "IDR";
  weightGrams?: number;
  imageUrl: string;
  quantity: number;
}

export interface FlyToBagEvent {
  id: number;
  imageUrl: string;
  label: string;
  fromRect?: {
    left: number;
    top: number;
    width: number;
    height: number;
  } | null;
}

interface CartState {
  items: CartItem[];
  isDrawerOpen: boolean;
  lastAddedAt: number;
  flyEvent: FlyToBagEvent | null;
  addItem: (item: Omit<CartItem, "quantity">, quantity?: number) => void;
  triggerAddFeedback: (payload: Omit<FlyToBagEvent, "id">) => void;
  clearFlyEvent: (id: number) => void;
  updateQuantity: (sku: string, quantity: number) => void;
  removeItem: (sku: string) => void;
  clearCart: () => void;
  openDrawer: () => void;
  closeDrawer: () => void;
}

export const useCartStore = create<CartState>()(
  persist(
    (set) => ({
      items: [],
      isDrawerOpen: false,
      lastAddedAt: 0,
      flyEvent: null,
      addItem: (incoming, quantity = 1) =>
        set((state) => {
          const existing = state.items.find((i) => i.sku === incoming.sku);
          if (existing) {
            return {
              items: state.items.map((i) =>
                i.sku === incoming.sku
                  ? { ...i, quantity: i.quantity + quantity }
                  : i,
              ),
              lastAddedAt: Date.now(),
            };
          }
          return {
            items: [...state.items, { ...incoming, quantity }],
            lastAddedAt: Date.now(),
          };
        }),
      triggerAddFeedback: (payload) =>
        set({
          flyEvent: {
            ...payload,
            id: Date.now() + Math.floor(Math.random() * 1000),
          },
          lastAddedAt: Date.now(),
        }),
      clearFlyEvent: (id) =>
        set((state) =>
          state.flyEvent?.id === id ? { flyEvent: null } : state,
        ),
      updateQuantity: (sku, quantity) =>
        set((state) => ({
          items:
            quantity <= 0
              ? state.items.filter((i) => i.sku !== sku)
              : state.items.map((i) =>
                  i.sku === sku ? { ...i, quantity } : i,
                ),
        })),
      removeItem: (sku) =>
        set((state) => ({
          items: state.items.filter((i) => i.sku !== sku),
        })),
      clearCart: () => set({ items: [] }),
      openDrawer: () => set({ isDrawerOpen: true }),
      closeDrawer: () => set({ isDrawerOpen: false }),
    }),
    {
      name: "malega-store-cart",
      partialize: (state) => ({ items: state.items }),
    },
  ),
);
