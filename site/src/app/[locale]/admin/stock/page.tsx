// -----------------------------
// Stock: every size of every colour in one table, filterable to sold out
// or running low, edited in place and saved together. Only the cells the
// owner changes are written (see saveStock).
// -----------------------------
import Link from "next/link";
import { StockForm } from "@/components/admin/AdminForms";
import { createClient } from "@/lib/supabase/server";
import { pick } from "@/lib/i18n";
import { resolveLocale } from "@/lib/i18n/server";
import { SIZES, type I18nText } from "@/lib/types";
import styles from "../admin.module.css";

const LOW = 2;
const FILTERS = ["all", "out", "low"] as const;

export default async function AdminStock({ params, searchParams }: PageProps<"/[locale]/admin/stock">) {
  const { locale, t } = await resolveLocale(params);
  const query = await searchParams;
  const show = FILTERS.find((f) => f === query.show) ?? "all";
  const q = typeof query.q === "string" ? query.q.trim().toLocaleLowerCase().slice(0, 60) : "";

  const supabase = await createClient();
  const { data } = await supabase
    .from("products")
    .select(
      "id, name, sort, product_variants(id, color, color_hex, status, sort, variant_sizes(size, stock))",
    )
    .order("sort");

  // One row per colour; a row stays when any of its sizes matches the filter.
  const matches = (stock: number | null) =>
    show === "all" || (stock !== null && (show === "out" ? stock === 0 : stock <= LOW));
  const rows = (data ?? []).flatMap((p) =>
    [...((p.product_variants as Record<string, unknown>[]) ?? [])]
      .sort((a, b) => Number(a.sort) - Number(b.sort))
      .map((v) => {
        const sizes = new Map(
          ((v.variant_sizes as { size: string; stock: number | null }[]) ?? []).map((s) => [s.size, s.stock]),
        );
        return {
          productId: Number(p.id),
          variantId: Number(v.id),
          name: pick(p.name as I18nText, locale),
          colour: pick(v.color as I18nText, locale),
          hex: String(v.color_hex),
          sizes,
        };
      })
      .filter((row) => SIZES.some((size) => matches(row.sizes.get(size) ?? null)))
      .filter((row) => !q || `${row.name} ${row.colour}`.toLocaleLowerCase().includes(q)),
  );
  const filterLabel = {
    all: t.admin.stockFilterAll,
    out: t.admin.stockFilterOut,
    low: t.admin.stockFilterLow,
  };

  return (
    <>
      <header className={styles.head}>
        <h1>{t.admin.stock}</h1>
        <nav className={styles.periods} aria-label={t.admin.stock}>
          {FILTERS.map((f) => (
            <Link
              key={f}
              href={f === "all" ? `/${locale}/admin/stock` : `/${locale}/admin/stock?show=${f}`}
              className={styles.periodLink}
              aria-current={f === show ? "page" : undefined}
            >
              {filterLabel[f]}
            </Link>
          ))}
        </nav>
      </header>
      <form className={styles.toolbar} method="get">
        {show !== "all" && <input type="hidden" name="show" value={show} />}
        <div className="field">
          <label className="visually-hidden" htmlFor="q">
            {t.admin.searchProducts}
          </label>
          <input
            id="q"
            name="q"
            type="search"
            className="input"
            defaultValue={q}
            placeholder={t.admin.searchProducts}
          />
        </div>
      </form>
      <p className="caption">{t.admin.stockHint}</p>

      <StockForm t={t} barClass={styles.saveBar}>
        <div className={styles.tableWrap}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th scope="col">{t.admin.product}</th>
                {SIZES.map((size) => (
                  <th key={size} scope="col" className="num">
                    {size}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.variantId}>
                  <th scope="row">
                    <span className={styles.stockName}>
                      <span className={styles.stockDot} style={{ background: row.hex }} aria-hidden />
                      <Link href={`/${locale}/admin/products/${row.productId}`} className={styles.rowLink}>
                        {row.name}
                      </Link>
                      <span className="caption">{row.colour}</span>
                    </span>
                  </th>
                  {SIZES.map((size) => {
                    const key = `${row.variantId}:${size}`;
                    const stock = row.sizes.get(size) ?? null;
                    return (
                      <td key={size} className="num">
                        <input type="hidden" name="cell" value={key} />
                        <input type="hidden" name={`orig-${key}`} value={stock ?? ""} />
                        <input
                          name={`stock-${key}`}
                          type="number"
                          min={0}
                          step="1"
                          inputMode="numeric"
                          className={`input ${styles.stockInput}`}
                          defaultValue={stock ?? ""}
                          placeholder="—"
                          data-state={
                            stock === 0 ? "out" : stock !== null && stock <= LOW ? "low" : undefined
                          }
                          aria-label={`${row.name}, ${row.colour}, ${size}`}
                        />
                      </td>
                    );
                  })}
                </tr>
              ))}
              {rows.length === 0 && (
                <tr>
                  <td colSpan={SIZES.length + 1} className="caption">
                    {t.admin.lowStockEmpty}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </StockForm>
    </>
  );
}
