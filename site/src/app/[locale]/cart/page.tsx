// -----------------------------
// Order list: lines, quantities, offers applied, then checkout.
// -----------------------------
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { QuantityControls } from "@/components/cart/QuantityControls";
import { OrderSummary } from "@/components/cart/OrderSummary";
import { getCartLines, lineAvailable } from "@/lib/cart";
import { priceOrder } from "@/lib/pricing";
import { fill, formatPrice, pick } from "@/lib/i18n";
import { resolveLocale } from "@/lib/i18n/server";
import styles from "@/components/cart/Cart.module.css";

export async function generateMetadata({ params }: PageProps<"/[locale]/cart">): Promise<Metadata> {
  const { t } = await resolveLocale(params);
  return { title: t.cart.title, robots: { index: false } };
}

export default async function CartPage({ params }: PageProps<"/[locale]/cart">) {
  const { locale, t } = await resolveLocale(params);
  const lines = await getCartLines();

  if (lines.length === 0) {
    return (
      <div className="container empty">
        <h1>{t.cart.emptyTitle}</h1>
        <p className="muted">{t.cart.emptyText}</p>
        <Link href={`/${locale}/shop`} className="btn btn-primary">
          {t.cart.browse}
        </Link>
      </div>
    );
  }

  const summary = priceOrder(
    lines.map((l) => ({ price: l.variant.price, quantity: l.quantity, offer: l.product.offer })),
  );
  const blocked = lines.some((line) => !lineAvailable(line));

  return (
    <div className="container">
      <header className="page-head">
        <h1>{t.cart.title}</h1>
      </header>
      <div className={styles.layout}>
        <ul className={styles.lines}>
          {lines.map((line) => {
            const name = pick(line.product.name, locale);
            const available = lineAvailable(line);
            return (
              <li key={line.id} className={styles.line} data-unavailable={!available || undefined}>
                <div className={styles.thumb}>
                  {line.variant.images[0] && <Image src={line.variant.images[0]} alt="" fill sizes="88px" />}
                </div>
                <div className={styles.lineBody}>
                  <Link
                    href={`/${locale}/product/${line.product.slug}?color=${line.variant.sku}`}
                    className={styles.lineName}
                  >
                    {name}
                  </Link>
                  <p className="caption">
                    {pick(line.variant.color, locale)}, {t.product.sizeLabel} {line.size}
                  </p>
                  {line.product.offer && <p className="caption">{t.offers[line.product.offer]}</p>}
                  {!available && <p className="field-error">{t.cart.unavailable}</p>}
                  <div className={styles.lineFoot}>
                    <span className="price">
                      <bdi>{formatPrice(line.variant.price * line.quantity, locale)}</bdi>
                    </span>
                    <QuantityControls
                      lineId={line.id}
                      quantity={line.quantity}
                      labels={{
                        decrease: t.cart.decrease,
                        increase: t.cart.increase,
                        quantity: t.cart.quantity,
                        remove: fill(t.cart.remove, { name }),
                      }}
                    />
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
        <aside className={`${styles.aside} ${styles.panel}`}>
          <OrderSummary summary={summary} shipping={null} locale={locale} t={t} />
          {blocked ? (
            <span className="btn btn-primary btn-block" aria-disabled="true">
              {t.cart.checkout}
            </span>
          ) : (
            <Link href={`/${locale}/checkout`} className="btn btn-primary btn-block">
              {t.cart.checkout}
            </Link>
          )}
          <p className="caption">{t.checkout.cardOnly}</p>
        </aside>
      </div>
    </div>
  );
}
