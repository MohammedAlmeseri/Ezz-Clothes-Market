// -----------------------------
// The catalogue loader (server only): one shared, cached copy of every
// visible product that all pages read, instead of each page querying.
//   * Cleared on events: a product save in the dashboard (updateTag) and a
//     paid order, which lowers stock (revalidateTag).
//   * Time-based fallback: refreshed after CATALOG_TTL seconds anyway, for
//     changes made outside the site (Supabase dashboard, database jobs).
//   * Stale-on-error: if a refresh fails, the last good copy is served.
// The catalogue is small (about 20 products), so pages filter it in memory.
// -----------------------------
import "server-only";
import { cache } from "react";
import { unstable_cache } from "next/cache";
import { createPublicClient } from "@/lib/supabase/server";
import { withLastGood } from "@/lib/last-good";
import { pick, type Locale } from "@/lib/i18n";
import type { Category, Product, Size, Variant } from "@/lib/types";

export const CATALOG_TAG = "catalog";
const CATALOG_TTL = 60; // seconds; add-to-list and checkout still check stock live

const PRODUCT_COLUMNS = `
  id, slug, category, name, description, offer, status, sort,
  product_variants ( id, sku, color, color_hex, price, compare_at_price, images, status, sort,
    variant_sizes ( size, stock ) )
`;

// -----------------------------
// Row mapping
// -----------------------------
type Row = Record<string, unknown>;
const SIZE_ORDER: Size[] = ["S", "M", "L", "XL", "XXL"];

function toVariant(row: Row): Variant {
  const sizes = ((row.variant_sizes as Row[]) ?? [])
    .map((s) => ({ size: s.size as Size, stock: s.stock === null ? null : Number(s.stock) }))
    .sort((a, b) => SIZE_ORDER.indexOf(a.size) - SIZE_ORDER.indexOf(b.size));
  return {
    id: Number(row.id),
    sku: String(row.sku),
    color: row.color as Variant["color"],
    colorHex: String(row.color_hex),
    price: Number(row.price),
    compareAtPrice: row.compare_at_price === null ? null : Number(row.compare_at_price),
    images: (row.images as string[]) ?? [],
    status: row.status as Variant["status"],
    sizes,
  };
}

function toProduct(row: Row): Product {
  const variants = ((row.product_variants as Row[]) ?? [])
    .sort((a, b) => Number(a.sort) - Number(b.sort))
    .map(toVariant)
    .filter((v) => v.status !== "hidden");
  return {
    id: Number(row.id),
    slug: String(row.slug),
    category: row.category as Category,
    name: row.name as Product["name"],
    description: row.description as Product["description"],
    offer: (row.offer as Product["offer"]) ?? null,
    status: row.status as Product["status"],
    variants,
  };
}

// -----------------------------
// Availability helpers (also used by checkout)
// -----------------------------
export function sizeAvailable(variant: Variant, size: Size): boolean {
  const entry = variant.sizes.find((s) => s.size === size);
  return variant.status === "active" && !!entry && (entry.stock === null || entry.stock > 0);
}

export function lowestPrice(product: Product): number {
  return Math.min(...product.variants.map((v) => v.price));
}

// -----------------------------
// The one loader, and the views every page reads from it
// -----------------------------
const loadCatalog = withLastGood(
  "catalog",
  unstable_cache(
    async (): Promise<Product[]> => {
      const { data, error } = await createPublicClient()
        .from("products")
        .select(PRODUCT_COLUMNS)
        .neq("status", "hidden")
        .order("sort");
      if (error) throw error;
      return (data ?? []).map(toProduct).filter((p) => p.variants.length > 0);
    },
    ["catalog-v1"],
    { tags: [CATALOG_TAG], revalidate: CATALOG_TTL },
  ),
);

/** Every visible product, in shop order. Read once per request. */
export const getAllProducts = cache(() => loadCatalog());

export async function getProduct(slug: string): Promise<Product | null> {
  return (await getAllProducts()).find((p) => p.slug === slug) ?? null;
}

/** Products in the order of the ids given (for recommendations). */
export async function getProductsByIds(ids: number[]): Promise<Product[]> {
  if (ids.length === 0) return [];
  const byId = new Map((await getAllProducts()).map((p) => [p.id, p]));
  return ids.map((id) => byId.get(id)).filter((p): p is Product => !!p);
}

// -----------------------------
// Filtering for the shop page
// -----------------------------
export interface ShopFilters {
  category?: Category;
  color?: string; // English colour name, e.g. "Black"
  size?: Size;
  maxPrice?: number;
  q?: string;
  offer?: Product["offer"];
  sort?: "featured" | "price-asc" | "price-desc";
}

export function filterProducts(products: Product[], filters: ShopFilters, locale: Locale): Product[] {
  const query = filters.q?.trim().toLocaleLowerCase();
  const result = products.filter((product) => {
    if (filters.category && product.category !== filters.category) return false;
    if (filters.offer && product.offer !== filters.offer) return false;
    const variants = product.variants.filter(
      (v) =>
        (!filters.color || v.color.en?.toLowerCase().includes(filters.color.toLowerCase())) &&
        (!filters.size || sizeAvailable(v, filters.size)) &&
        (!filters.maxPrice || v.price <= filters.maxPrice),
    );
    if (variants.length === 0) return false;
    if (!query) return true;
    // Search every language, so "hoodie", "هودي" and "kapüşonlu" all match.
    const haystack = [
      ...Object.values(product.name),
      ...product.variants.flatMap((v) => Object.values(v.color)),
      pick(product.description, locale),
    ]
      .join(" ")
      .toLocaleLowerCase();
    return query.split(/\s+/).every((word) => haystack.includes(word));
  });

  if (filters.sort === "price-asc") result.sort((a, b) => lowestPrice(a) - lowestPrice(b));
  if (filters.sort === "price-desc") result.sort((a, b) => lowestPrice(b) - lowestPrice(a));
  return result;
}

/** Distinct colours (English key + swatch) across the catalog, for the filter. */
export function colorOptions(products: Product[]): { key: string; hex: string; label: Variant["color"] }[] {
  const seen = new Map<string, { key: string; hex: string; label: Variant["color"] }>();
  for (const variant of products.flatMap((p) => p.variants)) {
    const key = variant.color.en?.split(" & ")[0] ?? "";
    if (key && !seen.has(key)) seen.set(key, { key, hex: variant.colorHex, label: variant.color });
  }
  return [...seen.values()];
}
