// -----------------------------
// Subtotal, offer discount, delivery and total (server-priced).
// -----------------------------
import { formatPrice, type Dictionary, type Locale } from "@/lib/i18n";
import type { PriceSummary } from "@/lib/pricing";
import styles from "./Cart.module.css";

interface Props {
  summary: PriceSummary;
  shipping: number | null; // null: not decided yet
  locale: Locale;
  t: Dictionary;
}

export function OrderSummary({ summary, shipping, locale, t }: Props) {
  const total = summary.total + (shipping ?? 0);
  return (
    <dl className={styles.summary}>
      <div>
        <dt>{t.cart.subtotal}</dt>
        <dd className="num">
          <bdi>{formatPrice(summary.subtotal, locale)}</bdi>
        </dd>
      </div>
      {summary.discount > 0 && (
        <div className={styles.discount}>
          <dt>{t.cart.discount}</dt>
          <dd className="num">
            <bdi dir="ltr">−{formatPrice(summary.discount, locale)}</bdi>
          </dd>
        </div>
      )}
      <div>
        <dt>{t.cart.shipping}</dt>
        <dd className="num">
          {shipping === null ? t.cart.shippingLater : <bdi>{formatPrice(shipping, locale)}</bdi>}
        </dd>
      </div>
      <div className={styles.total}>
        <dt>{t.cart.total}</dt>
        <dd className="num">
          <bdi>{formatPrice(total, locale)}</bdi>
        </dd>
      </div>
    </dl>
  );
}
