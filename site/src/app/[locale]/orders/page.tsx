// -----------------------------
// My orders: newest first, with status.
// -----------------------------
import type { Metadata } from "next";
import Link from "next/link";
import { createClient, getUser } from "@/lib/supabase/server";
import { fill, formatDate, formatPrice, plural } from "@/lib/i18n";
import { resolveLocale } from "@/lib/i18n/server";
import { statusTone } from "@/lib/orders";
import type { OrderStatus } from "@/lib/types";
import styles from "./orders.module.css";

export async function generateMetadata({ params }: PageProps<"/[locale]/orders">): Promise<Metadata> {
  const { t } = await resolveLocale(params);
  return { title: t.orders.title, robots: { index: false } };
}

export default async function OrdersPage({ params }: PageProps<"/[locale]/orders">) {
  const { locale, t } = await resolveLocale(params);
  const supabase = await createClient();
  const user = await getUser();
  const { data: orders } = await supabase
    .from("orders")
    .select("id, number, status, total, created_at, order_items(quantity)")
    .eq("user_id", user?.id ?? "")
    .order("created_at", { ascending: false });

  return (
    <div className="container">
      <header className="page-head">
        <h1>{t.orders.title}</h1>
      </header>
      {orders && orders.length > 0 ? (
        <ul className={styles.list}>
          {orders.map((order) => {
            const units = (order.order_items as { quantity: number }[]).reduce((s, i) => s + i.quantity, 0);
            const status = order.status as OrderStatus;
            return (
              <li key={order.id}>
                <Link href={`/${locale}/orders/${order.id}`} className={styles.row}>
                  <span className={styles.number}>{fill(t.orders.number, { number: order.number })}</span>
                  <span className="caption">
                    {fill(t.orders.placed, { date: formatDate(order.created_at, locale) })}
                  </span>
                  <span className="caption">{plural(units, locale, t.orders.items)}</span>
                  <span className="badge" data-tone={statusTone(status)}>
                    {t.orders.status[status]}
                  </span>
                  <span className="price">
                    <bdi>{formatPrice(Number(order.total), locale)}</bdi>
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      ) : (
        <div className="empty">
          <h2>{t.orders.emptyTitle}</h2>
          <p className="muted">{t.orders.emptyText}</p>
          <Link href={`/${locale}/shop`} className="btn btn-primary">
            {t.cart.browse}
          </Link>
        </div>
      )}
    </div>
  );
}
