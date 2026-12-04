"use server";
// -----------------------------
// Owner actions: order status and notes, product and stock edits.
// Each checks the owner role first; row-level security checks it again.
// Every change is written to an audit table.
// -----------------------------
import { redirect } from "next/navigation";
import { revalidatePath, updateTag } from "next/cache";
import { CATALOG_TAG } from "@/lib/catalog";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { NEXT_STATUSES } from "@/lib/orders";
import { sendStatusUpdate } from "@/lib/email";
import { isLocale } from "@/lib/i18n/config";
import { CATEGORIES, ORDER_STATUSES, SIZES, type OrderStatus } from "@/lib/types";

export type AdminState = { status: "idle" | "success" | "error"; message?: "slugTaken" };

async function ownerClient() {
  const supabase = await createClient();
  const [{ data: auth }, { data: owner }] = await Promise.all([
    supabase.auth.getUser(),
    supabase.rpc("is_owner"),
  ]);
  if (!auth.user || owner !== true) return null;
  return { supabase, userId: auth.user.id };
}

// -----------------------------
// Order status (only allowed transitions) + customer email
// -----------------------------
export async function updateOrderStatus(_prev: AdminState, formData: FormData): Promise<AdminState> {
  const owner = await ownerClient();
  if (!owner) return { status: "error" };
  const orderId = String(formData.get("orderId") ?? "");
  const next = String(formData.get("status") ?? "") as OrderStatus;
  if (!ORDER_STATUSES.includes(next)) return { status: "error" };

  const { data: order } = await owner.supabase
    .from("orders")
    .select("id, number, status, locale, contact")
    .eq("id", orderId)
    .single();
  if (!order || !NEXT_STATUSES[order.status as OrderStatus].includes(next)) return { status: "error" };

  // Only if the status is still the one checked above: two tabs, or a payment
  // landing meanwhile, can't push the order through a transition it no longer allows.
  const { data: moved, error } = await owner.supabase
    .from("orders")
    .update({ status: next })
    .eq("id", orderId)
    .eq("status", order.status)
    .select("id");
  if (error || !moved?.length) return { status: "error" };
  await owner.supabase.from("order_events").insert({
    order_id: orderId,
    actor_id: owner.userId,
    kind: "status_change",
    from_status: order.status,
    to_status: next,
  });

  const email = (order.contact as { email?: string }).email;
  if (email && ["shipped", "delivered", "cancelled", "refunded"].includes(next)) {
    await sendStatusUpdate({
      to: email,
      locale: isLocale(order.locale) ? order.locale : "ar",
      orderId,
      orderNumber: order.number,
      status: next,
    }).catch(() => undefined);
  }
  revalidatePath("/", "layout");
  return { status: "success" };
}

export async function saveOrderNote(_prev: AdminState, formData: FormData): Promise<AdminState> {
  const owner = await ownerClient();
  if (!owner) return { status: "error" };
  const orderId = String(formData.get("orderId") ?? "");
  const note = String(formData.get("note") ?? "").slice(0, 2000);
  const { error } = await owner.supabase
    .from("orders")
    .update({ owner_note: note || null })
    .eq("id", orderId);
  if (error) return { status: "error" };
  await owner.supabase
    .from("order_events")
    .insert({ order_id: orderId, actor_id: owner.userId, kind: "note", note });
  revalidatePath("/", "layout");
  return { status: "success" };
}

// -----------------------------
// Photos: record an uploaded image on a colour (only our own storage URLs)
// -----------------------------
export async function addVariantImage(variantId: number, url: string): Promise<boolean> {
  const owner = await ownerClient();
  if (!owner || !Number.isInteger(variantId)) return false;
  const prefix = `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/product-images/`;
  if (!url.startsWith(prefix)) return false;
  const { data: variant } = await owner.supabase
    .from("product_variants")
    .select("images, product_id")
    .eq("id", variantId)
    .single();
  if (!variant) return false;
  const { error } = await owner.supabase
    .from("product_variants")
    .update({ images: [...(variant.images as string[]), url] })
    .eq("id", variantId);
  if (error) return false;
  await owner.supabase.from("catalog_events").insert({
    actor_id: owner.userId,
    product_id: variant.product_id,
    action: "photo_added",
    details: { variantId, url },
  });
  updateTag(CATALOG_TAG); // the new photo shows in the shop right away
  revalidatePath("/", "layout");
  return true;
}

// -----------------------------
// Product: visibility, and per colour price, old price, status and stock
// -----------------------------
const Money = z.preprocess(
  (v) => (v === "" || v === null ? null : Number(v)),
  z.number().min(0).max(100000).nullable(),
);
const Stock = z.preprocess(
  (v) => (v === "" || v === null ? null : Number(v)),
  z.number().int().min(0).max(9999).nullable(),
);
const Status = z.enum(["active", "coming_soon", "hidden"]);

export async function saveProduct(_prev: AdminState, formData: FormData): Promise<AdminState> {
  const owner = await ownerClient();
  if (!owner) return { status: "error" };
  const productId = Number(formData.get("productId"));
  const productStatus = Status.safeParse(formData.get("productStatus"));
  if (!Number.isInteger(productId) || !productStatus.success) return { status: "error" };

  const variantIds = formData.getAll("variantId").map(Number).filter(Number.isInteger);
  const changes: Record<string, unknown>[] = [];

  for (const id of variantIds) {
    const price = Money.safeParse(formData.get(`price-${id}`));
    const compareAt = Money.safeParse(formData.get(`compareAt-${id}`));
    const status = Status.safeParse(formData.get(`status-${id}`));
    if (!price.success || price.data === null || !compareAt.success || !status.success)
      return { status: "error" };

    const { error } = await owner.supabase
      .from("product_variants")
      .update({ price: price.data, compare_at_price: compareAt.data, status: status.data })
      .eq("id", id)
      .eq("product_id", productId);
    if (error) return { status: "error" };

    const sizeRows = [];
    for (const size of SIZES) {
      const field = `stock-${id}-${size}`;
      const stock = Stock.safeParse(formData.get(field));
      if (!stock.success) return { status: "error" };
      // Untouched cells are skipped so they can't undo a paid order's stock change.
      if (String(formData.get(`orig-${field}`) ?? "") === String(formData.get(field) ?? "")) continue;
      sizeRows.push({ variant_id: id, size, stock: stock.data });
    }
    if (sizeRows.length > 0) {
      const { error: stockError } = await owner.supabase.from("variant_sizes").upsert(sizeRows);
      if (stockError) return { status: "error" };
    }
    changes.push({ variant: id, price: price.data, compareAt: compareAt.data, status: status.data });
  }

  const { error } = await owner.supabase
    .from("products")
    .update({ status: productStatus.data })
    .eq("id", productId);
  if (error) return { status: "error" };
  await owner.supabase.from("catalog_events").insert({
    actor_id: owner.userId,
    product_id: productId,
    action: "product_saved",
    details: { status: productStatus.data, variants: changes },
  });

  updateTag(CATALOG_TAG); // prices, stock and visibility show right away
  revalidatePath("/", "layout");
  return { status: "success" };
}

// -----------------------------
// New colour fields, shared by "add product" and "add a colour"
// -----------------------------
const Text = z.string().trim().max(200);
const Hex = z.string().regex(/^#[0-9a-f]{6}$/i);

function colourFrom(formData: FormData) {
  const name = {
    ar: Text.safeParse(formData.get("colourAr")),
    en: Text.safeParse(formData.get("colourEn")),
    tr: Text.safeParse(formData.get("colourTr")),
  };
  const hex = Hex.safeParse(formData.get("hex"));
  const price = Money.safeParse(formData.get("price"));
  const compareAt = Money.safeParse(formData.get("compareAt"));
  const stock = SIZES.map((size) => ({ size, stock: Stock.safeParse(formData.get(`stock-${size}`)) }));
  if (!name.ar.success || !name.ar.data || !name.en.success || !name.en.data || !name.tr.success) return null;
  if (!hex.success || !price.success || price.data === null || !compareAt.success) return null;
  if (stock.some((s) => !s.stock.success)) return null;
  return {
    color: { ar: name.ar.data, en: name.en.data, tr: name.tr.data || name.en.data },
    hex: hex.data.toLowerCase(),
    price: price.data,
    compareAt: compareAt.data,
    sizes: stock.map((s) => ({ size: s.size, stock: s.stock.success ? s.stock.data : null })),
  };
}

/** Inserts one colour with its five sizes; returns the variant id or null. */
async function insertColour(
  supabase: Awaited<ReturnType<typeof createClient>>,
  product: { id: number; slug: string },
  colour: NonNullable<ReturnType<typeof colourFrom>>,
  sort: number,
): Promise<number | null> {
  const { data: variant, error } = await supabase
    .from("product_variants")
    .insert({
      product_id: product.id,
      // Unique without a lookup: slug plus a time stamp in base 36.
      sku: `${product.slug}-${Date.now().toString(36)}`,
      color: colour.color,
      color_hex: colour.hex,
      price: colour.price,
      compare_at_price: colour.compareAt,
      sort,
    })
    .select("id")
    .single();
  if (error || !variant) return null;
  const { error: sizeError } = await supabase
    .from("variant_sizes")
    .insert(colour.sizes.map((s) => ({ variant_id: variant.id, size: s.size, stock: s.stock })));
  return sizeError ? null : Number(variant.id);
}

// -----------------------------
// Add a product: names and descriptions in three languages, category,
// offer, visibility and its first colour. Photos are added on the next page.
// -----------------------------
const Slug = z
  .string()
  .trim()
  .toLowerCase()
  .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/)
  .max(60);
const Category = z.enum(CATEGORIES);
const Offer = z.preprocess(
  (v) => (v === "" ? null : v),
  z.enum(["three_for_1000", "four_for_1000"]).nullable(),
);

export async function createProduct(_prev: AdminState, formData: FormData): Promise<AdminState> {
  const owner = await ownerClient();
  if (!owner) return { status: "error" };
  const locale = isLocale(String(formData.get("locale"))) ? String(formData.get("locale")) : "ar";
  const slug = Slug.safeParse(formData.get("slug"));
  const category = Category.safeParse(formData.get("category"));
  const offer = Offer.safeParse(formData.get("offer"));
  const status = Status.safeParse(formData.get("productStatus"));
  const name = {
    ar: Text.safeParse(formData.get("nameAr")),
    en: Text.safeParse(formData.get("nameEn")),
    tr: Text.safeParse(formData.get("nameTr")),
  };
  const description = {
    ar: Text.safeParse(formData.get("descriptionAr")),
    en: Text.safeParse(formData.get("descriptionEn")),
    tr: Text.safeParse(formData.get("descriptionTr")),
  };
  const colour = colourFrom(formData);
  if (!slug.success || !category.success || !offer.success || !status.success || !colour)
    return { status: "error" };
  if (!name.ar.success || !name.ar.data || !name.en.success || !name.en.data || !name.tr.success)
    return { status: "error" };
  if (!description.ar.success || !description.en.success || !description.tr.success)
    return { status: "error" };

  const { data: product, error } = await owner.supabase
    .from("products")
    .insert({
      slug: slug.data,
      category: category.data,
      name: { ar: name.ar.data, en: name.en.data, tr: name.tr.data || name.en.data },
      description: {
        ar: description.ar.data,
        en: description.en.data,
        tr: description.tr.data || description.en.data,
      },
      offer: offer.data,
      status: status.data,
      sort: 1000, // new pieces go to the end of the shop until reordered
    })
    .select("id, slug")
    .single();
  if (error?.code === "23505") return { status: "error", message: "slugTaken" }; // unique slug
  if (error || !product) return { status: "error" };

  const variantId = await insertColour(
    owner.supabase,
    { id: Number(product.id), slug: product.slug },
    colour,
    0,
  );
  if (!variantId) {
    // No half-made product left behind.
    await owner.supabase.from("products").delete().eq("id", product.id);
    return { status: "error" };
  }
  await owner.supabase.from("catalog_events").insert({
    actor_id: owner.userId,
    product_id: product.id,
    action: "product_created",
    details: { slug: product.slug, variant: variantId },
  });
  updateTag(CATALOG_TAG);
  redirect(`/${locale}/admin/products/${product.id}`);
}

// -----------------------------
// Add a colour to an existing product
// -----------------------------
export async function addColour(_prev: AdminState, formData: FormData): Promise<AdminState> {
  const owner = await ownerClient();
  if (!owner) return { status: "error" };
  const productId = Number(formData.get("productId"));
  const colour = colourFrom(formData);
  if (!Number.isInteger(productId) || !colour) return { status: "error" };
  const { data: product } = await owner.supabase
    .from("products")
    .select("id, slug, product_variants(id)")
    .eq("id", productId)
    .maybeSingle();
  if (!product) return { status: "error" };
  const sort = (product.product_variants as unknown[]).length;
  const variantId = await insertColour(owner.supabase, { id: productId, slug: product.slug }, colour, sort);
  if (!variantId) return { status: "error" };
  await owner.supabase.from("catalog_events").insert({
    actor_id: owner.userId,
    product_id: productId,
    action: "colour_added",
    details: { variant: variantId, color: colour.color },
  });
  updateTag(CATALOG_TAG);
  revalidatePath("/", "layout");
  return { status: "success" };
}

// -----------------------------
// Stock page: every size of every colour saved in one go
// -----------------------------
export async function saveStock(_prev: AdminState, formData: FormData): Promise<AdminState> {
  const owner = await ownerClient();
  if (!owner) return { status: "error" };
  const rows: { variant_id: number; size: string; stock: number | null }[] = [];
  for (const key of formData.getAll("cell").map(String)) {
    const [variant, size] = key.split(":");
    const variantId = Number(variant);
    const stock = Stock.safeParse(formData.get(`stock-${key}`));
    if (!Number.isInteger(variantId) || !SIZES.includes(size as (typeof SIZES)[number]) || !stock.success)
      return { status: "error" };
    // Only cells the owner changed: an untouched cell must not overwrite stock
    // that a paid order lowered while the page was open.
    if (String(formData.get(`orig-${key}`) ?? "") === String(formData.get(`stock-${key}`) ?? "")) continue;
    rows.push({ variant_id: variantId, size: size!, stock: stock.data });
  }
  if (rows.length === 0) return { status: "success" };
  const { error } = await owner.supabase.from("variant_sizes").upsert(rows);
  if (error) return { status: "error" };
  await owner.supabase.from("catalog_events").insert({
    actor_id: owner.userId,
    action: "stock_saved",
    details: { cells: rows.length },
  });
  updateTag(CATALOG_TAG);
  return { status: "success" };
}
