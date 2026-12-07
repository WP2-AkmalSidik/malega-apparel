import { ApiError, apiFetch, setAuthToken } from "@/services/api-client";
import type {
  MemberOrderSummary,
  MemberProfile,
  MemberProfileDto,
  MemberVoucherInfo,
  MembershipTierInfo,
  SavedAddress,
  SavedAddressDto,
} from "@/types/member";
import type { AddressLabel } from "@/types/order";

const VALID_LABELS: AddressLabel[] = ["Rumah", "Kantor", "Apartemen", "Lainnya"];

function normalizeLabel(raw?: string): AddressLabel {
  const match = VALID_LABELS.find(
    (l) => l.toLowerCase() === (raw ?? "").trim().toLowerCase(),
  );
  return match ?? "Rumah";
}

export function mapSavedAddressDto(dto: SavedAddressDto): SavedAddress {
  return {
    id: dto.id || `addr_${Math.random().toString(36).slice(2, 10)}`,
    label: normalizeLabel(dto.label),
    recipientName: dto.recipient_name ?? dto.name ?? "",
    phone: dto.phone ?? "",
    province: dto.province ?? "DKI Jakarta",
    city: dto.city ?? "Jakarta Selatan",
    district: dto.district ?? "",
    subDistrict: dto.sub_district ?? "",
    postalCode: dto.postal_code ?? dto.postalCode ?? "",
    areaId: dto.area_id ?? dto.areaId ?? undefined,
    streetAddress: dto.street_address ?? dto.street ?? "",
    courierNote: dto.courier_note ?? undefined,
    isDefault: Boolean(dto.is_default ?? dto.isDefault ?? false),
  };
}

export function mapMemberProfileDto(dto: MemberProfileDto): MemberProfile {
  return {
    id: dto.id,
    name: dto.name,
    email: dto.email,
    phone: dto.phone ?? "",
    avatar: dto.avatar ?? null,
    membership_tier: dto.membership_tier || "Silver",
    marketing_opt_in: Boolean(dto.marketing_opt_in),
    total_orders: Number(dto.total_orders ?? 0),
    total_spend: Number(dto.total_spend ?? 0),
    formatted_spend: dto.formatted_spend,
    has_password: dto.has_password ?? true,
    wishlist: Array.isArray(dto.wishlist) ? dto.wishlist : [],
    saved_addresses: Array.isArray(dto.saved_addresses)
      ? dto.saved_addresses.map(mapSavedAddressDto)
      : [],
  };
}

function toAddressPayload(addr: Omit<SavedAddress, "id">) {
  return {
    label: addr.label,
    recipient_name: addr.recipientName.trim(),
    phone: addr.phone.trim(),
    province: addr.province.trim(),
    city: addr.city.trim(),
    district: addr.district.trim(),
    sub_district: addr.subDistrict.trim(),
    postal_code: addr.postalCode.trim(),
    area_id: addr.areaId?.trim() || undefined,
    street_address: addr.streetAddress.trim(),
    courier_note: addr.courierNote?.trim() || "",
    is_default: addr.isDefault,
  };
}

export const memberService = {
  async login(params: {
    emailOrPhone: string;
    password: string;
  }): Promise<{ token: string; customer: MemberProfile; message: string }> {
    const res = await apiFetch<{
      success: boolean;
      message: string;
      data: { token: string; customer: MemberProfileDto };
    }>("/customers/login", {
      method: "POST",
      body: {
        email_or_phone: params.emailOrPhone.trim(),
        password: params.password,
      },
    });
    setAuthToken(res.data.token);
    return {
      token: res.data.token,
      customer: mapMemberProfileDto(res.data.customer),
      message: res.message,
    };
  },

  async register(params: {
    name: string;
    email: string;
    phone: string;
    password: string;
    marketingOptIn?: boolean;
  }): Promise<{ token: string; customer: MemberProfile; message: string }> {
    const res = await apiFetch<{
      success: boolean;
      message: string;
      data: { token: string; customer: MemberProfileDto };
    }>("/customers/register", {
      method: "POST",
      body: {
        name: params.name.trim(),
        email: params.email.trim().toLowerCase(),
        phone: params.phone.trim(),
        password: params.password,
        marketing_opt_in: params.marketingOptIn ?? true,
      },
    });
    setAuthToken(res.data.token);
    return {
      token: res.data.token,
      customer: mapMemberProfileDto(res.data.customer),
      message: res.message,
    };
  },

  async loginWithGoogle(credential: string): Promise<{
    token: string;
    customer: MemberProfile;
    message: string;
  }> {
    const res = await apiFetch<{
      success: boolean;
      message: string;
      data: { token: string; customer: MemberProfileDto };
    }>("/customers/google", {
      method: "POST",
      body: { credential },
    });
    setAuthToken(res.data.token);
    return {
      token: res.data.token,
      customer: mapMemberProfileDto(res.data.customer),
      message: res.message,
    };
  },

  async getAuthConfig(): Promise<{
    google_enabled: boolean;
    google_client_id: string | null;
  }> {
    try {
      const res = await apiFetch<{
        success: boolean;
        data?: {
          google_enabled?: boolean;
          google_client_id?: string | null;
        };
      }>("/customers/auth-config");
      return {
        google_enabled: Boolean(res?.data?.google_enabled),
        google_client_id: res?.data?.google_client_id ?? null,
      };
    } catch {
      return { google_enabled: false, google_client_id: null };
    }
  },

  async logout(): Promise<void> {
    try {
      await apiFetch("/customers/logout", { method: "POST" });
    } catch {
      // Best-effort revocation; local session always clears
    } finally {
      setAuthToken(null);
    }
  },

  async fetchMe(): Promise<MemberProfile | null> {
    try {
      const res = await apiFetch<{
        success: boolean;
        data: MemberProfileDto;
      }>("/customers/me");
      if (res.success && res.data) {
        return mapMemberProfileDto(res.data);
      }
      return null;
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        return null;
      }
      throw err;
    }
  },

  async updateProfile(params: {
    name?: string;
    phone?: string;
    marketing_opt_in?: boolean;
  }): Promise<MemberProfile> {
    const res = await apiFetch<{
      success: boolean;
      data: MemberProfileDto;
    }>("/customers/profile", {
      method: "PUT",
      body: params,
    });
    return mapMemberProfileDto(res.data);
  },

  async updatePassword(params: {
    currentPassword?: string;
    password: string;
    passwordConfirmation: string;
  }): Promise<string> {
    const res = await apiFetch<{
      success: boolean;
      message: string;
    }>("/customers/password", {
      method: "PUT",
      body: {
        current_password: params.currentPassword || undefined,
        password: params.password,
        password_confirmation: params.passwordConfirmation,
      },
    });
    return res.message;
  },

  async addAddress(addr: Omit<SavedAddress, "id">): Promise<SavedAddress[]> {
    const res = await apiFetch<{
      success: boolean;
      data: { saved_addresses: SavedAddressDto[] };
    }>("/customers/addresses", {
      method: "POST",
      body: toAddressPayload(addr),
    });
    return (res.data.saved_addresses ?? []).map(mapSavedAddressDto);
  },

  async updateAddress(
    addressId: string,
    addr: Omit<SavedAddress, "id">,
  ): Promise<SavedAddress[]> {
    const res = await apiFetch<{
      success: boolean;
      data: { saved_addresses: SavedAddressDto[] };
    }>(`/customers/addresses/${encodeURIComponent(addressId)}`, {
      method: "PUT",
      body: toAddressPayload(addr),
    });
    return (res.data.saved_addresses ?? []).map(mapSavedAddressDto);
  },

  async deleteAddress(addressId: string): Promise<SavedAddress[]> {
    const res = await apiFetch<{
      success: boolean;
      data: { saved_addresses: SavedAddressDto[] };
    }>(`/customers/addresses/${encodeURIComponent(addressId)}`, {
      method: "DELETE",
    });
    return (res.data.saved_addresses ?? []).map(mapSavedAddressDto);
  },

  async setDefaultAddress(addressId: string): Promise<SavedAddress[]> {
    const res = await apiFetch<{
      success: boolean;
      data: { saved_addresses: SavedAddressDto[] };
    }>(`/customers/addresses/${encodeURIComponent(addressId)}/default`, {
      method: "PATCH",
    });
    return (res.data.saved_addresses ?? []).map(mapSavedAddressDto);
  },

  async getOrders(): Promise<MemberOrderSummary[]> {
    const res = await apiFetch<{
      success: boolean;
      data: MemberOrderSummary[];
    }>("/customers/orders");
    return Array.isArray(res.data) ? res.data : [];
  },

  async getPublicVouchers(): Promise<MemberVoucherInfo[]> {
    try {
      const res = await apiFetch<{
        success: boolean;
        data: MemberVoucherInfo[];
      }>("/vouchers/public");
      return Array.isArray(res.data) ? res.data : [];
    } catch {
      return [];
    }
  },

  async getMembershipTiers(): Promise<MembershipTierInfo[]> {
    try {
      const res = await apiFetch<{
        success: boolean;
        data: MembershipTierInfo[];
      }>("/membership-tiers");
      return Array.isArray(res.data) ? res.data : [];
    } catch {
      return [];
    }
  },
};
