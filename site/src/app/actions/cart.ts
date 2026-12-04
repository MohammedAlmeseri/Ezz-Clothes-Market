"use server";
// -----------------------------
// Order list (cart), favourites and product-view actions.
// Every action checks the signed-in user and validates its input;
// row-level security enforces "own rows only" a second time.
// -----------------------------
// refresh() reruns the current page (header count included) without remounting
// it, so on-page messages like "Added to your order list" stay visible.
import { refresh } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { SIZES } from "@/lib/types";

export type ActionResult =
  { ok: true } | { ok: false; error: "signed_out" | "unavailable" | "invalid" | "failed" };

const AddSchema = z.object({ variantId: z.number().int().positive(), size: z.enum(SIZES) });

// -----------------------------
// Add one piece to the order list
// -----------------------------
export async function addToCart(input: { variantId: number; size: string }): Promise<ActionResult> {
  const parsed = AddSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "invalid" };
  const { variantId, size } = parsed.data;

  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return { ok: false, error: "signed_out" };

  // The size must exist, be in stock and belong to a variant on sale.
  const { data: stock } = await supabase
    .from("variant_sizes")
    .select("stock, product_variants!inner(status, products!inner(status))")
    .eq("variant_id", variantId)
    .eq("size", size)
    .maybeSingle();
  const variant = stock?.product_variants as unknown as
    { status: string; products: { status: string } } | undefined;
  if (!stock || stock.stock === 0 || variant?.status !== "active" || variant.products.status !== "active") {
    return { ok: false, error: "unavailable" };
  }

  const { data: existing } = await supabase
    .from("cart_items")
    .select("id, quantity")
    .eq("user_id", auth.user.id)
    .eq("variant_id", variantId)
    .eq("size", size)
    .maybeSingle();

  // Counted stock caps the order list, so checkout never meets more than the shelf holds.
  const wanted = (existing?.quantity ?? 0) + 1;
  if (stock.stock !== null && wanted > stock.stock) return { ok: false, error: "unavailable" };

  const { error } = existing
    ? await supabase
        .from("cart_items")
        .update({ quantity: Math.min(existing.quantity + 1, 20) })
        .eq("id", existing.id)
    : await supabase
        .from("cart_items")
        .insert({ user_id: auth.user.id, variant_id: variantId, size, quantity: 1 });

  if (error) return { ok: false, error: "failed" };
  refresh();
  return { ok: true };
}

// -----------------------------
// Change quantity (0 removes the line)
// -----------------------------
export async function setCartQuantity(lineId: number, quantity: number): Promise<ActionResult> {
  if (!Number.isInteger(lineId) || !Number.isInteger(quantity) || quantity < 0 || quantity > 20) {
    return { ok: false, error: "invalid" };
  }
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return { ok: false, error: "signed_out" };

  // Raising a quantity: stay within counted stock (row-level security limits this to own lines).
  if (quantity > 0) {
    const { data: line } = await supabase
      .from("cart_items")
      .select("variant_id, size")
      .eq("id", lineId)
      .maybeSingle();
    if (!line) return { ok: false, error: "invalid" };
    const { data: shelf } = await supabase
      .from("variant_sizes")
      .select("stock")
      .eq("variant_id", line.variant_id)
      .eq("size", line.size)
      .maybeSingle();
    if (shelf?.stock !== null && shelf?.stock !== undefined && quantity > shelf.stock) {
      return { ok: false, error: "unavailable" };
    }
  }

  const { error } =
    quantity === 0
      ? await supabase.from("cart_items").delete().eq("id", lineId).eq("user_id", auth.user.id)
      : await supabase.from("cart_items").update({ quantity }).eq("id", lineId).eq("user_id", auth.user.id);
  if (error) return { ok: false, error: "failed" };
  refresh();
  return { ok: true };
}

// -----------------------------
// Favourites: add or remove
// -----------------------------
export async function toggleFavourite(productId: number, save: boolean): Promise<ActionResult> {
  if (!Number.isInteger(productId) || productId <= 0) return { ok: false, error: "invalid" };
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return { ok: false, error: "signed_out" };

  const { error } = save
    ? await supabase.from("favourites").upsert({ user_id: auth.user.id, product_id: productId })
    : await supabase.from("favourites").delete().eq("user_id", auth.user.id).eq("product_id", productId);
  if (error) return { ok: false, error: "failed" };
  refresh();
  return { ok: true };
}

// -----------------------------
// Product views feed the "For you" recommendations (signed-in only)
// -----------------------------
export async function recordView(productId: number): Promise<void> {
  if (!Number.isInteger(productId) || productId <= 0) return;
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return;
  await supabase.from("product_views").insert({ user_id: auth.user.id, product_id: productId });
}
