// -----------------------------
// Product page: gallery + hang tag, then similar pieces.
// -----------------------------
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ProductView } from "@/components/product/ProductView";
import { ProductGrid } from "@/components/product/ProductGrid";
import { getProduct } from "@/lib/catalog";
import { similarTo } from "@/lib/recommendations";
import { createClient, getUser } from "@/lib/supabase/server";
import { pick, LOCALES } from "@/lib/i18n";
import { resolveLocale } from "@/lib/i18n/server";
import { SITE_URL } from "@/lib/env";

export async function generateMetadata({ params }: PageProps<"/[locale]/product/[slug]">): Promise<Metadata> {
  const { locale } = await resolveLocale(params);
  const { slug } = await params;
  const product = await getProduct(slug);
  if (!product) return {};
  const name = pick(product.name, locale);
  return {
    title: name,
    description: pick(product.description, locale),
    alternates: { languages: Object.fromEntries(LOCALES.map((l) => [l, `/${l}/product/${slug}`])) },
    openGraph: { images: product.variants[0]?.images[0] ? [{ url: product.variants[0].images[0] }] : [] },
  };
}

export default async function ProductPage({ params, searchParams }: PageProps<"/[locale]/product/[slug]">) {
  const { locale, t } = await resolveLocale(params);
  const { slug } = await params;
  const { color } = await searchParams;
  const product = await getProduct(slug);
  if (!product || product.variants.length === 0) notFound();

  const supabase = await createClient();
  const user = await getUser();
  const [favourite, similar] = await Promise.all([
    user
      ? supabase
          .from("favourites")
          .select("product_id")
          .eq("user_id", user.id)
          .eq("product_id", product.id)
          .maybeSingle()
          .then((r) => Boolean(r.data))
      : Promise.resolve(false),
    similarTo(product.id, 4),
  ]);
  const initial =
    product.variants.find((v) => v.sku === color) ??
    product.variants.find((v) => v.status === "active") ??
    product.variants[0]!;

  // Product data Google can read (schema.org).
  const structured = {
    "@context": "https://schema.org",
    "@type": "ProductGroup",
    name: pick(product.name, locale),
    description: pick(product.description, locale),
    productGroupID: product.slug,
    hasVariant: product.variants.map((v) => ({
      "@type": "Product",
      name: `${pick(product.name, locale)} ${pick(v.color, locale)}`,
      sku: v.sku,
      color: v.color.en,
      image: v.images.map((src) => `${SITE_URL}${src}`),
      offers: {
        "@type": "Offer",
        price: v.price,
        priceCurrency: "TRY",
        availability: v.status === "active" ? "https://schema.org/InStock" : "https://schema.org/PreOrder",
      },
    })),
  };

  return (
    <div className="container">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(structured).replace(/</g, "\\u003c") }}
      />
      <ProductView
        product={product}
        locale={locale}
        t={t}
        initialVariantId={initial.id}
        signedIn={Boolean(user)}
        favourite={favourite}
      />
      {similar.length > 0 && (
        <section className="section" aria-labelledby="similar-title">
          <h2 id="similar-title" className="page-head">
            {t.product.similarTitle}
          </h2>
          <ProductGrid products={similar} locale={locale} t={t} />
        </section>
      )}
    </div>
  );
}
