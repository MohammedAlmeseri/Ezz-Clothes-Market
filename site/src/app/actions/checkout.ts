"use server";
// -----------------------------
// Place an order:
//   1. check the user and the form;
//   2. re-read the order list with current prices and stock;
//   3. price it on the server (offers included);
//   4. write the order with the service role (browsers can't insert orders);
//   5. start the payment; mark paid through the idempotent DB function;
//   6. clear the order list, save the address if asked, email a confirmation.
// -----------------------------
import { redirect } from "next/navigation";
import { after } from "next/server";
import { revalidatePath, revalidateTag } from "next/cache";
import { z } from "zod";
import { createAdminClient, createClient } from "@/lib/supabase/server";
import { getCartLines, lineAvailable } from "@/lib/cart";
import { CATALOG_TAG } from "@/lib/catalog";
import { priceOrder } from "@/lib/pricing";
import { paymentProvider } from "@/lib/payments";
import { sendOrderConfirmation } from "@/lib/email";
import { SITE_URL } from "@/lib/env";
import { isLocale, pick, type Locale } from "@/lib/i18n";

export type CheckoutState = {
  status: "idle" | "error";
  /** Key in the dictionary's checkout.errors. */
  message?: string;
  messageValues?: Record<string, string>;
  fields?: Partial<Record<string, string>>;
};

const Required = z.string().trim().min(1).max(120);
const CheckoutSchema = z.object({
  fullName: Required,
  phone: z
    .string()
    .transform((v) => v.replace(/[^\d+]/g, ""))
    .pipe(z.string().regex(/^\+?\d{10,15}$/)),
  city: Required,
  district: Required,
  line1: z.string().trim().min(1).max(200),
  line2: z.string().trim().max(120).optional().default(""),
  postalCode: z.string().trim().max(12).optional().default(""),
  saveAddress: z.literal("on").optional(),
  agree: z.literal("on", { message: "agree" }),
});

// Delivery price isn't decided yet; set SHIPPING_FEE in .env.local when it is.
const SHIPPING_FEE = Number(process.env.SHIPPING_FEE ?? 0);

export async function placeOrder(_prev: CheckoutState, formData: FormData): Promise<CheckoutState> {
  const localeValue = String(formData.get("locale") ?? "ar");
  const locale: Locale = isLocale(localeValue) ? localeValue : "ar";

  // 1. User and form
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) redirect(`/${locale}/sign-in?next=/${locale}/checkout`);

  const parsed = CheckoutSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    const fields: CheckoutState["fields"] = {};
    for (const issue of parsed.error.issues) {
      const key = String(issue.path[0]);
      fields[key] = key === "phone" ? "phone" : key === "agree" ? "agree" : "required";
    }
    return { status: "error", fields };
  }
  const form = parsed.data;

  // 2. Fresh order list
  const lines = await getCartLines();
  if (lines.length === 0) return { status: "error", message: "empty" };
  const missing = lines.find((line) => !lineAvailable(line));
  if (missing) {
    return {
      status: "error",
      message: "stock",
      messageValues: { name: pick(missing.product.name, locale), size: missing.size },
    };
  }

  // 3. Price on the server
  const summary = priceOrder(
    lines.map((l) => ({ price: l.variant.price, quantity: l.quantity, offer: l.product.offer })),
  );
  const total = summary.total + SHIPPING_FEE;

  // 4. Write the order (service role: orders are never inserted from the browser)
  const admin = createAdminClient();
  const address = {
    full_name: form.fullName,
    phone: form.phone,
    city: form.city,
    district: form.district,
    line1: form.line1,
    line2: form.line2 || null,
    postal_code: form.postalCode || null,
  };
  const { data: order, error: orderError } = await admin
    .from("orders")
    .insert({
      user_id: auth.user.id,
      subtotal: summary.subtotal,
      discount: summary.discount,
      shipping: SHIPPING_FEE,
      total,
      contact: { name: form.fullName, email: auth.user.email, phone: form.phone },
      shipping_address: address,
      locale,
      payment_provider: paymentProvider().name,
    })
    .select("id, number")
    .single();
  if (orderError || !order) return { status: "error", message: "generic" };

  const items = lines.map((l) => ({
    order_id: order.id,
    product_id: l.product.id,
    variant_id: l.variant.id,
    product_name: l.product.name,
    color_name: l.variant.color,
    image: l.variant.images[0] ?? null,
    size: l.size,
    quantity: l.quantity,
    unit_price: l.variant.price,
    line_total: l.variant.price * l.quantity,
  }));
  const { error: itemsError } = await admin.from("order_items").insert(items);
  if (itemsError) {
    await admin.from("orders").delete().eq("id", order.id);
    return { status: "error", message: "generic" };
  }
  await admin
    .from("order_events")
    .insert({ order_id: order.id, actor_id: auth.user.id, kind: "created", to_status: "pending_payment" });

  // 5. Payment
  let payment;
  try {
    payment = await paymentProvider().start({
      orderId: order.id,
      orderNumber: order.number,
      amount: total,
      currency: "TRY",
      customerEmail: auth.user.email ?? "",
      returnUrl: `${SITE_URL}/${locale}/orders/${order.id}`,
    });
  } catch (error) {
    console.error("payment start failed", error instanceof Error ? error.message : error);
    // No payment happened: remove the order so no unpaid ghost stays in the dashboard.
    await admin.from("orders").delete().eq("id", order.id);
    return { status: "error", message: "payment" };
  }

  if (payment.kind === "paid") {
    const { error } = await admin.rpc("mark_order_paid", {
      p_order_id: order.id,
      p_reference: payment.reference,
    });
    if (error) return { status: "error", message: "payment" };
    // Stock went down: the shop refreshes its cached catalogue on the next visit.
    revalidateTag(CATALOG_TAG, "max");
  }

  // 6. Clean up and confirm
  await supabase.from("cart_items").delete().eq("user_id", auth.user.id);
  if (form.saveAddress) {
    // Save only if this exact address isn't saved yet (repeat customers re-use it).
    const { data: same } = await supabase
      .from("addresses")
      .select("id")
      .match({ phone: address.phone, city: address.city, district: address.district, line1: address.line1 })
      .limit(1);
    if (!same?.length) await supabase.from("addresses").insert({ user_id: auth.user.id, ...address });
  }
  const email = auth.user.email;
  if (email) {
    // After the response, so the customer doesn't wait for the mail server.
    // Best-effort (not retried): a failure is logged; the order page still shows it.
    after(() =>
      sendOrderConfirmation({
        to: email,
        locale,
        orderId: order.id,
        orderNumber: order.number,
        total,
        items: items.map((i) => ({
          name: i.product_name as Record<string, string>,
          color: i.color_name as Record<string, string>,
          size: i.size,
          quantity: i.quantity,
          lineTotal: i.line_total,
        })),
      }).catch((e) => console.error("confirmation email failed", e instanceof Error ? e.message : e)),
    );
  }

  revalidatePath("/", "layout");
  redirect(payment.kind === "redirect" ? payment.url : `/${locale}/orders/${order.id}?placed=1`);
}
