"use client";
// -----------------------------
// Product view: photo gallery + the interactive hang tag.
//   * Colour swatches (a radio group) recolour the whole tag and swap photos.
//   * ‹ size › arrows step through sizes, skipping sold-out ones.
//   * "Add to order list" calls the server action; the result is announced.
// -----------------------------
import Image from "next/image";
import Link from "next/link";
import { useEffect, useId, useMemo, useState, useTransition, type MouseEvent } from "react";
import { ChevronLeft, ChevronRight, Heart } from "lucide-react";
import { Logo } from "@/components/brand/Logo";
import { ADDED_EVENT } from "@/components/motion/MotionLayer";
import { addToCart, recordView, toggleFavourite } from "@/app/actions/cart";
import { fill, formatPrice, pick, type Dictionary, type Locale } from "@/lib/i18n";
import type { Product, Size, Variant } from "@/lib/types";
import styles from "./ProductView.module.css";

interface Props {
  product: Product;
  locale: Locale;
  t: Dictionary;
  initialVariantId: number;
  signedIn: boolean;
  favourite: boolean;
}

// -----------------------------
// Helpers
// -----------------------------
const inStock = (variant: Variant, size: Size) => {
  const entry = variant.sizes.find((s) => s.size === size);
  return variant.status === "active" && !!entry && (entry.stock === null || entry.stock > 0);
};

/** Dark or light text, whichever reads better on the garment colour. */
function inkFor(hex: string): string {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const lin = (c: number) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  const luminance = 0.2126 * lin(r ?? 0) + 0.7152 * lin(g ?? 0) + 0.0722 * lin(b ?? 0);
  return luminance > 0.36 ? "var(--neutral-900)" : "var(--neutral-100)";
}

export function ProductView({ product, locale, t, initialVariantId, signedIn, favourite }: Props) {
  const [variantId, setVariantId] = useState(initialVariantId);
  const variant = product.variants.find((v) => v.id === variantId) ?? product.variants[0]!;
  const available = useMemo(
    () => variant.sizes.filter((s) => inStock(variant, s.size)).map((s) => s.size),
    [variant],
  );
  const [size, setSize] = useState<Size | null>(available[1] ?? available[0] ?? null);
  const [photo, setPhoto] = useState(0);
  const [flip, setFlip] = useState(0); // bumps to replay the flip animation
  const [message, setMessage] = useState<{ tone: "success" | "error"; text: string } | null>(null);
  const [saved, setSaved] = useState(favourite);
  const [pending, startTransition] = useTransition();
  const ids = { color: useId(), size: useId() };
  const name = pick(product.name, locale);
  const colorName = pick(variant.color, locale);
  const rtl = locale === "ar";

  // Count the view once per product (feeds "For you").
  useEffect(() => {
    if (signedIn) void recordView(product.id);
  }, [product.id, signedIn]);

  // -----------------------------
  // Choosing colour and size
  // -----------------------------
  function chooseVariant(next: Variant) {
    setVariantId(next.id);
    setPhoto(0);
    setMessage(null);
    const sizes = next.sizes.filter((s) => inStock(next, s.size)).map((s) => s.size);
    setSize(size && sizes.includes(size) ? size : (sizes[0] ?? null));
    setFlip((n) => n + 1);
    // Keep the colour in the address so the link can be shared.
    const url = new URL(window.location.href);
    url.searchParams.set("color", next.sku);
    window.history.replaceState(null, "", url);
  }

  function stepSize(direction: 1 | -1) {
    if (available.length === 0) return;
    const index = size ? available.indexOf(size) : -1;
    const next = available[(index + direction + available.length) % available.length]!;
    setSize(next);
    setMessage(null);
    setFlip((n) => n + 1);
  }

  // -----------------------------
  // Actions
  // -----------------------------
  function add(event: MouseEvent<HTMLButtonElement>) {
    if (!size) return;
    const r = event.currentTarget.getBoundingClientRect();
    const from = { x: r.left + r.width / 2, y: r.top + r.height / 2 };
    startTransition(async () => {
      const result = await addToCart({ variantId: variant.id, size });
      if (result.ok) {
        setMessage({ tone: "success", text: t.product.added });
        // MotionLayer flies an ink drop from the button to the order-list icon.
        window.dispatchEvent(new CustomEvent(ADDED_EVENT, { detail: from }));
      } else if (result.error === "signed_out") setMessage({ tone: "error", text: t.product.signInToAdd });
      else if (result.error === "unavailable")
        setMessage({ tone: "error", text: fill(t.product.sizeSoldOut, { size }) });
      else setMessage({ tone: "error", text: t.checkout.errors.generic });
    });
  }

  function toggleSaved() {
    const next = !saved;
    setSaved(next);
    startTransition(async () => {
      const result = await toggleFavourite(product.id, next);
      if (!result.ok) setSaved(!next);
    });
  }

  const canBuy = variant.status === "active" && size !== null;

  // The add button (or sign-in link), shown under the tag on desktop and in the pinned bar on phones.
  const buy = (short: boolean) =>
    variant.status === "coming_soon" ? (
      <p className="badge">{t.product.comingSoon}</p>
    ) : signedIn ? (
      <button type="button" className="btn btn-primary btn-block" onClick={add} disabled={!canBuy || pending}>
        {pending ? t.product.adding : size ? t.product.addToList : t.product.soldOut}
      </button>
    ) : (
      <Link
        href={`/${locale}/sign-in?next=/${locale}/product/${product.slug}`}
        className="btn btn-primary btn-block"
      >
        {short ? t.product.signInShort : t.product.signInToAdd}
      </Link>
    );
  const [Prev, Next] = rtl ? [ChevronRight, ChevronLeft] : [ChevronLeft, ChevronRight];

  return (
    <div className={styles.layout}>
      {/* -----------------------------
          Gallery
          ----------------------------- */}
      <section className={styles.gallery} aria-label={name}>
        <div className={styles.mainPhoto}>
          {variant.images[photo] && (
            <Image
              key={variant.images[photo]}
              src={variant.images[photo]!}
              alt={fill(t.product.photoOf, { product: name, color: colorName, n: photo + 1 })}
              fill
              sizes="(min-width: 960px) 55vw, 100vw"
              className={`photo ${styles.mainImg}`}
              priority
            />
          )}
        </div>
        {variant.images.length > 1 && (
          <div className={styles.thumbs}>
            {variant.images.map((src, i) => (
              <button
                key={src}
                type="button"
                className={styles.thumb}
                aria-label={fill(t.product.photoOf, { product: name, color: colorName, n: i + 1 })}
                aria-pressed={i === photo}
                onClick={() => setPhoto(i)}
              >
                <Image src={src} alt="" fill sizes="80px" className={styles.thumbImg} />
              </button>
            ))}
          </div>
        )}
      </section>

      {/* -----------------------------
          Details + hang tag
          ----------------------------- */}
      <section className={styles.details}>
        <div className={styles.titleRow}>
          <h1 className={styles.title}>{name}</h1>
          {signedIn && (
            <button
              type="button"
              className={`icon-btn ${styles.heart}`}
              aria-pressed={saved}
              aria-label={saved ? t.product.removeFavourite : t.product.addFavourite}
              onClick={toggleSaved}
            >
              <Heart size={22} strokeWidth={1.5} fill={saved ? "currentColor" : "none"} aria-hidden />
            </button>
          )}
        </div>
        {pick(product.description, locale) && <p className="muted">{pick(product.description, locale)}</p>}

        <div
          className={styles.tag}
          style={
            { "--tag-color": variant.colorHex, "--tag-ink": inkFor(variant.colorHex) } as React.CSSProperties
          }
          role="group"
          aria-label={t.product.tagAria}
        >
          <span className={styles.hole} aria-hidden />
          <Logo className={styles.tagLogo} title="" />

          {/* Colour: one radio per variant */}
          <fieldset className={styles.colors}>
            <legend className={styles.tagLabel} id={ids.color}>
              {t.product.colorLabel}: <span>{colorName}</span>
            </legend>
            <div className={styles.swatches}>
              {product.variants.map((v) => (
                <label
                  key={v.id}
                  className={styles.swatch}
                  style={{ background: v.colorHex }}
                  title={pick(v.color, locale)}
                >
                  <input
                    type="radio"
                    name="color"
                    className="visually-hidden"
                    checked={v.id === variant.id}
                    onChange={() => chooseVariant(v)}
                  />
                  <span className="visually-hidden">{pick(v.color, locale)}</span>
                </label>
              ))}
            </div>
          </fieldset>

          {/* Size: ‹ L › */}
          <div className={styles.sizeRow} role="group" aria-labelledby={ids.size}>
            <span className={styles.tagLabel} id={ids.size}>
              {t.product.sizeLabel}
            </span>
            <div className={styles.stepper}>
              <button
                type="button"
                className={styles.step}
                onClick={() => stepSize(-1)}
                disabled={available.length < 2}
                aria-label={t.product.prevSize}
              >
                <Prev size={22} strokeWidth={1.5} aria-hidden />
              </button>
              <output key={`${variant.id}-${size}-${flip}`} className={styles.size} aria-live="polite">
                {size ?? (variant.status === "coming_soon" ? t.product.comingSoon : t.product.soldOut)}
              </output>
              <button
                type="button"
                className={styles.step}
                onClick={() => stepSize(1)}
                disabled={available.length < 2}
                aria-label={t.product.nextSize}
              >
                <Next size={22} strokeWidth={1.5} aria-hidden />
              </button>
            </div>
            <p className={styles.sizeList} aria-hidden>
              {variant.sizes.map((s) => (
                <span
                  key={s.size}
                  data-out={!inStock(variant, s.size) || undefined}
                  data-on={s.size === size || undefined}
                >
                  {s.size}
                </span>
              ))}
            </p>
          </div>

          <p className={styles.tagPrice}>
            <bdi>{formatPrice(variant.price, locale)}</bdi>
            {variant.compareAtPrice && variant.compareAtPrice > variant.price && (
              <s>
                <bdi>{formatPrice(variant.compareAtPrice, locale)}</bdi>
              </s>
            )}
          </p>
          {product.offer && <p className={styles.tagOffer}>{t.offers[product.offer]}</p>}
        </div>

        {/* Buy (on phones this lives in the pinned bar below instead) */}
        <div className={styles.buyInline}>{buy(false)}</div>

        <div role="status" className={styles.status}>
          {message && (
            <p className="form-alert" data-tone={message.tone}>
              {message.text}
              {message.tone === "success" && (
                <>
                  {" "}
                  <Link href={`/${locale}/cart`}>{t.product.viewList}</Link>
                </>
              )}
            </p>
          )}
        </div>

        <p className="caption">{t.product.sizeGuide}</p>
      </section>

      {/* -----------------------------
          Phones: price, choice and the add button pinned to the bottom,
          always one tap away however far down the tag is.
          ----------------------------- */}
      <div className={styles.buyBar} data-buy-bar>
        <p className={styles.buyChoice}>
          <bdi className="price">{formatPrice(variant.price, locale)}</bdi>
          <span className="caption">
            {colorName}
            {size && ` · ${size}`}
          </span>
        </p>
        {buy(true)}
      </div>
    </div>
  );
}
