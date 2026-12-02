import { EQUIPMENT_CATEGORIES } from "@/data/site";
import { cmsSlugId } from "@/lib/cms/ids";
import type { CmsCategory, CmsStore } from "@/lib/cms/types";

export function createSeedStore(): CmsStore {
  const now = new Date().toISOString();

  const categories: CmsCategory[] = EQUIPMENT_CATEGORIES.map((cat, idx) => ({
    id: cmsSlugId("cat", cat.name),
    name: cat.name,
    sortOrder: idx,
  }));

  return {
    version: 1,
    categories,
    // Keep products empty until A&M enters real audio inventory & day rates in /dashboard/products
    products: [],
    orders: [],
    updatedAt: now,
  };
}
