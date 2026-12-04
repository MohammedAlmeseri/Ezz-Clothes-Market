// -----------------------------
// A responsive grid of product cards.
// -----------------------------
import { ProductCard } from "./ProductCard";
import type { Dictionary, Locale } from "@/lib/i18n";
import type { Product } from "@/lib/types";
import styles from "./ProductGrid.module.css";

export function ProductGrid({
  products,
  locale,
  t,
  eager = 0,
}: {
  products: Product[];
  locale: Locale;
  t: Dictionary;
  eager?: number;
}) {
  return (
    <ul className={styles.grid}>
      {products.map((product, i) => (
        <li key={product.id}>
          <ProductCard product={product} locale={locale} t={t} priority={i < eager} />
        </li>
      ))}
    </ul>
  );
}
