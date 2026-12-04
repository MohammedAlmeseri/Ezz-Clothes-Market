// -----------------------------
// Favourites: the products the user saved with the heart.
// -----------------------------
import type { Metadata } from "next";
import Link from "next/link";
import { ProductGrid } from "@/components/product/ProductGrid";
import { getProductsByIds } from "@/lib/catalog";
import { createClient } from "@/lib/supabase/server";
import { resolveLocale } from "@/lib/i18n/server";

export async function generateMetadata({ params }: PageProps<"/[locale]/favourites">): Promise<Metadata> {
  const { t } = await resolveLocale(params);
  return { title: t.favourites.title, robots: { index: false } };
}

export default async function FavouritesPage({ params }: PageProps<"/[locale]/favourites">) {
  const { locale, t } = await resolveLocale(params);
  const supabase = await createClient();
  const { data } = await supabase
    .from("favourites")
    .select("product_id")
    .order("created_at", { ascending: false });
  const products = await getProductsByIds((data ?? []).map((row) => Number(row.product_id)));

  return (
    <div className="container">
      <header className="page-head">
        <h1>{t.favourites.title}</h1>
      </header>
      {products.length > 0 ? (
        <ProductGrid products={products} locale={locale} t={t} />
      ) : (
        <div className="empty">
          <h2>{t.favourites.emptyTitle}</h2>
          <p className="muted">{t.favourites.emptyText}</p>
          <Link href={`/${locale}/shop`} className="btn btn-primary">
            {t.cart.browse}
          </Link>
        </div>
      )}
    </div>
  );
}
