// -----------------------------
// Reads the signed-in user's order list with current prices and stock.
// -----------------------------
import "server-only";
import { createClient } from "@/lib/supabase/server";
import { sizeAvailable } from "@/lib/catalog";
import type { CartLine, Size, Variant } from "@/lib/types";

type Row = Record<string, unknown>;

export async function getCartLines(): Promise<CartLine[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("cart_items")
    .select(
      `id, quantity, size,
       product_variants ( id, sku, color, color_hex, price, compare_at_price, images, status,
         variant_sizes ( size, stock ),
         products ( id, slug, name, offer, status ) )`,
    )
    .order("created_at");
  if (error) throw error;

  return (data ?? []).flatMap((row: Row) => {
    const v = row.product_variants as Row | null;
    const p = v?.products as Row | null;
    if (!v || !p) return [];
    const variant: Variant = {
      id: Number(v.id),
      sku: String(v.sku),
      color: v.color as Variant["color"],
      colorHex: String(v.color_hex),
      price: Number(v.price),
      compareAtPrice: v.compare_at_price === null ? null : Number(v.compare_at_price),
      images: (v.images as string[]) ?? [],
      status: v.status as Variant["status"],
      sizes: ((v.variant_sizes as Row[]) ?? []).map((s) => ({
        size: s.size as Size,
        stock: s.stock === null ? null : Number(s.stock),
      })),
    };
    return [
      {
        id: Number(row.id),
        quantity: Number(row.quantity),
        size: row.size as Size,
        variant,
        product: {
          id: Number(p.id),
          slug: String(p.slug),
          name: p.name as CartLine["product"]["name"],
          offer: (p.offer as CartLine["product"]["offer"]) ?? null,
          status: p.status as CartLine["product"]["status"],
        },
      },
    ];
  });
}

/** A line can be bought: product and colour on sale, size in stock for the quantity. */
export function lineAvailable(line: CartLine): boolean {
  if (line.product.status !== "active" || !sizeAvailable(line.variant, line.size)) return false;
  const stock = line.variant.sizes.find((s) => s.size === line.size)?.stock;
  return stock === null || stock === undefined || stock >= line.quantity;
}
