// -----------------------------
// CSV export of orders for the owner (opens in Excel or Google Sheets).
// -----------------------------
import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { dayBounds } from "@/lib/orders";
import { ORDER_STATUSES } from "@/lib/types";

/** Quotes a CSV cell and defuses spreadsheet formulas (=, +, -, @, tab, CR: OWASP CSV injection). */
function cell(value: unknown): string {
  let text = value === null || value === undefined ? "" : String(value);
  if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return `"${text.replace(/"/g, '""')}"`;
}

export async function GET(request: NextRequest) {
  const supabase = await createClient();
  const { data: owner } = await supabase.rpc("is_owner");
  if (owner !== true) return new NextResponse("Forbidden", { status: 403 });

  const status = request.nextUrl.searchParams.get("status");
  let query = supabase
    .from("orders")
    .select(
      "number, created_at, status, subtotal, discount, shipping, total, contact, shipping_address, payment_reference",
    )
    .order("created_at", { ascending: false });
  if (status && (ORDER_STATUSES as readonly string[]).includes(status)) query = query.eq("status", status);
  // Same date range as the orders page, so the file matches what the owner sees.
  const range = dayBounds(
    request.nextUrl.searchParams.get("from") ?? undefined,
    request.nextUrl.searchParams.get("to") ?? undefined,
  );
  if (range.from) query = query.gte("created_at", range.from);
  if (range.to) query = query.lte("created_at", range.to);
  const { data, error } = await query;
  if (error) return new NextResponse("Failed", { status: 500 });

  const header = [
    "number",
    "date",
    "status",
    "subtotal",
    "discount",
    "shipping",
    "total",
    "name",
    "phone",
    "email",
    "city",
    "district",
    "address",
    "payment_reference",
  ];
  const rows = (data ?? []).map((o) => {
    const c = o.contact as Record<string, string>;
    const a = o.shipping_address as Record<string, string | null>;
    return [
      o.number,
      o.created_at,
      o.status,
      o.subtotal,
      o.discount,
      o.shipping,
      o.total,
      c.name,
      c.phone,
      c.email,
      a.city,
      a.district,
      [a.line1, a.line2].filter(Boolean).join(", "),
      o.payment_reference,
    ]
      .map(cell)
      .join(",");
  });
  // UTF-8 byte order mark so Excel shows Arabic and Turkish correctly.
  const body = "﻿" + [header.join(","), ...rows].join("\r\n");
  return new NextResponse(body, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="izz-orders-${new Date().toISOString().slice(0, 10)}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
