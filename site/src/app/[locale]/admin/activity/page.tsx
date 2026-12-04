// -----------------------------
// Activity: who changed which product, price, stock or order, and when.
// Reads the two audit tables the owner actions already write to.
// -----------------------------
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { fill, formatDateTime, pick, type Dictionary } from "@/lib/i18n";
import { resolveLocale } from "@/lib/i18n/server";
import type { I18nText, OrderStatus } from "@/lib/types";
import styles from "../admin.module.css";

const LIMIT = 100;

interface Entry {
  id: string;
  at: string;
  who: string;
  what: string;
  href?: string;
}

export default async function AdminActivity({ params }: PageProps<"/[locale]/admin/activity">) {
  const { locale, t } = await resolveLocale(params);
  const supabase = await createClient();
  const [{ data: catalog }, { data: orders }] = await Promise.all([
    supabase
      .from("catalog_events")
      .select("id, action, created_at, product_id, products(name), profiles(full_name)")
      .order("created_at", { ascending: false })
      .limit(LIMIT),
    supabase
      .from("order_events")
      .select("id, kind, from_status, to_status, created_at, order_id, orders(number), profiles(full_name)")
      .order("created_at", { ascending: false })
      .limit(LIMIT),
  ]);

  const nameOf = (profile: unknown, fallback: string) =>
    (profile as { full_name?: string } | null)?.full_name || fallback;
  const status = (s: unknown) => (s ? t.orders.status[s as OrderStatus] : "");

  const entries: Entry[] = [
    ...(catalog ?? []).map((e) => {
      const product = pick((e.products as { name?: I18nText } | null)?.name, locale);
      return {
        id: `c${e.id}`,
        at: e.created_at as string,
        who: nameOf(e.profiles, t.admin.systemActor),
        what: catalogText(String(e.action), product, t),
        href: e.product_id ? `/${locale}/admin/products/${e.product_id}` : undefined,
      };
    }),
    ...(orders ?? []).map((e) => {
      const number = (e.orders as { number?: number } | null)?.number ?? "";
      const text = {
        created: fill(t.admin.actOrderCreated, { number }),
        paid: fill(t.admin.actPaid, { number }),
        status_change: fill(t.admin.actStatus, {
          number,
          from: status(e.from_status),
          to: status(e.to_status),
        }),
        note: fill(t.admin.actNote, { number }),
      }[String(e.kind) as "created" | "paid" | "status_change" | "note"];
      return {
        id: `o${e.id}`,
        at: e.created_at as string,
        // Orders are placed by the customer; payments are recorded by the system.
        who: nameOf(e.profiles, e.kind === "created" ? t.admin.customerActor : t.admin.systemActor),
        what: text ?? String(e.kind),
        href: `/${locale}/admin/orders/${e.order_id}`,
      };
    }),
  ]
    .sort((a, b) => b.at.localeCompare(a.at))
    .slice(0, LIMIT);

  return (
    <>
      <header className={styles.head}>
        <h1>{t.admin.activity}</h1>
      </header>
      <div className={styles.tableWrap}>
        <table className={styles.table}>
          <thead>
            <tr>
              <th scope="col">{t.admin.when}</th>
              <th scope="col">{t.admin.who}</th>
              <th scope="col">{t.admin.what}</th>
            </tr>
          </thead>
          <tbody>
            {entries.map((e) => (
              <tr key={e.id}>
                <td className="caption">
                  <time dateTime={e.at}>{formatDateTime(e.at, locale)}</time>
                </td>
                <td>{e.who}</td>
                <td>{e.href ? <Link href={e.href}>{e.what}</Link> : e.what}</td>
              </tr>
            ))}
            {entries.length === 0 && (
              <tr>
                <td colSpan={3} className="caption">
                  {t.admin.activityEmpty}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </>
  );
}

function catalogText(action: string, product: string, t: Dictionary): string {
  const templates: Record<string, string> = {
    product_saved: t.admin.actProductSaved,
    photo_added: t.admin.actPhotoAdded,
    product_created: t.admin.actProductCreated,
    colour_added: t.admin.actColourAdded,
    stock_saved: t.admin.actStockSaved,
  };
  return templates[action] ? fill(templates[action], { product }) : action;
}
