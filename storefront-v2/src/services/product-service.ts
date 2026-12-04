import { MOCK_CATALOG_DTOS } from "@/data/mock-catalog";
import { apiFetch } from "@/services/api-client";
import {
  mapApiCatalogToDomain,
  mapApiProductToDomain,
  type BackofficeCatalogResponseDto,
  type BackofficeProductDto,
} from "@/services/product-adapter";
import type {
  ApiProductDto,
  CatalogQueryParams,
  CatalogResponse,
  Product,
} from "@/types/product";

export const productService = {
  async getCatalog(params: CatalogQueryParams = {}): Promise<CatalogResponse> {
    const searchParams = new URLSearchParams();
    if (params.category && params.category !== "all") {
      searchParams.set("category", params.category);
    }
    if (params.q?.trim()) {
      searchParams.set("search", params.q.trim());
    }
    searchParams.set("page", String(params.page ?? 1));
    searchParams.set("per_page", String(params.pageSize ?? 100));

    const qs = searchParams.toString();
    try {
      const dto = await apiFetch<BackofficeCatalogResponseDto>(
        `/products${qs ? `?${qs}` : ""}`,
      );
      const wardrobeOnly = dto.data.filter(
        (item) => "wardrobe_meta" in item && item.wardrobe_meta != null,
      );
      const sourceData = wardrobeOnly.length > 0 ? wardrobeOnly : dto.data;
      const mapped = mapApiCatalogToDomain({ ...dto, data: sourceData });
      if (mapped.items.length > 0) {
        return mapped;
      }
    } catch {
      // Fallback to local mock catalog if Backoffice API is unreachable
    }

    const filtered = MOCK_CATALOG_DTOS.filter((item) => {
      if (params.category && params.category !== "all" && item.category !== params.category) {
        return false;
      }
      if (params.q?.trim()) {
        const needle = params.q.trim().toLowerCase();
        return (
          item.title.toLowerCase().includes(needle) ||
          item.description.toLowerCase().includes(needle)
        );
      }
      return true;
    });

    return mapApiCatalogToDomain({
      data: filtered,
      meta: {
        total: filtered.length,
        page: 1,
        page_size: filtered.length,
      },
    });
  },

  async getProductBySlug(slug: string): Promise<Product> {
    try {
      const dto = await apiFetch<{
        data: BackofficeProductDto | ApiProductDto;
      }>(`/products/${encodeURIComponent(slug)}`);
      return mapApiProductToDomain(dto.data);
    } catch {
      const fallback = MOCK_CATALOG_DTOS.find((p) => p.slug === slug);
      if (!fallback) {
        throw new Error("Product not found");
      }
      return mapApiProductToDomain(fallback);
    }
  },
};
