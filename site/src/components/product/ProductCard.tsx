// -----------------------------
// Product card, as drawn on the C2 board: 4:5 photo, name, colour
// count and price on calm paper. Offers show as one quiet line.
// -----------------------------
import Image from "next/image";
import Link from "next/link";
import { lowestPrice } from "@/lib/catalog";
import { fill, formatPrice, pick, plural, type Dictionary, type Locale } from "@/lib/i18n";
import type { Product } from "@/lib/types";
import styles from "./ProductCard.module.css";

interface Props {
  product: Product;
  locale: Locale;
  t: Dictionary;
  /** First cards on a page load eagerly for a faster first view. */
  priority?: boolean;
}

export function ProductCard({ product, locale, t, priority = false }: Props) {
  const first = product.variants[0];
  if (!first) return null;
  const price = lowestPrice(product);
  const samePrice = product.variants.every((v) => v.price === price);
  const oldPrice = samePrice ? first.compareAtPrice : null;
  const name = pick(product.name, locale);

  return (
    <article className={styles.card}>
      <Link href={`/${locale}/product/${product.slug}`} className={styles.link}>
        <div className={styles.photo}>
          {first.images[0] && (
            <Image
              src={first.images[0]}
              alt=""
              fill
              sizes="(min-width: 1100px) 280px, (min-width: 720px) 33vw, 50vw"
              className={`photo ${styles.img}`}
              priority={priority}
            />
          )}
          {product.status === "coming_soon" && (
            <span className={`badge ${styles.flag}`}>{t.product.comingSoon}</span>
          )}
        </div>
        <div className={styles.body}>
          <h3 className={styles.name}>{name}</h3>
          <p className={styles.meta}>
            <span className={styles.swatches} aria-hidden>
              {product.variants.slice(0, 5).map((v) => (
                <span key={v.id} className={styles.swatch} style={{ background: v.colorHex }} />
              ))}
            </span>
            {plural(product.variants.length, locale, t.product.colors)}
          </p>
          <p className={styles.priceRow}>
            <span className="price">
              <bdi>
                {samePrice
                  ? formatPrice(price, locale)
                  : fill(t.product.from, { price: formatPrice(price, locale) })}
              </bdi>
            </span>
            {oldPrice && oldPrice > price && (
              <s className="price-old">
                <bdi>{formatPrice(oldPrice, locale)}</bdi>
              </s>
            )}
          </p>
          {product.offer && <p className={styles.offer}>{t.offers[product.offer]}</p>}
        </div>
      </Link>
    </article>
  );
}
