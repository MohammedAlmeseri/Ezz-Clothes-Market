// -----------------------------
// Offer pricing, the same rule as the old shop:
//   * pieces in an offer are sorted from most to least expensive;
//   * every full group (3 or 4 pieces) costs 1000 ₺ instead of its sum,
//     when that is cheaper;
//   * leftover pieces keep their own price.
// Runs on the server at checkout; the browser's numbers are never trusted.
// -----------------------------
import type { OfferKey } from "./types";

export const OFFERS: Record<OfferKey, { size: number; price: number }> = {
  three_for_1000: { size: 3, price: 1000 },
  four_for_1000: { size: 4, price: 1000 },
};

export interface PriceLine {
  price: number;
  quantity: number;
  offer: OfferKey | null;
}

export interface PriceSummary {
  subtotal: number;
  discount: number;
  total: number;
  /** Full bundles formed per offer, for display ("1 × 3 for 1000 ₺"). */
  bundles: Partial<Record<OfferKey, number>>;
}

export function priceOrder(lines: readonly PriceLine[]): PriceSummary {
  let subtotal = 0;
  const unitsByOffer = new Map<OfferKey, number[]>();

  for (const line of lines) {
    subtotal += line.price * line.quantity;
    if (!line.offer) continue;
    const units = unitsByOffer.get(line.offer) ?? [];
    for (let i = 0; i < line.quantity; i++) units.push(line.price);
    unitsByOffer.set(line.offer, units);
  }

  let discount = 0;
  const bundles: PriceSummary["bundles"] = {};
  for (const [offer, units] of unitsByOffer) {
    const { size, price } = OFFERS[offer];
    units.sort((a, b) => b - a);
    for (let i = 0; i + size <= units.length; i += size) {
      const saving = units.slice(i, i + size).reduce((sum, p) => sum + p, 0) - price;
      if (saving > 0) {
        discount += saving;
        bundles[offer] = (bundles[offer] ?? 0) + 1;
      }
    }
  }

  return { subtotal: round(subtotal), discount: round(discount), total: round(subtotal - discount), bundles };
}

const round = (value: number) => Math.round(value * 100) / 100;
