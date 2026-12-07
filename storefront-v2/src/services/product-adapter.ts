import { resolveBackendUrl } from "@/services/api-client";
import type {
  ApiCatalogResponseDto,
  ApiColorOptionDto,
  ApiMediaSetDto,
  ApiProductDto,
  CatalogResponse,
  Product,
  ProductColorOption,
  ProductImageAsset,
  ProductVariant,
  SizeCode,
} from "@/types/product";

interface BackofficeMediaNode {
  url?: string;
  width?: number;
  height?: number;
  body_width?: number;
}

interface BackofficeMediaSet {
  front?: BackofficeMediaNode;
  back?: BackofficeMediaNode;
  side?: BackofficeMediaNode;
}

interface BackofficeVariantDto {
  id: number;
  sku: string;
  title?: string;
  color?: {
    name?: string;
    hex?: string;
    image?: string | null;
    back_image?: string | null;
    side_image?: string | null;
  };
  size?: string;
  price: number;
  compare_at_price?: number | null;
  weight_grams?: number | null;
  available_stock?: number;
  is_in_stock?: boolean;
}

export interface BackofficeProductDto {
  id: number | string;
  name: string;
  slug: string;
  subtitle?: string | null;
  description?: string | null;
  material?: string | null;
  fit?: string | null;
  care_instructions?: string | null;
  specifications?: Record<string, unknown> | null;
  category?: {
    id?: number;
    name?: string;
    slug?: string;
  } | null;
  featured_image_url?: string | null;
  price?: {
    min?: number;
    max?: number;
    compare_at?: number | null;
    discount_percentage?: number;
  };
  variants?: BackofficeVariantDto[];
  wardrobe_meta?: {
    sort_order?: number;
    care?: string;
    media?: BackofficeMediaSet | null;
    color_media?: Record<string, BackofficeMediaSet>;
  } | null;
}

export interface BackofficeCatalogResponseDto {
  success?: boolean;
  data: Array<BackofficeProductDto | ApiProductDto>;
  meta?: {
    total?: number;
    current_page?: number;
    per_page?: number;
    page?: number;
    page_size?: number;
  };
}

function mapImageAsset(raw: {
  url: string;
  width: number;
  height: number;
  body_width?: number;
}): ProductImageAsset {
  return {
    url: resolveBackendUrl(raw.url),
    width: raw.width,
    height: raw.height,
    bodyWidth: raw.body_width ?? raw.width,
  };
}

function normalizeMediaSet(
  set: BackofficeMediaSet | null | undefined,
  fallbackUrl: string,
): ProductColorOption["images"] {
  const safeFallback = resolveBackendUrl(fallbackUrl) || "/images/front-1.webp";
  const frontUrl = set?.front?.url ? resolveBackendUrl(set.front.url) : safeFallback;
  const backUrl = set?.back?.url ? resolveBackendUrl(set.back.url) : frontUrl;
  const sideUrl = set?.side?.url ? resolveBackendUrl(set.side.url) : frontUrl;

  return {
    front: {
      url: frontUrl,
      width: set?.front?.width ?? 420,
      height: set?.front?.height ?? 535,
      bodyWidth: set?.front?.body_width ?? 380,
    },
    back: {
      url: backUrl,
      width: set?.back?.width ?? 420,
      height: set?.back?.height ?? 535,
      bodyWidth: set?.back?.body_width ?? 380,
    },
    side: {
      url: sideUrl,
      width: set?.side?.width ?? 138,
      height: set?.side?.height ?? 542,
      bodyWidth: set?.side?.body_width ?? 98,
    },
  };
}

function mapCategory(slug?: string): Product["category"] {
  const normalized = (slug ?? "").toLowerCase();
  if (normalized === "tees" || normalized === "t-shirts") return "tees";
  if (normalized === "shirts") return "shirts";
  if (normalized === "knitwear") return "knitwear";
  if (normalized === "fleece" || normalized === "outerwear") return "fleece";
  return "tees";
}

const LETTER_SIZE_ORDER = ["XS", "S", "M", "L", "XL", "XXL", "XXXL", "ALL SIZE"];

function normalizeSize(rawSize?: string): SizeCode {
  const trimmed = (rawSize ?? "M").trim();
  if (!trimmed) return "M";
  if (/^\d+$/.test(trimmed)) return trimmed;
  if (trimmed.toLowerCase() === "all size") return "All Size";
  return trimmed.toUpperCase();
}

function compareSizes(a: string, b: string): number {
  const aNum = /^\d+$/.test(a);
  const bNum = /^\d+$/.test(b);
  if (aNum && bNum) return Number(a) - Number(b);
  if (aNum) return 1;
  if (bNum) return -1;

  const aIdx = LETTER_SIZE_ORDER.indexOf(a.toUpperCase());
  const bIdx = LETTER_SIZE_ORDER.indexOf(b.toUpperCase());
  if (aIdx !== -1 && bIdx !== -1) return aIdx - bIdx;
  if (aIdx !== -1) return -1;
  if (bIdx !== -1) return 1;
  return a.localeCompare(b);
}

function isBackofficeProduct(
  raw: BackofficeProductDto | ApiProductDto,
): raw is BackofficeProductDto {
  return "name" in raw && !("title" in raw);
}

function mapBackofficeProductToDomain(dto: BackofficeProductDto): Product {
  const specs = (dto.specifications ?? {}) as Record<string, unknown>;
  const meta = dto.wardrobe_meta ?? null;
  const basePrice = Number(dto.price?.min ?? dto.variants?.[0]?.price ?? 0);
  const fallbackImage = dto.featured_image_url || "/images/front-1.webp";

  const variantsList = dto.variants ?? [];
  const colorGroups = new Map<string, BackofficeVariantDto[]>();

  for (const v of variantsList) {
    const colorName = v.color?.name?.trim() || dto.subtitle?.trim() || "Default";
    const key = colorName.toLowerCase();
    const list = colorGroups.get(key) ?? [];
    list.push(v);
    colorGroups.set(key, list);
  }

  const colors: ProductColorOption[] = [];
  if (colorGroups.size === 0) {
    colors.push({
      colorId: "default",
      colorName: dto.subtitle || "Default",
      swatchHex: "#1f1f20",
      images: normalizeMediaSet(meta?.media, fallbackImage),
      variants: [],
      hasAvailableStock: false,
    });
  } else {
    for (const [colorKey, group] of colorGroups.entries()) {
      const first = group[0];
      const colorId = colorKey.replace(/\s+/g, "-");
      const colorMedia =
        meta?.color_media?.[colorId] ??
        meta?.media ??
        null;
      const colorImageFallback = first.color?.image || fallbackImage;

      const mappedVariants: ProductVariant[] = group.map((v) => {
        const stockQty = Number(v.available_stock ?? 0);
        const vPrice = Number(v.price);
        const vCompare = v.compare_at_price ? Number(v.compare_at_price) : undefined;
        return {
          variantId: Number(v.id),
          sku: v.sku,
          size: normalizeSize(v.size),
          stockQty,
          isAvailable: stockQty > 0,
          priceOverride: vPrice !== basePrice ? vPrice : undefined,
          compareAtPrice: vCompare && vCompare > vPrice ? vCompare : undefined,
          weightGrams: v.weight_grams ? Number(v.weight_grams) : undefined,
        };
      });

      // Keep letter sizes (XS..XXXL) and numeric sizes (28..40) cleanly ordered
      mappedVariants.sort((a, b) => compareSizes(a.size, b.size));

      const colorCompare = mappedVariants.find((v) => v.compareAtPrice)?.compareAtPrice;

      colors.push({
        colorId,
        colorName: first.color?.name?.trim() || "Default",
        swatchHex: first.color?.hex || "#1f1f20",
        images: normalizeMediaSet(colorMedia, colorImageFallback),
        variants: mappedVariants,
        hasAvailableStock: mappedVariants.some((v) => v.isAvailable),
        compareAtPrice: colorCompare,
      });
    }
  }

  const primary = colors[0];
  const sortOrder = Number(meta?.sort_order ?? specs.sort_order ?? dto.id ?? 99);
  const rawCompareAt = dto.price?.compare_at ? Number(dto.price.compare_at) : primary.compareAtPrice;
  const compareAtPrice = rawCompareAt && rawCompareAt > basePrice ? rawCompareAt : undefined;
  const discountPercentage =
    compareAtPrice && compareAtPrice > basePrice
      ? Math.round(((compareAtPrice - basePrice) / compareAtPrice) * 100)
      : undefined;

  return {
    id: String(dto.id),
    slug: dto.slug,
    indexNumber: Number.isFinite(sortOrder) ? sortOrder : 99,
    name: dto.name,
    description: dto.description || "",
    price: basePrice,
    compareAtPrice,
    discountPercentage,
    currency: "IDR",
    colorName: primary.colorName,
    swatchHex: primary.swatchHex,
    category: mapCategory(dto.category?.slug),
    specs: {
      fabric: String(dto.material ?? specs.Fabric ?? specs.Material ?? "100% cotton"),
      fit: String(dto.fit ?? specs.Fit ?? specs.Cutting ?? "Regular"),
      care: String(dto.care_instructions ?? meta?.care ?? specs.Care ?? specs.Perawatan ?? "30° wash"),
    },
    images: primary.images,
    variants: primary.variants,
    colors,
    hasAvailableStock: colors.some((c) => c.hasAvailableStock),
  };
}

function mapColorOption(opt: ApiColorOptionDto): ProductColorOption {
  const variants: ProductVariant[] = opt.skus.map((sku) => ({
    sku: sku.sku,
    size: sku.size,
    stockQty: sku.stock_qty,
    isAvailable: sku.stock_qty > 0,
    priceOverride: sku.price_override,
  }));

  return {
    colorId: opt.color_id,
    colorName: opt.color_label,
    swatchHex: opt.color_hex,
    images: {
      front: mapImageAsset(opt.media.front),
      back: mapImageAsset(opt.media.back),
      side: mapImageAsset(opt.media.side),
    },
    variants,
    hasAvailableStock: variants.some((v) => v.isAvailable),
  };
}

export function mapApiProductToDomain(
  dto: ApiProductDto | BackofficeProductDto,
): Product {
  if (isBackofficeProduct(dto)) {
    return mapBackofficeProductToDomain(dto);
  }

  const rawColors: ApiColorOptionDto[] =
    dto.color_options && dto.color_options.length > 0
      ? dto.color_options
      : [
          {
            color_id: dto.color_label.toLowerCase().replace(/\s+/g, "-"),
            color_label: dto.color_label,
            color_hex: dto.color_hex,
            media: dto.media as ApiMediaSetDto,
            skus: dto.skus,
          },
        ];

  const colors = rawColors.map(mapColorOption);
  const primary = colors[0];

  return {
    id: dto.id,
    slug: dto.slug,
    indexNumber: dto.sort_order,
    name: dto.title,
    description: dto.description,
    price: dto.base_price,
    currency: dto.currency,
    colorName: primary.colorName,
    swatchHex: primary.swatchHex,
    category: dto.category,
    specs: {
      fabric: dto.attributes.fabric,
      fit: dto.attributes.fit,
      care: dto.attributes.care,
    },
    images: primary.images,
    variants: primary.variants,
    colors,
    hasAvailableStock: colors.some((c) => c.hasAvailableStock),
  };
}

export function mapApiCatalogToDomain(
  dto: ApiCatalogResponseDto | BackofficeCatalogResponseDto,
): CatalogResponse {
  const items = dto.data
    .map(mapApiProductToDomain)
    .sort((a, b) => a.indexNumber - b.indexNumber);

  return {
    items,
    total: dto.meta?.total ?? items.length,
    page:
      (dto.meta as { current_page?: number; page?: number } | undefined)
        ?.current_page ??
      (dto.meta as { page?: number } | undefined)?.page ??
      1,
    pageSize:
      (dto.meta as { per_page?: number; page_size?: number } | undefined)
        ?.per_page ??
      (dto.meta as { page_size?: number } | undefined)?.page_size ??
      items.length,
  };
}
