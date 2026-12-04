// -----------------------------
// Order emails through Resend. Without a RESEND_API_KEY (local setup)
// the email is printed to the server console instead of being sent.
// Sign-up and password-reset emails are sent by Supabase Auth itself.
// -----------------------------
import "server-only";
import { Resend } from "resend";
import { serverEnv, SITE_URL } from "@/lib/env";
import { fill, formatPrice, getDictionary, pick, type Locale } from "@/lib/i18n";

interface OrderEmail {
  to: string;
  locale: Locale;
  orderId: string;
  orderNumber: number;
  total: number;
  items: {
    name: Record<string, string>;
    color: Record<string, string>;
    size: string;
    quantity: number;
    lineTotal: number;
  }[];
}

const escape = (text: string) =>
  text.replace(
    /[&<>"']/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!,
  );

async function send(to: string, subject: string, html: string) {
  const { resendKey, emailFrom } = serverEnv();
  if (!resendKey) {
    console.info(`[email not sent: no RESEND_API_KEY] to=${to} subject="${subject}"`);
    return;
  }
  const { error } = await new Resend(resendKey).emails.send({ from: emailFrom, to, subject, html });
  if (error) console.error("Resend error", error.name);
}

// -----------------------------
// Order confirmation
// -----------------------------
export async function sendOrderConfirmation(order: OrderEmail) {
  const t = getDictionary(order.locale);
  const dir = order.locale === "ar" ? "rtl" : "ltr";
  const number = fill(t.orders.number, { number: order.orderNumber });
  const rows = order.items
    .map(
      (item) =>
        `<tr><td style="padding:6px 0">${escape(pick(item.name, order.locale))}, ${escape(pick(item.color, order.locale))}, ${escape(item.size)} × ${item.quantity}</td><td style="padding:6px 0;text-align:end">${formatPrice(item.lineTotal, order.locale)}</td></tr>`,
    )
    .join("");
  const html = `<div dir="${dir}" style="font-family:Arial,sans-serif;color:#231A1A;max-width:520px">
    <h1 style="font-size:22px">${escape(t.orders.thanksTitle)}</h1>
    <p>${escape(number)}</p>
    <table style="width:100%;border-collapse:collapse">${rows}
      <tr><td style="padding-top:12px;border-top:2px solid #B39C6B"><strong>${escape(t.cart.total)}</strong></td>
      <td style="padding-top:12px;border-top:2px solid #B39C6B;text-align:end"><strong>${formatPrice(order.total, order.locale)}</strong></td></tr>
    </table>
    <p><a href="${SITE_URL}/${order.locale}/orders/${order.orderId}">${escape(t.nav.orders)}</a></p>
  </div>`;
  await send(order.to, `${t.meta.siteName}: ${number}`, html);
}

// -----------------------------
// Status update (shipped, delivered, …)
// -----------------------------
export async function sendStatusUpdate(
  order: Pick<OrderEmail, "to" | "locale" | "orderId" | "orderNumber"> & { status: string },
) {
  const t = getDictionary(order.locale);
  const number = fill(t.orders.number, { number: order.orderNumber });
  const status = t.orders.status[order.status as keyof typeof t.orders.status] ?? order.status;
  const html = `<div dir="${order.locale === "ar" ? "rtl" : "ltr"}" style="font-family:Arial,sans-serif;color:#231A1A">
    <p>${escape(number)}: <strong>${escape(status)}</strong></p>
    <p><a href="${SITE_URL}/${order.locale}/orders/${order.orderId}">${escape(t.nav.orders)}</a></p></div>`;
  await send(order.to, `${t.meta.siteName}: ${number}, ${status}`, html);
}
