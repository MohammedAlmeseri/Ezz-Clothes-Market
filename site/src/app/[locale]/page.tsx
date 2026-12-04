// -----------------------------
// Home (design draft 8, "deck"): hero with the deck of pieces, the offer
// ticker, a personal row, the whole collection by category, how to order,
// and the night window as the closing band.
// -----------------------------
import Link from "next/link";
import { HomeHero, type DeckPiece } from "@/components/home/HomeHero";
import { OfferTicker } from "@/components/home/OfferTicker";
import { CategoryShop, type ShopGroup } from "@/components/home/CategoryShop";
import { NightWindow } from "@/components/home/NightWindow";
import { ProductGrid } from "@/components/product/ProductGrid";
import { getAllProducts, lowestPrice } from "@/lib/catalog";
import { bestSellers, forYou } from "@/lib/recommendations";
import { getUser } from "@/lib/supabase/server";
import { WHATSAPP_NUMBER } from "@/lib/env";
import { resolveLocale } from "@/lib/i18n/server";
import { fill, formatPrice, pick, plural, type Dictionary, type Locale } from "@/lib/i18n";
import { CATEGORIES, type Category, type Product } from "@/lib/types";
import styles from "./home.module.css";

// The deck shows one piece from each of these, front to back.
const DECK_CATEGORIES: Category[] = ["hoodie", "tshirt", "sweatshirt", "pants"];

// -----------------------------
// Shaping catalogue data for the client components
// -----------------------------
const coverOf = (p: Product) => p.variants.find((v) => v.status === "active" && v.images[0])?.images[0];

function priceLabel(p: Product, locale: Locale, t: Dictionary): string {
  const price = lowestPrice(p);
  const same = p.variants.every((v) => v.price === price);
  return same ? formatPrice(price, locale) : fill(t.product.from, { price: formatPrice(price, locale) });
}

function deckPieces(products: Product[], locale: Locale, t: Dictionary): DeckPiece[] {
  return DECK_CATEGORIES.flatMap((category) => {
    const p = products.find((x) => x.category === category && x.status === "active" && coverOf(x));
    if (!p) return [];
    const name = pick(p.name, locale);
    return [
      {
        href: `/${locale}/product/${p.slug}`,
        name,
        price: priceLabel(p, locale, t),
        image: coverOf(p)!,
        openLabel: fill(t.home.deckOpen, { name }),
        showLabel: fill(t.home.deckShow, { name }),
      },
    ];
  });
}

function shopGroups(products: Product[], locale: Locale, t: Dictionary): ShopGroup[] {
  return CATEGORIES.map((category) => {
    const items = products
      .filter((p) => p.category === category)
      .map((p) => {
        const name = pick(p.name, locale);
        return {
          slug: p.slug,
          href: `/${locale}/product/${p.slug}`,
          name,
          offer: p.offer ? t.offers[p.offer] : null,
          coloursLabel: fill(t.home.colorsOf, { name }),
          moreLabel: plural(p.variants.length, locale, t.product.colors),
          colours: p.variants
            .filter((v) => v.images[0])
            .map((v) => {
              const colour = pick(v.color, locale);
              const soon = v.status === "coming_soon" || p.status === "coming_soon";
              return {
                sku: v.sku,
                name: colour,
                alt: fill(t.product.photoOf, { product: name, color: colour, n: 1 }),
                label: soon ? `${colour} (${t.product.comingSoon})` : colour,
                hex: v.colorHex,
                price: formatPrice(v.price, locale),
                oldPrice:
                  v.compareAtPrice && v.compareAtPrice > v.price
                    ? formatPrice(v.compareAtPrice, locale)
                    : null,
                front: v.images[0]!,
                back: v.images[1] ?? v.images[0]!,
                soon,
              };
            }),
        };
      })
      .filter((item) => item.colours.length > 0);
    return {
      key: category,
      label: t.categories[category],
      countLabel: plural(items.length, locale, t.shop.results),
      href: `/${locale}/shop?category=${category}`,
      allLabel: fill(t.home.seeAllIn, { category: t.categories[category] }),
      items,
    };
  }).filter((group) => group.items.length > 0);
}

/** One photo per category for the night window, up to five. */
function windowImages(products: Product[]): string[] {
  return CATEGORIES.map((c) => products.find((p) => p.category === c && coverOf(p)))
    .filter((p): p is Product => !!p)
    .map((p) => coverOf(p)!)
    .slice(0, 5);
}

// -----------------------------
// Page
// -----------------------------
export default async function HomePage({ params }: PageProps<"/[locale]">) {
  const { locale, t } = await resolveLocale(params);
  const user = await getUser();
  const [products, personal, popular] = await Promise.all([
    getAllProducts(),
    user ? forYou(4) : Promise.resolve([]),
    bestSellers(4),
  ]);
  const picked =
    personal.length > 0
      ? { title: t.home.forYouTitle, note: t.home.forYouNote, items: personal }
      : popular.length > 0
        ? { title: t.home.bestTitle, note: null, items: popular }
        : null;
  // A row of one or two looks broken: top it up to four with other pieces.
  const row = picked && {
    ...picked,
    items: [...picked.items, ...products.filter((p) => !picked.items.some((x) => x.id === p.id))].slice(0, 4),
  };
  const whatsapp = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(t.contact.whatsappMessage)}`;

  return (
    <>
      <HomeHero
        title={t.home.heroTitle}
        text={t.home.heroText}
        primary={{ href: `/${locale}/shop`, label: t.home.heroCta }}
        secondary={{ href: `/${locale}/how-to-order`, label: t.home.heroSecondary }}
        deckLabel={t.home.deckLabel}
        pieces={deckPieces(products, locale, t)}
      />

      <OfferTicker
        items={[t.offers.three_for_1000, t.offers.four_for_1000, t.home.tickerDelivery, t.home.tickerCard]}
        labels={{ pause: t.home.pauseStrip, play: t.home.playStrip }}
      />

      {/* -----------------------------
          Personal row: "For you" when signed in, best sellers otherwise
          ----------------------------- */}
      {row && (
        <section className="container section" aria-labelledby="row-title">
          <div className="page-head">
            <h2 id="row-title">{row.title}</h2>
            {row.note && <p className="caption">{row.note}</p>}
          </div>
          <ProductGrid products={row.items} locale={locale} t={t} />
        </section>
      )}

      {/* -----------------------------
          The whole collection, by category
          ----------------------------- */}
      <section className="container section" id="collection" aria-labelledby="collection-title">
        <div className={styles.head}>
          <div>
            <h2 id="collection-title">{t.home.categoriesTitle}</h2>
            <p className="caption">{t.home.categoriesNote}</p>
          </div>
          <Link href={`/${locale}/shop`} className="btn btn-secondary">
            {t.home.viewAll}
          </Link>
        </div>
        <CategoryShop
          groups={shopGroups(products, locale, t)}
          labels={{
            chips: t.home.categoriesTitle,
            all: t.categories.all,
            soon: t.product.comingSoon,
            prev: t.home.rowPrev,
            next: t.home.rowNext,
          }}
        />
      </section>

      {/* -----------------------------
          How to order, stitched steps
          ----------------------------- */}
      <section className="container section" aria-labelledby="steps-title">
        <div className={styles.head}>
          <h2 id="steps-title">{t.howToOrder.title}</h2>
        </div>
        <ol className={styles.steps}>
          {t.howToOrder.steps.map((step, i) => (
            <li key={step.title} className={styles.step}>
              <span className={styles.stepNum} aria-hidden="true">
                {i + 1}
              </span>
              <h3>{step.title}</h3>
              <p className="muted">{step.text}</p>
            </li>
          ))}
        </ol>
      </section>

      <NightWindow
        images={windowImages(products)}
        title={t.home.windowTitle}
        text={t.home.windowText}
        primary={{ href: whatsapp, label: t.contact.whatsapp }}
        secondary={{ href: `/${locale}/shop`, label: t.errors.backToShop }}
      />
    </>
  );
}
