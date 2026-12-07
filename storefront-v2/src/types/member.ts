import type { AddressLabel } from "@/types/order";

export interface SavedAddressDto {
  id: string;
  label?: string;
  recipient_name?: string;
  name?: string;
  phone?: string;
  province?: string;
  city?: string;
  district?: string;
  sub_district?: string;
  postal_code?: string;
  postalCode?: string;
  area_id?: string | null;
  areaId?: string | null;
  street_address?: string;
  street?: string;
  courier_note?: string;
  is_default?: boolean;
  isDefault?: boolean;
}

export interface SavedAddress {
  id: string;
  label: AddressLabel;
  recipientName: string;
  phone: string;
  province: string;
  city: string;
  district: string;
  subDistrict: string;
  postalCode: string;
  areaId?: string;
  streetAddress: string;
  courierNote?: string;
  isDefault: boolean;
}

export interface MemberProfile {
  id: number;
  name: string;
  email: string;
  phone: string;
  avatar?: string | null;
  membership_tier: string;
  marketing_opt_in: boolean;
  total_orders: number;
  total_spend: number;
  formatted_spend?: string;
  has_password?: boolean;
  wishlist: string[];
  saved_addresses: SavedAddress[];
}

export interface MemberProfileDto
  extends Omit<MemberProfile, "saved_addresses"> {
  saved_addresses?: SavedAddressDto[];
}

export interface MemberVoucherInfo {
  id: number;
  code: string;
  title: string;
  name: string;
  description?: string | null;
  type: "percentage" | "fixed_amount" | "free_shipping" | string;
  amount: number;
  discount: number;
  formatted_discount: string;
  min_spend: number;
  max_discount?: number | null;
  usage_limit_per_user?: number | null;
  allow_guest: boolean;
  is_member_only: boolean;
  required_tier_name?: string | null;
  required_min_spend?: number;
  eligible: boolean;
  ineligible_reason?: string | null;
  used_by_customer?: number;
  valid_until?: string | null;
}

export interface MembershipTierPerk {
  icon?: string;
  title: string;
  desc?: string;
}

export interface MembershipTierInfo {
  id: number;
  name: string;
  slug: string;
  min_spend: number;
  formatted_min_spend: string;
  badge_text: string;
  badge_color: string;
  discount_label?: string | null;
  description?: string | null;
  perks: MembershipTierPerk[];
  order: number;
  voucher?: {
    id: number;
    code: string;
    name: string;
    type: string;
    amount: number;
    formatted_discount: string;
    min_order_amount: number;
  } | null;
}

export interface MemberOrderItemSummary {
  id: number;
  product_id?: number | null;
  product_name: string;
  title?: string | null;
  sku: string;
  price: number;
  quantity: number;
  subtotal: number;
  has_reviewed?: boolean;
}

export interface MemberOrderSummary {
  id: number;
  order_number: string;
  status: string;
  status_label: string;
  total_amount: number;
  formatted_total: string;
  created_at: string;
  items: MemberOrderItemSummary[];
  shipping?: {
    courier?: string;
    service?: string | null;
    waybill?: string;
    status?: string;
    status_label?: string;
    tracking_url?: string;
  } | null;
  payment?: {
    method?: string;
    method_name?: string;
    status?: string;
    payment_url?: string | null;
    reference?: string | null;
    paid_at?: string | null;
  } | null;
}
