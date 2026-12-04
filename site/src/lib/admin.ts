// -----------------------------
// Owner dashboard data. Every query runs as the signed-in user, so
// row-level security only returns the whole shop's data to the owner.
// -----------------------------
import "server-only";
import { createClient } from "@/lib/supabase/server";
import { dayBounds } from "@/lib/orders";
import type { I18nText, OrderStatus } from "@/lib/types";

/**
 * What the dashboard should show this visitor:
 *   none       not the owner: nothing
 *   enroll     owner without an authenticator yet: two-step setup
 *   challenge  owner signed in with password only: ask for the code
 *   ok         owner after two-step login: the dashboard
 */
export async function ownerAccess(): Promise<"none" | "enroll" | "challenge" | "ok"> {
  const supabase = await createClient();
  const { data: role } = await supabase.rpc("has_owner_role");
  if (role !== true) return "none";
  const { data: level } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
  if (level?.currentLevel === "aal2") return "ok";
  const { data: factors } = await supabase.auth.mfa.listFactors();
  return (factors?.totp ?? []).some((f) => f.status === "verified") ? "challenge" : "enroll";
}

// -----------------------------
// Monthly figures and this-month vs last-month
// -----------------------------
export interface MonthFigures {
  month: string; // ISO date of the 1st
  revenue: number;
  orders: number;
  units: number;
}

export async function salesByMonth(months = 12): Promise<MonthFigures[]> {
  const supabase = await createClient();
  const { data } = await supabase.rpc("sales_by_month", { months });
  const rows = new Map(
    ((data ?? []) as Record<string, unknown>[]).map((r) => [
      String(r.month).slice(0, 7),
      { revenue: Number(r.revenue), orders: Number(r.orders), units: Number(r.units) },
    ]),
  );
  // Fill empty months with zeros so the chart has an even time axis.
  const result: MonthFigures[] = [];
  // Current month in Turkish time, matching sales_by_month in the database.
  const [year, month] = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Istanbul" })
    .format(new Date())
    .split("-")
    .map(Number);
  for (let i = months - 1; i >= 0; i--) {
    const d = new Date(Date.UTC(year!, month! - 1 - i, 1));
    const key = d.toISOString().slice(0, 7);
    result.push({ month: `${key}-01`, ...(rows.get(key) ?? { revenue: 0, orders: 0, units: 0 }) });
  }
  return result;
}

/** Relative change, or null when there is nothing to compare with. */
export function change(current: number, previous: number): number | null {
  return previous > 0 ? (current - previous) / previous : null;
}

// Paid-and-later statuses count as sales everywhere on the dashboard.
const SOLD = ["paid", "preparing", "shipped", "delivered"];

// -----------------------------
// Rolling window: the last `days` days vs the `days` before them
// -----------------------------
export interface Figures {
  revenue: number;
  orders: number;
  units: number;
}

export async function salesWindow(days: number): Promise<{ current: Figures; previous: Figures }> {
  const supabase = await createClient();
  const now = Date.now();
  const split = now - days * 86_400_000;
  const since = new Date(now - 2 * days * 86_400_000).toISOString();
  // shortcut: sums in memory over the window's orders; fine for a small shop, move to SQL past a few thousand a month.
  const { data } = await supabase
    .from("orders")
    .select("total, created_at, order_items(quantity)")
    .in("status", SOLD)
    .gte("created_at", since);
  const empty = (): Figures => ({ revenue: 0, orders: 0, units: 0 });
  const result = { current: empty(), previous: empty() };
  for (const row of data ?? []) {
    const bucket = Date.parse(row.created_at as string) >= split ? result.current : result.previous;
    bucket.revenue += Number(row.total);
    bucket.orders += 1;
    bucket.units += ((row.order_items as { quantity: number }[]) ?? []).reduce(
      (n, i) => n + Number(i.quantity),
      0,
    );
  }
  return result;
}

// -----------------------------
// Best sellers (last 90 days): products and colours from one query
// -----------------------------
export async function bestSellers90(limit = 5) {
  const supabase = await createClient();
  const since = new Date(Date.now() - 90 * 86_400_000).toISOString();
  const { data } = await supabase
    .from("order_items")
    .select("product_id, product_name, color_name, quantity, orders!inner(status, created_at)")
    .in("orders.status", SOLD)
    .gte("orders.created_at", since);
  const products = new Map<number, { name: I18nText; units: number }>();
  // Colours are ranked by their English name, so "Black" on a hoodie and on a tee count together.
  const colours = new Map<string, { name: I18nText; units: number }>();
  for (const row of data ?? []) {
    const units = Number(row.quantity);
    const product = products.get(Number(row.product_id)) ?? { name: row.product_name as I18nText, units: 0 };
    product.units += units;
    products.set(Number(row.product_id), product);
    const colour = row.color_name as I18nText;
    const key = colour.en ?? colour.ar ?? "";
    const entry = colours.get(key) ?? { name: colour, units: 0 };
    entry.units += units;
    colours.set(key, entry);
  }
  const top = <K>(map: Map<K, { name: I18nText; units: number }>) =>
    [...map.entries()]
      .map(([id, v]) => ({ id: String(id), ...v }))
      .sort((a, b) => b.units - a.units)
      .slice(0, limit);
  return { products: top(products), colours: top(colours) };
}

export async function lowStock(threshold = 2) {
  const supabase = await createClient();
  const { data } = await supabase
    .from("variant_sizes")
    .select("size, stock, product_variants!inner(id, color, product_id, products!inner(id, name))")
    .not("stock", "is", null)
    .lte("stock", threshold)
    .order("stock");
  return (data ?? []).map((row) => {
    const variant = row.product_variants as unknown as {
      color: I18nText;
      products: { id: number; name: I18nText };
    };
    return {
      size: row.size as string,
      stock: Number(row.stock),
      color: variant.color,
      productId: variant.products.id,
      name: variant.products.name,
    };
  });
}

// -----------------------------
// Orders list with filters
// -----------------------------
export interface OrderRow {
  id: string;
  number: number;
  status: OrderStatus;
  total: number;
  created_at: string;
  contact: { name?: string; phone?: string; email?: string };
}

/** How many orders are in each status, for the status chips. */
export async function orderCounts(): Promise<Partial<Record<OrderStatus, number>>> {
  const supabase = await createClient();
  // shortcut: counts in memory over every order's status; move to a SQL group-by past a few thousand orders.
  const { data } = await supabase.from("orders").select("status");
  const counts: Partial<Record<OrderStatus, number>> = {};
  for (const row of data ?? [])
    counts[row.status as OrderStatus] = (counts[row.status as OrderStatus] ?? 0) + 1;
  return counts;
}

export async function listOrders(filters: {
  status?: OrderStatus;
  q?: string;
  from?: string;
  to?: string;
  limit?: number;
}): Promise<OrderRow[]> {
  const supabase = await createClient();
  let query = supabase
    .from("orders")
    .select("id, number, status, total, created_at, contact")
    .order("created_at", { ascending: false })
    .limit(filters.limit ?? 200);
  if (filters.status) query = query.eq("status", filters.status);
  const range = dayBounds(filters.from, filters.to);
  if (range.from) query = query.gte("created_at", range.from);
  if (range.to) query = query.lte("created_at", range.to);
  const { data } = await query;
  let rows = (data ?? []).map((r) => ({ ...r, total: Number(r.total) })) as OrderRow[];
  // shortcut: search filters in memory over the latest 200 orders; move it to SQL when the shop passes that.
  const q = filters.q?.trim().toLowerCase();
  if (q) {
    const digits = q.replace(/\D/g, "");
    rows = rows.filter(
      (r) =>
        String(r.number).includes(q) ||
        (r.contact.name ?? "").toLowerCase().includes(q) ||
        (digits.length >= 3 && (r.contact.phone ?? "").replace(/\D/g, "").includes(digits)),
    );
  }
  return rows;
}
