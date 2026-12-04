// -----------------------------
// Shared types for the catalog, cart and orders.
// -----------------------------
import type { Locale } from "@/lib/i18n/config";

export const SIZES = ["S", "M", "L", "XL", "XXL"] as const;
export type Size = (typeof SIZES)[number];

export const CATEGORIES = ["hoodie", "sweatshirt", "pants", "tshirt", "polo", "jacket"] as const;
export type Category = (typeof CATEGORIES)[number];

export type OfferKey = "three_for_1000" | "four_for_1000";
export type CatalogStatus = "active" | "coming_soon" | "hidden";

/** Text stored once per language: { ar, en, tr }. */
export type I18nText = Partial<Record<Locale, string>>;

export interface SizeStock {
  size: Size;
  /** null = not counted (available); 0 = sold out. */
  stock: number | null;
}

export interface Variant {
  id: number;
  sku: string;
  color: I18nText;
  colorHex: string;
  price: number;
  compareAtPrice: number | null;
  images: string[];
  status: CatalogStatus;
  sizes: SizeStock[];
}

export interface Product {
  id: number;
  slug: string;
  category: Category;
  name: I18nText;
  description: I18nText;
  offer: OfferKey | null;
  status: CatalogStatus;
  variants: Variant[];
}

export interface CartLine {
  id: number;
  quantity: number;
  size: Size;
  product: Pick<Product, "id" | "slug" | "name" | "offer" | "status">;
  variant: Variant;
}

export const ORDER_STATUSES = [
  "pending_payment",
  "paid",
  "preparing",
  "shipped",
  "delivered",
  "cancelled",
  "refunded",
] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];
