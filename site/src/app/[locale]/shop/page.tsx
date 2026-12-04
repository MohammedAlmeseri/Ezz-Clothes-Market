// -----------------------------
// Shop: the whole collection with search and filters.
// The filter bar stays under the header while you scroll and applies
// each choice at once. It is still a plain GET form, so results are
// shareable links and work without JavaScript.
// -----------------------------
import type { Metadata } from "next";
import Link from "next/link";
import { ProductGrid } from "@/components/product/ProductGrid";
import { AutoSubmitForm } from "@/components/shop/AutoSubmitForm";
import { colorOptions, filterProducts, getAllProducts, type ShopFilters } from "@/lib/catalog";
import { formatPrice, pick, plural } from "@/lib/i18n";
import { resolveLocale } from "@/lib/i18n/server";
import { CATEGORIES, SIZES, type Category, type OfferKey, type Size } from "@/lib/types";
import styles from "./shop.module.css";

const PRICE_STEPS = [400, 700, 800, 1000];

export async function generateMetadata({ params }: PageProps<"/[locale]/shop">): Promise<Metadata> {
  const { t } = await resolveLocale(params);
  return { title: t.shop.title };
}

export default async function ShopPage({ params, searchParams }: PageProps<"/[locale]/shop">) {
  const { locale, t } = await resolveLocale(params);
  const query = await searchParams;
  const one = (key: string) => (typeof query[key] === "string" ? (query[key] as string) : undefined);

  // Only accept known values from the address bar.
  const filters: ShopFilters = {
    category: CATEGORIES.includes(one("category") as Category) ? (one("category") as Category) : undefined,
    size: SIZES.includes(one("size") as Size) ? (one("size") as Size) : undefined,
    color: one("color")?.slice(0, 40),
    maxPrice: Number(one("max")) > 0 ? Number(one("max")) : undefined,
    q: one("q")?.slice(0, 80),
    offer: ["three_for_1000", "four_for_1000"].includes(one("offer") ?? "")
      ? (one("offer") as OfferKey)
      : undefined,
    sort: (["price-asc", "price-desc"] as const).find((s) => s === one("sort")) ?? "featured",
  };

  const all = await getAllProducts();
  const products = filterProducts(all, filters, locale);
  const colors = colorOptions(all);
  const filtered = Object.entries(filters).some(([key, value]) => key !== "sort" && value);

  return (
    <div className="container">
      <header className="page-head">
        <h1>
          {filters.category
            ? t.categories[filters.category]
            : filters.offer
              ? t.offers[filters.offer]
              : t.shop.title}
        </h1>
        <p className="caption" role="status">
          {plural(products.length, locale, t.shop.results)}
        </p>
      </header>

      <AutoSubmitForm className={styles.filters} action={`/${locale}/shop`} aria-label={t.shop.filters}>
        <div className={styles.controls}>
          <div className={`field ${styles.search}`}>
            <label className="visually-hidden" htmlFor="q">
              {t.shop.search}
            </label>
            <input
              id="q"
              name="q"
              type="search"
              className="input"
              defaultValue={filters.q}
              placeholder={t.shop.searchPlaceholder}
            />
          </div>
          <Select id="color" label={t.shop.color} value={filters.color}>
            <option value="">{t.shop.anyColor}</option>
            {colors.map((c) => (
              <option key={c.key} value={c.key}>
                {pick(c.label, locale).split(" & ")[0]}
              </option>
            ))}
          </Select>
          <Select id="size" label={t.shop.size} value={filters.size}>
            <option value="">{t.shop.anySize}</option>
            {SIZES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </Select>
          <Select id="max" label={t.shop.maxPrice} value={filters.maxPrice?.toString()}>
            <option value="">{t.shop.anyPrice}</option>
            {PRICE_STEPS.map((p) => (
              <option key={p} value={p}>
                {formatPrice(p, locale)}
              </option>
            ))}
          </Select>
          <Select id="sort" label={t.shop.sort} value={filters.sort}>
            <option value="featured">{t.shop.sortFeatured}</option>
            <option value="price-asc">{t.shop.sortPriceAsc}</option>
            <option value="price-desc">{t.shop.sortPriceDesc}</option>
          </Select>
        </div>

        {/* Categories as chips: radio buttons, so one is always chosen and arrow keys move between them */}
        <fieldset className={styles.chips}>
          <legend className="visually-hidden">{t.shop.category}</legend>
          {[
            { key: "", label: t.categories.all },
            ...CATEGORIES.map((c) => ({ key: c, label: t.categories[c] })),
          ].map((chip) => (
            <label key={chip.key || "all"} className={styles.chip}>
              <input
                type="radio"
                name="category"
                value={chip.key}
                defaultChecked={(filters.category ?? "") === chip.key}
              />
              {chip.label}
            </label>
          ))}
        </fieldset>

        {filters.offer && <input type="hidden" name="offer" value={filters.offer} />}
        {/* Applies on change; this button is for Enter and for browsers without JavaScript. */}
        <button type="submit" className="visually-hidden">
          {t.shop.apply}
        </button>
        {filtered && (
          <Link href={`/${locale}/shop`} className={`btn btn-ghost ${styles.clear}`}>
            {t.shop.clear}
          </Link>
        )}
      </AutoSubmitForm>

      {products.length > 0 ? (
        <ProductGrid products={products} locale={locale} t={t} eager={4} />
      ) : (
        <div className="empty">
          <h2>{t.shop.noResultsTitle}</h2>
          <p className="muted">{t.shop.noResultsText}</p>
          <Link href={`/${locale}/shop`} className="btn btn-secondary">
            {t.shop.clear}
          </Link>
        </div>
      )}
    </div>
  );
}

// A labelled native select (keyboard and screen-reader friendly by default).
function Select({
  id,
  label,
  value,
  children,
}: {
  id: string;
  label: string;
  value?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="field">
      <label className="visually-hidden" htmlFor={id}>
        {label}
      </label>
      <select id={id} name={id} className="select" defaultValue={value ?? ""}>
        {children}
      </select>
    </div>
  );
}
