// -----------------------------
// Checkout: address + payment on the start side, the order on the end side.
// -----------------------------
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { CheckoutForm } from "@/components/cart/CheckoutForm";
import { OrderSummary } from "@/components/cart/OrderSummary";
import { getCartLines } from "@/lib/cart";
import { priceOrder } from "@/lib/pricing";
import { isTestPayments } from "@/lib/payments";
import { createClient, getProfile } from "@/lib/supabase/server";
import { formatPrice, pick } from "@/lib/i18n";
import { resolveLocale } from "@/lib/i18n/server";
import styles from "@/components/cart/Cart.module.css";

export async function generateMetadata({ params }: PageProps<"/[locale]/checkout">): Promise<Metadata> {
  const { t } = await resolveLocale(params);
  return { title: t.checkout.title, robots: { index: false } };
}

const SHIPPING_FEE = Number(process.env.SHIPPING_FEE ?? 0);

export default async function CheckoutPage({ params }: PageProps<"/[locale]/checkout">) {
  const { locale, t } = await resolveLocale(params);
  const lines = await getCartLines();
  if (lines.length === 0) redirect(`/${locale}/cart`);

  const [profile, supabase] = await Promise.all([getProfile(), createClient()]);
  const { data: saved } = await supabase
    .from("addresses")
    .select("full_name, phone, city, district, line1, line2, postal_code")
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  const summary = priceOrder(
    lines.map((l) => ({ price: l.variant.price, quantity: l.quantity, offer: l.product.offer })),
  );

  return (
    <div className="container">
      <header className="page-head">
        <h1>{t.checkout.title}</h1>
      </header>
      <div className={styles.layout}>
        <CheckoutForm
          locale={locale}
          t={t}
          testMode={isTestPayments()}
          totalLabel={formatPrice(summary.total + SHIPPING_FEE, locale)}
          defaults={{
            fullName: saved?.full_name ?? profile?.full_name ?? "",
            phone: saved?.phone ?? profile?.phone ?? "",
            city: saved?.city ?? "",
            district: saved?.district ?? "",
            line1: saved?.line1 ?? "",
            line2: saved?.line2 ?? "",
            postalCode: saved?.postal_code ?? "",
          }}
        />
        <aside className={`${styles.aside} ${styles.panel}`} aria-labelledby="summary-title">
          <h2 id="summary-title">{t.checkout.summary}</h2>
          <ul className="stack" style={{ listStyle: "none", margin: 0, padding: 0 }}>
            {lines.map((line) => (
              <li key={line.id} className="caption">
                {pick(line.product.name, locale)}, {pick(line.variant.color, locale)}, {line.size} ×{" "}
                {line.quantity}
              </li>
            ))}
          </ul>
          <OrderSummary summary={summary} shipping={SHIPPING_FEE} locale={locale} t={t} />
        </aside>
      </div>
    </div>
  );
}
