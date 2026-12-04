// -----------------------------
// All orders: status chips with counts, search name/phone/number,
// a date range (Turkish days), and a CSV export of exactly what is shown.
// -----------------------------
import Link from "next/link";
import { listOrders, orderCounts } from "@/lib/admin";
import { formatDate, formatNumber, formatPrice } from "@/lib/i18n";
import { resolveLocale } from "@/lib/i18n/server";
import { statusTone } from "@/lib/orders";
import { ORDER_STATUSES, type OrderStatus } from "@/lib/types";
import styles from "../admin.module.css";

export default async function AdminOrders({ params, searchParams }: PageProps<"/[locale]/admin/orders">) {
  const { locale, t } = await resolveLocale(params);
  const query = await searchParams;
  const status = ORDER_STATUSES.find((s) => s === query.status) as OrderStatus | undefined;
  const text = (key: string) => (typeof query[key] === "string" ? (query[key] as string).slice(0, 80) : "");
  const q = text("q");
  const from = text("from");
  const to = text("to");
  const [orders, counts] = await Promise.all([listOrders({ status, q, from, to }), orderCounts()]);
  const total = Object.values(counts).reduce((n, c) => n + (c ?? 0), 0);
  // Links keep the other filters; empty values are left out of the address.
  const withParams = (path: string, extra: Record<string, string | undefined>) => {
    const params = new URLSearchParams(
      Object.entries({ q, from, to, status, ...extra }).filter((e): e is [string, string] => !!e[1]),
    );
    return params.size ? `${path}?${params}` : path;
  };
  const csvHref = withParams("/api/admin/orders-csv", { locale });

  return (
    <>
      <header className={styles.head}>
        <h1>{t.admin.orders}</h1>
        <a href={csvHref} className="btn btn-secondary">
          {t.admin.export}
        </a>
      </header>

      <nav className={styles.statusChips} aria-label={t.admin.status}>
        {[undefined, ...ORDER_STATUSES].map((s) => (
          <Link
            key={s ?? "all"}
            href={withParams(`/${locale}/admin/orders`, { status: s })}
            className={styles.statusChip}
            aria-current={s === status ? "page" : undefined}
          >
            {s ? t.orders.status[s] : t.admin.allStatuses}
            <small className="num">{formatNumber(s ? (counts[s] ?? 0) : total, locale)}</small>
          </Link>
        ))}
      </nav>

      <form className={styles.toolbar} method="get">
        {status && <input type="hidden" name="status" value={status} />}
        <div className="field">
          <label className="label" htmlFor="q">
            {t.shop.search}
          </label>
          <input
            id="q"
            name="q"
            type="search"
            className="input"
            defaultValue={q}
            placeholder={t.admin.searchOrders}
          />
        </div>
        <div className="field">
          <label className="label" htmlFor="from">
            {t.admin.dateFrom}
          </label>
          <input
            id="from"
            name="from"
            type="date"
            className="input"
            defaultValue={from}
            max={to || undefined}
          />
        </div>
        <div className="field">
          <label className="label" htmlFor="to">
            {t.admin.dateTo}
          </label>
          <input id="to" name="to" type="date" className="input" defaultValue={to} min={from || undefined} />
        </div>
        <button type="submit" className="btn btn-primary">
          {t.admin.applyFilters}
        </button>
      </form>

      <div className={styles.tableWrap}>
        <table className={styles.table}>
          <thead>
            <tr>
              <th scope="col">#</th>
              <th scope="col">{t.admin.customer}</th>
              <th scope="col">{t.checkout.phone}</th>
              <th scope="col">{t.admin.date}</th>
              <th scope="col">{t.admin.status}</th>
              <th scope="col" className="num">
                {t.admin.total}
              </th>
            </tr>
          </thead>
          <tbody>
            {orders.map((order) => (
              <tr key={order.id}>
                <td>
                  <Link href={`/${locale}/admin/orders/${order.id}`} className={styles.rowLink}>
                    {order.number}
                  </Link>
                </td>
                <td>{order.contact.name}</td>
                <td>
                  <bdi dir="ltr">{order.contact.phone}</bdi>
                </td>
                <td>{formatDate(order.created_at, locale)}</td>
                <td>
                  <span className="badge" data-tone={statusTone(order.status)}>
                    {t.orders.status[order.status]}
                  </span>
                </td>
                <td className="num">
                  <bdi>{formatPrice(order.total, locale)}</bdi>
                </td>
              </tr>
            ))}
            {orders.length === 0 && (
              <tr>
                <td colSpan={6} className="caption">
                  {t.admin.noOrders}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </>
  );
}
