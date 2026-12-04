// -----------------------------
// Edit one product. Calm by default: a header with the photo, name and
// visibility; then one row per colour that says the essentials (price,
// status, which sizes are sold out) and opens to edit. The save button
// stays pinned at the bottom. Then add another colour. To remove a
// colour, set it to "Hidden": past orders still point at it.
// -----------------------------
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronDown } from "lucide-react";
import { AddColourForm, PhotoUpload, ProductForm } from "@/components/admin/AdminForms";
import { createClient } from "@/lib/supabase/server";
import { fill, formatPrice, pick } from "@/lib/i18n";
import { resolveLocale } from "@/lib/i18n/server";
import { SIZES, type I18nText } from "@/lib/types";
import styles from "../../admin.module.css";

export default async function AdminProduct({ params }: PageProps<"/[locale]/admin/products/[id]">) {
  const { locale, t } = await resolveLocale(params);
  const { id } = await params;
  const productId = Number(id);
  if (!Number.isInteger(productId)) notFound();

  const supabase = await createClient();
  const { data: product } = await supabase
    .from("products")
    .select(
      "id, slug, name, status, product_variants(id, sku, color, color_hex, price, compare_at_price, images, status, sort, variant_sizes(size, stock))",
    )
    .eq("id", productId)
    .maybeSingle();
  if (!product) notFound();

  const variants = [...(product.product_variants as Record<string, unknown>[])].sort(
    (a, b) => Number(a.sort) - Number(b.sort),
  );
  const statusOptions = [
    { value: "active", label: t.admin.statusActive },
    { value: "coming_soon", label: t.admin.statusComingSoon },
    { value: "hidden", label: t.admin.statusHidden },
  ] as const;
  const statusLabel = Object.fromEntries(statusOptions.map((o) => [o.value, o.label])) as Record<
    string,
    string
  >;
  const cover = variants.map((v) => (v.images as string[])[0]).find(Boolean);
  const name = pick(product.name as I18nText, locale);

  return (
    <>
      <p className="caption">
        <Link href={`/${locale}/admin/products`}>{t.admin.backToProducts}</Link>
      </p>

      <ProductForm t={t} barClass={styles.saveBar}>
        <input type="hidden" name="productId" value={product.id} />

        {/* -----------------------------
            Header: photo, name, visibility
            ----------------------------- */}
        <header className={styles.productHead}>
          <div className={styles.productThumb}>
            {cover && <Image src={cover} alt="" fill sizes="72px" className="photo" />}
          </div>
          <div className={styles.productTitle}>
            <h1>{name}</h1>
            <Link href={`/${locale}/product/${product.slug}`} className="caption">
              {t.admin.viewStore}
            </Link>
          </div>
          <fieldset className={styles.segmented}>
            <legend className="visually-hidden">{t.admin.productStatus}</legend>
            {statusOptions.map((o) => (
              <label key={o.value}>
                <input
                  type="radio"
                  name="productStatus"
                  value={o.value}
                  defaultChecked={product.status === o.value}
                />
                {o.label}
              </label>
            ))}
          </fieldset>
        </header>

        {/* -----------------------------
            One row per colour: the essentials, open to edit
            ----------------------------- */}
        <h2 className={styles.panelTitle}>{t.admin.variants}</h2>
        <div className={styles.colourList}>
          {variants.map((v) => {
            const vid = Number(v.id);
            const sizes = new Map(
              (v.variant_sizes as { size: string; stock: number | null }[]).map((s) => [s.size, s.stock]),
            );
            const soldOut = SIZES.filter((s) => sizes.get(s) === 0);
            const images = v.images as string[];
            const compareAt = v.compare_at_price === null ? null : Number(v.compare_at_price);
            const summary =
              soldOut.length === 0
                ? t.admin.allSizesIn
                : soldOut.length === SIZES.length
                  ? t.admin.noSizesIn
                  : fill(t.admin.soldOutSizes, { sizes: soldOut.join(", ") });
            return (
              <details key={vid} className={styles.colour}>
                <summary className={styles.colourSummary}>
                  <span className={styles.dot} style={{ background: String(v.color_hex) }} aria-hidden />
                  <span className={styles.colourName}>{pick(v.color as I18nText, locale)}</span>
                  <span className={styles.colourMeta}>
                    <bdi className="price">{formatPrice(Number(v.price), locale)}</bdi>
                    {compareAt !== null && compareAt > Number(v.price) && (
                      <s className="price-old">
                        <bdi>{formatPrice(compareAt, locale)}</bdi>
                      </s>
                    )}
                  </span>
                  <span className={styles.colourStock} data-warn={soldOut.length > 0 || undefined}>
                    {summary}
                  </span>
                  <span
                    className="badge"
                    data-tone={
                      v.status === "active" ? "success" : v.status === "hidden" ? undefined : "warning"
                    }
                  >
                    {statusLabel[String(v.status)]}
                  </span>
                  <ChevronDown size={18} className={styles.chevron} aria-hidden />
                </summary>

                <div className={styles.colourBody}>
                  <input type="hidden" name="variantId" value={vid} />
                  <div className={styles.row3}>
                    <div className="field">
                      <label className="label" htmlFor={`price-${vid}`}>
                        {t.admin.price} (₺)
                      </label>
                      <input
                        id={`price-${vid}`}
                        name={`price-${vid}`}
                        type="number"
                        min={0}
                        step="1"
                        inputMode="numeric"
                        className="input"
                        defaultValue={Number(v.price)}
                        required
                      />
                    </div>
                    <div className="field">
                      <label className="label" htmlFor={`compareAt-${vid}`}>
                        {t.admin.compareAt} (₺)
                      </label>
                      <input
                        id={`compareAt-${vid}`}
                        name={`compareAt-${vid}`}
                        type="number"
                        min={0}
                        step="1"
                        inputMode="numeric"
                        className="input"
                        defaultValue={compareAt ?? ""}
                      />
                    </div>
                    <div className="field">
                      <label className="label" htmlFor={`status-${vid}`}>
                        {t.admin.productStatus}
                      </label>
                      <select
                        id={`status-${vid}`}
                        name={`status-${vid}`}
                        className="select"
                        defaultValue={String(v.status)}
                      >
                        {statusOptions.map((o) => (
                          <option key={o.value} value={o.value}>
                            {o.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <fieldset className={styles.stockRow}>
                    <legend className="label">{t.admin.stock}</legend>
                    <p className="hint">{t.admin.stockHint}</p>
                    <div className={styles.sizes}>
                      {SIZES.map((size) => (
                        <div key={size} className="field">
                          <label className="label" htmlFor={`stock-${vid}-${size}`}>
                            {size}
                          </label>
                          <input
                            id={`stock-${vid}-${size}`}
                            name={`stock-${vid}-${size}`}
                            type="number"
                            min={0}
                            step="1"
                            inputMode="numeric"
                            className="input"
                            placeholder="—"
                            defaultValue={sizes.get(size) ?? ""}
                          />
                          {/* The value as loaded: the save skips cells left unchanged. */}
                          <input
                            type="hidden"
                            name={`orig-stock-${vid}-${size}`}
                            value={sizes.get(size) ?? ""}
                          />
                        </div>
                      ))}
                    </div>
                  </fieldset>

                  <div className={styles.photos}>
                    <span className="label">{fill(t.admin.photosCount, { n: images.length })}</span>
                    <div className={styles.photoStrip}>
                      {images.map((src) => (
                        <Image key={src} src={src} alt="" width={56} height={70} className="photo" />
                      ))}
                      <PhotoUpload variantId={vid} label={t.admin.uploadPhoto} />
                    </div>
                  </div>
                </div>
              </details>
            );
          })}
        </div>
      </ProductForm>

      <AddColourForm productId={product.id} t={t} />
    </>
  );
}
