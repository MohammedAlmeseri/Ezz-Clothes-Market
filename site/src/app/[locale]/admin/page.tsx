// -----------------------------
// Dashboard overview. The focal figure is the period's revenue (this
// month, last month or the last 30 days); the rest supports it: three
// small stats, the 12-month line beside the month comparison, best
// sellers and colours, low stock and the latest orders.
// -----------------------------
import type { Metadata } from "next";
import Link from "next/link";
import { MonthCompare, RevenueChart } from "@/components/admin/Charts";
import { bestSellers90, change, listOrders, lowStock, salesByMonth, salesWindow } from "@/lib/admin";
import { fill, formatDate, formatMonth, formatNumber, formatPercent, formatPrice, pick } from "@/lib/i18n";
import { resolveLocale } from "@/lib/i18n/server";
import { statusTone } from "@/lib/orders";
import styles from "./admin.module.css";

export async function generateMetadata({ params }: PageProps<"/[locale]/admin">): Promise<Metadata> {
  const { t } = await resolveLocale(params);
  return { title: t.admin.title };
}

const PERIODS = ["month", "last", "30"] as const;
const LOW_SHOWN = 8; // the most urgent; the stock page has the full list
type Period = (typeof PERIODS)[number];

export default async function AdminOverview({ params, searchParams }: PageProps<"/[locale]/admin">) {
  const { locale, t } = await resolveLocale(params);
  const asked = (await searchParams).period;
  const period: Period = PERIODS.find((p) => p === asked) ?? "month";
  const [months, best, low, recent, window30] = await Promise.all([
    salesByMonth(12),
    bestSellers90(5),
    lowStock(2),
    listOrders({ limit: 6 }),
    period === "30" ? salesWindow(30) : null,
  ]);
  const now = months.at(-1)!;
  const prev = months.at(-2)!;
  // The figures the hero and the three stats show, and what they compare with.
  const [cur, before] =
    period === "30" && window30
      ? [window30.current, window30.previous]
      : period === "last"
        ? [prev, months.at(-3)!]
        : [now, prev];
  const periodLabel = {
    month: t.admin.periodThisMonth,
    last: t.admin.periodLastMonth,
    "30": t.admin.period30,
  }[period];
  const aov = cur.orders ? cur.revenue / cur.orders : 0;
  const prevAov = before.orders ? before.revenue / before.orders : 0;
  const revenueChange = change(cur.revenue, before.revenue);
  const maxUnits = Math.max(1, ...best.products.map((b) => b.units));
  const maxColourUnits = Math.max(1, ...best.colours.map((b) => b.units));

  const deltaText = (value: number | null) =>
    value === null
      ? t.admin.noComparison
      : fill(period === "month" ? t.admin.vsLastMonth : t.admin.vsBefore, {
          change: formatPercent(value, locale),
        });
  const direction = (value: number | null) =>
    value === null || value === 0 ? undefined : value > 0 ? "up" : "down";

  return (
    <>
      <header className={styles.head}>
        <h1>{t.admin.overview}</h1>
        <nav className={styles.periods} aria-label={t.admin.period}>
          {PERIODS.map((p) => (
            <Link
              key={p}
              href={p === "month" ? `/${locale}/admin` : `/${locale}/admin?period=${p}`}
              className={styles.periodLink}
              aria-current={p === period ? "page" : undefined}
            >
              {{ month: t.admin.periodThisMonth, last: t.admin.periodLastMonth, "30": t.admin.period30 }[p]}
            </Link>
          ))}
        </nav>
      </header>

      {/* -----------------------------
          Focal figure
          ----------------------------- */}
      <section className={styles.hero} aria-label={periodLabel}>
        <p className={styles.heroLabel}>
          {t.admin.revenue}, {periodLabel}
        </p>
        <p className={styles.heroValue}>
          <bdi>{formatPrice(cur.revenue, locale)}</bdi>
        </p>
        <span className={styles.heroRule} aria-hidden />
        <p className={styles.delta} data-direction={direction(revenueChange)}>
          <bdi>{deltaText(revenueChange)}</bdi>
        </p>
        <div className={styles.stats}>
          {[
            {
              label: t.admin.ordersCount,
              value: formatNumber(cur.orders, locale),
              delta: change(cur.orders, before.orders),
            },
            {
              label: t.admin.units,
              value: formatNumber(cur.units, locale),
              delta: change(cur.units, before.units),
            },
            {
              label: t.admin.averageOrder,
              value: formatPrice(Math.round(aov), locale),
              delta: change(aov, prevAov),
            },
          ].map((stat) => (
            <div key={stat.label} className={styles.stat}>
              <span className={styles.statLabel}>{stat.label}</span>
              <bdi className={styles.statValue}>{stat.value}</bdi>
              <span className={styles.delta} data-direction={direction(stat.delta)}>
                <bdi>{stat.delta === null ? "" : formatPercent(stat.delta, locale)}</bdi>
              </span>
            </div>
          ))}
        </div>
      </section>

      {/* -----------------------------
          Trend beside the month comparison
          ----------------------------- */}
      <div className={styles.split}>
        <section className={styles.panel}>
          <RevenueChart
            title={t.admin.revenueTitle}
            rtl={locale === "ar"}
            points={months.map((m) => ({
              label: formatMonth(m.month, locale),
              value: m.revenue,
              display: formatPrice(m.revenue, locale),
            }))}
          />
        </section>
        <section className={styles.panel}>
          <MonthCompare
            title={t.admin.compareTitle}
            legend={{ current: formatMonth(now.month, locale), previous: formatMonth(prev.month, locale) }}
            pairs={[
              {
                label: t.admin.revenue,
                current: now.revenue,
                previous: prev.revenue,
                currentDisplay: formatPrice(now.revenue, locale),
                previousDisplay: formatPrice(prev.revenue, locale),
              },
              {
                label: t.admin.ordersCount,
                current: now.orders,
                previous: prev.orders,
                currentDisplay: formatNumber(now.orders, locale),
                previousDisplay: formatNumber(prev.orders, locale),
              },
              {
                label: t.admin.units,
                current: now.units,
                previous: prev.units,
                currentDisplay: formatNumber(now.units, locale),
                previousDisplay: formatNumber(prev.units, locale),
              },
            ]}
          />
        </section>
      </div>

      {/* -----------------------------
          Best sellers and best colours (last 90 days)
          ----------------------------- */}
      <div className={styles.pair}>
        <section className={styles.panel} aria-labelledby="best-title">
          <h2 id="best-title" className={styles.panelTitle}>
            {t.admin.topProducts}
          </h2>
          {best.products.length > 0 ? (
            <ol className={styles.ranked}>
              {best.products.map((item) => (
                <li key={item.id}>
                  <span>{pick(item.name, locale)}</span>
                  <bdi className="num">{formatNumber(item.units, locale)}</bdi>
                  <span
                    className={styles.rankBar}
                    style={{ inlineSize: `${(item.units / maxUnits) * 100}%` }}
                    aria-hidden
                  />
                </li>
              ))}
            </ol>
          ) : (
            <p className="caption">{t.admin.noOrders}</p>
          )}
        </section>
        <section className={styles.panel} aria-labelledby="colours-title">
          <h2 id="colours-title" className={styles.panelTitle}>
            {t.admin.topColours}
          </h2>
          {best.colours.length > 0 ? (
            <ol className={styles.ranked}>
              {best.colours.map((item) => (
                <li key={item.id}>
                  <span>{pick(item.name, locale)}</span>
                  <bdi className="num">{formatNumber(item.units, locale)}</bdi>
                  <span
                    className={styles.rankBar}
                    style={{ inlineSize: `${(item.units / maxColourUnits) * 100}%` }}
                    aria-hidden
                  />
                </li>
              ))}
            </ol>
          ) : (
            <p className="caption">{t.admin.noOrders}</p>
          )}
        </section>
      </div>

      {/* -----------------------------
          Low stock
          ----------------------------- */}
      <section className={styles.panel} aria-labelledby="low-title">
        <h2 id="low-title" className={styles.panelTitle}>
          {t.admin.lowStock}
        </h2>
        {low.length > 0 ? (
          <ul className={styles.ranked}>
            {low.slice(0, LOW_SHOWN).map((item) => (
              <li key={`${item.productId}-${pick(item.color, "en")}-${item.size}`}>
                <Link href={`/${locale}/admin/products/${item.productId}`}>
                  {pick(item.name, locale)}, {pick(item.color, locale)}, {item.size}
                </Link>
                <span className="badge" data-tone={item.stock === 0 ? "error" : "warning"}>
                  {item.stock === 0 ? t.product.soldOut : formatNumber(item.stock, locale)}
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="caption">{t.admin.lowStockEmpty}</p>
        )}
        {low.length > LOW_SHOWN && (
          <Link href={`/${locale}/admin/stock?show=low`} className="caption">
            {t.admin.stock} ({formatNumber(low.length, locale)})
          </Link>
        )}
      </section>

      {/* -----------------------------
          Latest orders
          ----------------------------- */}
      <section className="stack" aria-labelledby="recent-title">
        <div className={styles.head}>
          <h2 id="recent-title" className={styles.panelTitle}>
            {t.admin.recentOrders}
          </h2>
          <Link href={`/${locale}/admin/orders`} className="caption">
            {t.admin.orders}
          </Link>
        </div>
        <div className={styles.tableWrap}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th scope="col">#</th>
                <th scope="col">{t.admin.customer}</th>
                <th scope="col">{t.admin.date}</th>
                <th scope="col">{t.admin.status}</th>
                <th scope="col" className="num">
                  {t.admin.total}
                </th>
              </tr>
            </thead>
            <tbody>
              {recent.map((order) => (
                <tr key={order.id}>
                  <td>
                    <Link href={`/${locale}/admin/orders/${order.id}`} className={styles.rowLink}>
                      {order.number}
                    </Link>
                  </td>
                  <td>{order.contact.name}</td>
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
              {recent.length === 0 && (
                <tr>
                  <td colSpan={5} className="caption">
                    {t.admin.noOrders}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}
