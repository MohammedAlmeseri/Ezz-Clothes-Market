// -----------------------------
// All products, including hidden ones, with price range and status.
// Category chips (with counts) and a name search, so a piece is quick to find.
// -----------------------------
import Image from "next/image";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { fill, formatPrice, pick } from "@/lib/i18n";
import { resolveLocale } from "@/lib/i18n/server";
import { CATEGORIES, type Category, type I18nText } from "@/lib/types";
import styles from "../admin.module.css";

export default async function AdminProducts({ params, searchParams }: PageProps<"/[locale]/admin/products">) {
  const { locale, t } = await resolveLocale(params);
  const query = await searchParams;
  const category = CATEGORIES.find((c) => c === query.category);
  const q = typeof query.q === "string" ? query.q.trim().slice(0, 60) : "";
  const supabase = await createClient();
  const { data } = await supabase
    .from("products")
    .select("id, slug, name, category, status, product_variants(price, images, status)")
    .order("sort");
  const all = data ?? [];
  // Search every language, so "hoodie", "هودي" and "kapüşonlu" all find it.
  const words = q.toLocaleLowerCase().split(/\s+/).filter(Boolean);
  const rows = all.filter(
    (p) =>
      (!category || p.category === category) &&
      words.every((w) =>
        Object.values((p.name as I18nText) ?? {})
          .join(" ")
          .toLocaleLowerCase()
          .includes(w),
      ),
  );
  const count = (c?: Category) => all.filter((p) => !c || p.category === c).length;
  const chipHref = (c?: Category) => {
    const params = new URLSearchParams(
      Object.entries({ category: c, q }).filter((e): e is [string, string] => !!e[1]),
    );
    return params.size ? `/${locale}/admin/products?${params}` : `/${locale}/admin/products`;
  };
  const statusLabel = {
    active: t.admin.statusActive,
    coming_soon: t.admin.statusComingSoon,
    hidden: t.admin.statusHidden,
  } as const;

  return (
    <>
      <header className={styles.head}>
        <h1>{t.admin.products}</h1>
        <Link href={`/${locale}/admin/products/new`} className="btn btn-primary">
          {t.admin.newProduct}
        </Link>
      </header>

      <nav className={styles.statusChips} aria-label={t.admin.category}>
        {[undefined, ...CATEGORIES].map((c) => (
          <Link
            key={c ?? "all"}
            href={chipHref(c)}
            className={styles.statusChip}
            aria-current={c === category ? "page" : undefined}
          >
            {c ? t.categories[c] : t.categories.all}
            <small className="num">{count(c)}</small>
          </Link>
        ))}
      </nav>
      <form className={styles.toolbar} method="get">
        {category && <input type="hidden" name="category" value={category} />}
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

      <div className={styles.tableWrap}>
        <table className={styles.table}>
          <thead>
            <tr>
              <th scope="col" style={{ width: 56 }} />
              <th scope="col">{t.admin.product}</th>
              <th scope="col">{t.admin.variants}</th>
              <th scope="col">{t.admin.productStatus}</th>
              <th scope="col" className="num">
                {t.admin.price}
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((p) => {
              const variants = p.product_variants as { price: number; images: string[]; status: string }[];
              const prices = variants.map((v) => Number(v.price));
              const min = Math.min(...prices);
              const max = Math.max(...prices);
              const name = pick(p.name as I18nText, locale);
              return (
                <tr key={p.id}>
                  <td>
                    {variants[0]?.images[0] && (
                      <Image src={variants[0].images[0]} alt="" width={44} height={55} className="photo" />
                    )}
                  </td>
                  <td>
                    <Link
                      href={`/${locale}/admin/products/${p.id}`}
                      className={styles.rowLink}
                      aria-label={fill(t.admin.edit, { name })}
                    >
                      {name}
                    </Link>
                  </td>
                  <td>{variants.length}</td>
                  <td>
                    <span
                      className="badge"
                      data-tone={
                        p.status === "active" ? "success" : p.status === "hidden" ? undefined : "warning"
                      }
                    >
                      {statusLabel[p.status as keyof typeof statusLabel]}
                    </span>
                  </td>
                  <td className="num">
                    <bdi>
                      {min === max
                        ? formatPrice(min, locale)
                        : `${formatPrice(min, locale)} – ${formatPrice(max, locale)}`}
                    </bdi>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </>
  );
}
