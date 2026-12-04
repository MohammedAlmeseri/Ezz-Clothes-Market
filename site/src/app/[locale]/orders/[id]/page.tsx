// -----------------------------
// One order: status steps, pieces, address and totals.
// Row-level security means a customer can only open their own orders.
// -----------------------------
import type { Metadata } from "next";
import Image from "next/image";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { fill, formatDateTime, formatPrice, pick } from "@/lib/i18n";
import { resolveLocale } from "@/lib/i18n/server";
import { statusTone } from "@/lib/orders";
import type { I18nText, OrderStatus } from "@/lib/types";
import styles from "../orders.module.css";

export async function generateMetadata({ params }: PageProps<"/[locale]/orders/[id]">): Promise<Metadata> {
  const { t } = await resolveLocale(params);
  return { title: t.orders.title, robots: { index: false } };
}

const STEPS: OrderStatus[] = ["paid", "preparing", "shipped", "delivered"];

export default async function OrderPage({ params, searchParams }: PageProps<"/[locale]/orders/[id]">) {
  const { locale, t } = await resolveLocale(params);
  const { id } = await params;
  const placed = (await searchParams).placed === "1";
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();

  const supabase = await createClient();
  const { data: order } = await supabase
    .from("orders")
    .select(
      "id, number, status, subtotal, discount, shipping, total, contact, shipping_address, created_at, order_items(id, product_name, color_name, image, size, quantity, line_total)",
    )
    .eq("id", id)
    .maybeSingle();
  if (!order) notFound();

  const status = order.status as OrderStatus;
  const reached = STEPS.indexOf(status);
  const address = order.shipping_address as Record<string, string | null>;
  const contact = order.contact as { email?: string };

  return (
    <div className={`container ${styles.detail}`}>
      {placed && (
        <div className="form-alert" data-tone="success" role="status">
          <strong>{t.orders.thanksTitle}</strong> {fill(t.orders.thanksText, { email: contact.email ?? "" })}
        </div>
      )}
      <header className="page-head">
        <h1>{fill(t.orders.number, { number: order.number })}</h1>
        <p className="caption">{fill(t.orders.placed, { date: formatDateTime(order.created_at, locale) })}</p>
        <p>
          <span className="badge" data-tone={statusTone(status)}>
            {t.orders.status[status]}
          </span>
        </p>
      </header>

      {reached >= 0 && (
        <ol className={styles.timeline} aria-label={t.admin.status}>
          {STEPS.map((step, i) => (
            <li
              key={step}
              data-done={i <= reached || undefined}
              aria-current={i === reached ? "step" : undefined}
            >
              {t.orders.status[step]}
            </li>
          ))}
        </ol>
      )}

      <section className="card panel stack" aria-labelledby="items-title">
        <h2 id="items-title">{t.admin.items}</h2>
        <ul className={styles.items}>
          {(order.order_items as Record<string, unknown>[]).map((item) => (
            <li key={String(item.id)} className={styles.item}>
              <div className={styles.itemThumb}>
                {item.image ? <Image src={String(item.image)} alt="" fill sizes="64px" /> : null}
              </div>
              <div>
                <p>{pick(item.product_name as I18nText, locale)}</p>
                <p className="caption">
                  {pick(item.color_name as I18nText, locale)}, {String(item.size)} × {String(item.quantity)}
                </p>
              </div>
              <span className="price">
                <bdi>{formatPrice(Number(item.line_total), locale)}</bdi>
              </span>
            </li>
          ))}
        </ul>
        <dl className="stack" style={{ margin: 0 }}>
          {Number(order.discount) > 0 && (
            <div className="caption">
              {t.cart.discount}: <bdi dir="ltr">−{formatPrice(Number(order.discount), locale)}</bdi>
            </div>
          )}
          <div>
            <strong>
              {t.cart.total}: <bdi>{formatPrice(Number(order.total), locale)}</bdi>
            </strong>
          </div>
        </dl>
      </section>

      <section className="card panel stack" aria-labelledby="address-title">
        <h2 id="address-title">{t.admin.address}</h2>
        <p>
          {address.full_name}
          <br />
          {[address.line1, address.line2, address.district, address.city, address.postal_code]
            .filter(Boolean)
            .join(locale === "ar" ? "، " : ", ")}
          <br />
          <bdi dir="ltr">{address.phone}</bdi>
        </p>
      </section>
    </div>
  );
}
