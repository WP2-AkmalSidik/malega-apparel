"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useSyncExternalStore } from "react";
import { memberService } from "@/services/member-service";
import { useAuthStore } from "@/stores/auth-store";
import type { MemberProfile, SavedAddress } from "@/types/member";

const emptySubscribe = () => () => {};

export function useMember() {
  const queryClient = useQueryClient();
  const token = useAuthStore((s) => s.token);
  const customer = useAuthStore((s) => s.customer);
  const setSession = useAuthStore((s) => s.setSession);
  const setCustomer = useAuthStore((s) => s.setCustomer);
  const clearSession = useAuthStore((s) => s.clearSession);

  const mounted = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false,
  );

  const meQuery = useQuery<MemberProfile | null>({
    queryKey: ["member-me", token],
    queryFn: () => memberService.fetchMe(),
    enabled: mounted && Boolean(token),
    staleTime: 60_000,
    retry: false,
  });

  useEffect(() => {
    if (!mounted || !token) return;
    if (meQuery.isSuccess) {
      if (meQuery.data) {
        setCustomer(meQuery.data);
      } else {
        // Token rejected (401) or inactive customer -> clear stale client session
        clearSession();
      }
    }
  }, [mounted, token, meQuery.isSuccess, meQuery.data, setCustomer, clearSession]);

  const activeCustomer = mounted ? (meQuery.data ?? customer) : null;
  const isAuthenticated = Boolean(mounted && token && activeCustomer);

  const invalidateMemberQueries = useCallback(async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["member-me"] }),
      queryClient.invalidateQueries({ queryKey: ["member-orders"] }),
      queryClient.invalidateQueries({ queryKey: ["public-vouchers"] }),
    ]);
  }, [queryClient]);

  const login = useCallback(
    async (emailOrPhone: string, password: string) => {
      const res = await memberService.login({ emailOrPhone, password });
      setSession(res.token, res.customer);
      await invalidateMemberQueries();
      return res;
    },
    [setSession, invalidateMemberQueries],
  );

  const register = useCallback(
    async (params: {
      name: string;
      email: string;
      phone: string;
      password: string;
      marketingOptIn?: boolean;
    }) => {
      const res = await memberService.register(params);
      setSession(res.token, res.customer);
      await invalidateMemberQueries();
      return res;
    },
    [setSession, invalidateMemberQueries],
  );

  const loginWithGoogle = useCallback(
    async (credential: string) => {
      const res = await memberService.loginWithGoogle(credential);
      setSession(res.token, res.customer);
      await invalidateMemberQueries();
      return res;
    },
    [setSession, invalidateMemberQueries],
  );

  const logout = useCallback(async () => {
    await memberService.logout();
    clearSession();
    await queryClient.invalidateQueries({ queryKey: ["public-vouchers"] });
    queryClient.removeQueries({ queryKey: ["member-me"] });
    queryClient.removeQueries({ queryKey: ["member-orders"] });
  }, [clearSession, queryClient]);

  const syncSavedAddresses = useCallback(
    (savedAddresses: SavedAddress[]) => {
      if (!activeCustomer) return;
      const updated = { ...activeCustomer, saved_addresses: savedAddresses };
      setCustomer(updated);
      queryClient.setQueryData(["member-me", token], updated);
    },
    [activeCustomer, setCustomer, queryClient, token],
  );

  const addAddress = useCallback(
    async (addr: Omit<SavedAddress, "id">) => {
      const list = await memberService.addAddress(addr);
      syncSavedAddresses(list);
      return list;
    },
    [syncSavedAddresses],
  );

  const updateAddress = useCallback(
    async (addressId: string, addr: Omit<SavedAddress, "id">) => {
      const list = await memberService.updateAddress(addressId, addr);
      syncSavedAddresses(list);
      return list;
    },
    [syncSavedAddresses],
  );

  const deleteAddress = useCallback(
    async (addressId: string) => {
      const list = await memberService.deleteAddress(addressId);
      syncSavedAddresses(list);
      return list;
    },
    [syncSavedAddresses],
  );

  const setDefaultAddress = useCallback(
    async (addressId: string) => {
      const list = await memberService.setDefaultAddress(addressId);
      syncSavedAddresses(list);
      return list;
    },
    [syncSavedAddresses],
  );

  const updateProfile = useCallback(
    async (params: {
      name?: string;
      phone?: string;
      marketing_opt_in?: boolean;
    }) => {
      const updated = await memberService.updateProfile(params);
      setCustomer(updated);
      queryClient.setQueryData(["member-me", token], updated);
      return updated;
    },
    [setCustomer, queryClient, token],
  );

  const updatePassword = useCallback(
    async (params: {
      currentPassword?: string;
      password: string;
      passwordConfirmation: string;
    }) => {
      return memberService.updatePassword(params);
    },
    [],
  );

  return {
    mounted,
    token: mounted ? token : null,
    customer: activeCustomer,
    isAuthenticated,
    isRefreshingProfile: meQuery.isFetching,
    login,
    register,
    loginWithGoogle,
    logout,
    updateProfile,
    updatePassword,
    addAddress,
    updateAddress,
    deleteAddress,
    setDefaultAddress,
    refreshProfile: invalidateMemberQueries,
  };
}

export function usePublicVouchers() {
  const token = useAuthStore((s) => s.token);
  const mounted = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false,
  );

  return useQuery({
    queryKey: ["public-vouchers", mounted ? (token ?? "guest") : "ssr"],
    queryFn: () => memberService.getPublicVouchers(),
    enabled: mounted,
    staleTime: 60_000,
    placeholderData: [],
  });
}

export function useMembershipTiers() {
  return useQuery({
    queryKey: ["membership-tiers"],
    queryFn: () => memberService.getMembershipTiers(),
    staleTime: 5 * 60_000,
    placeholderData: [],
  });
}

export function useMemberOrders(enabled: boolean) {
  const token = useAuthStore((s) => s.token);

  return useQuery({
    queryKey: ["member-orders", token],
    queryFn: () => memberService.getOrders(),
    enabled: Boolean(enabled && token),
    staleTime: 30_000,
  });
}
