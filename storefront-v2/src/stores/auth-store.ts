"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import { setAuthToken } from "@/services/api-client";
import type { MemberProfile } from "@/types/member";

interface AuthState {
  token: string | null;
  customer: MemberProfile | null;
  setSession: (token: string, customer: MemberProfile) => void;
  setCustomer: (customer: MemberProfile | null) => void;
  clearSession: () => void;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      token: null,
      customer: null,
      setSession: (token, customer) => {
        setAuthToken(token);
        set({ token, customer });
      },
      setCustomer: (customer) => {
        set({ customer });
      },
      clearSession: () => {
        setAuthToken(null);
        set({ token: null, customer: null });
      },
    }),
    {
      name: "malega_member_auth_v2",
      partialize: (state) => ({
        token: state.token,
        customer: state.customer,
      }),
      onRehydrateStorage: () => (state) => {
        if (state?.token) {
          setAuthToken(state.token);
        }
      },
    },
  ),
);
