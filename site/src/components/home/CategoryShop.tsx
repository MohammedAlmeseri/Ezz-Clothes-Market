"use client";
// -----------------------------
// Shop by category (home page): one sideways row per category (four
// visible on desktop, swipe or use the arrows for the rest), a "see all"
// tile at the end of each row, chips to show one category, and colour
// dots on each card that swap its photo, price and link.
// Card styling is shared with ProductCard.
// -----------------------------
import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { ArrowRight, ChevronLeft, ChevronRight } from "lucide-react";
import card from "@/components/product/ProductCard.module.css";
import styles from "./CategoryShop.module.css";

export interface ShopColour {
  sku: string;
  name: string;
  /** Photo alt text and dot label, already translated on the server. */
  alt: string;
  label: string;
  hex: string;
  price: string;
  oldPrice: string | null;
  front: string;
  back: string;
  soon: boolean;
}

export interface ShopItem {
  slug: string;
  href: string;
  name: string;
  offer: string | null;
  colours: ShopColour[];
  /** Accessible name for the group of colour dots. */
  coloursLabel: string;
  /** "8 colours": names the "+N" link when not every dot fits. */
  moreLabel: string;
}

export interface ShopGroup {
  key: string;
  label: string;
  countLabel: string;
  /** The shop filtered to this category, and the label of the tile linking there. */
  href: string;
  allLabel: string;
  items: ShopItem[];
}

interface Props {
  groups: ShopGroup[];
  labels: { chips: string; all: string; soon: string; prev: string; next: string };
}

export function CategoryShop({ groups, labels }: Props) {
  const [only, setOnly] = useState<string | null>(null);
  const total = groups.reduce((n, g) => n + g.items.length, 0);
  const chips = [
    { key: null, label: labels.all, count: total },
    ...groups.map((g) => ({ key: g.key, label: g.label, count: g.items.length })),
  ];

  return (
    <>
      <div className={styles.chips} role="group" aria-label={labels.chips}>
        {chips.map((chip) => (
          <button
            key={chip.key ?? "all"}
            type="button"
            className={styles.chip}
            aria-pressed={only === chip.key}
            onClick={() => setOnly(chip.key)}
          >
            {chip.label} <small className="num">{chip.count}</small>
          </button>
        ))}
      </div>

      {groups.map((group) => (
        <section
          key={group.key}
          className={styles.group}
          hidden={only !== null && only !== group.key}
          aria-labelledby={`cat-${group.key}`}
          // Replays the cards' entrance when a chip shows this block.
          data-shown={only === group.key || undefined}
        >
          <Row group={group} labels={labels} />
        </section>
      ))}
    </>
  );
}

const MAX_DOTS = 6;

// -----------------------------
// One category row: scrolls sideways; arrows page through it on desktop
// -----------------------------
function Row({ group, labels }: { group: ShopGroup; labels: Props["labels"] }) {
  const listRef = useRef<HTMLUListElement>(null);
  const [ends, setEnds] = useState({ start: true, end: true });

  // Icons are drawn for left-to-right and mirrored by CSS in Arabic.
  // Which arrows make sense. scrollLeft is negative in right-to-left pages, hence abs().
  function measure() {
    const list = listRef.current;
    if (!list) return;
    const at = Math.abs(list.scrollLeft);
    setEnds({ start: at < 4, end: at + list.clientWidth >= list.scrollWidth - 4 });
  }
  useEffect(() => {
    measure();
    const list = listRef.current!;
    const resize = new ResizeObserver(measure);
    resize.observe(list);
    return () => resize.disconnect();
  }, []);

  function page(direction: 1 | -1) {
    const list = listRef.current!;
    const rtl = getComputedStyle(list).direction === "rtl";
    list.scrollBy({ left: direction * (rtl ? -1 : 1) * list.clientWidth * 0.9 });
  }

  return (
    <>
      <div className={styles.groupHead}>
        <h3 id={`cat-${group.key}`}>{group.label}</h3>
        <span className="caption">{group.countLabel}</span>
        <span className={styles.arrows} hidden={ends.start && ends.end}>
          <button
            type="button"
            className="icon-btn"
            onClick={() => page(-1)}
            disabled={ends.start}
            aria-label={labels.prev}
          >
            <ChevronLeft size={20} aria-hidden />
          </button>
          <button
            type="button"
            className="icon-btn"
            onClick={() => page(1)}
            disabled={ends.end}
            aria-label={labels.next}
          >
            <ChevronRight size={20} aria-hidden />
          </button>
        </span>
      </div>
      <ul ref={listRef} className={styles.row} onScroll={measure}>
        {group.items.map((item, n) => (
          <li key={item.slug} style={{ animationDelay: `${n * 40}ms` }}>
            <ColourCard item={item} soonLabel={labels.soon} />
          </li>
        ))}
        <li>
          <Link href={group.href} className={styles.seeAll}>
            <span>{group.allLabel}</span>
            <ArrowRight size={22} aria-hidden />
          </Link>
        </li>
      </ul>
    </>
  );
}

// -----------------------------
// One card: the chosen colour drives photo, price and link
// -----------------------------
function ColourCard({ item, soonLabel }: { item: ShopItem; soonLabel: string }) {
  const firstOnSale = item.colours.findIndex((c) => !c.soon);
  const [chosen, setChosen] = useState(Math.max(0, firstOnSale));
  const colour = item.colours[chosen]!;

  return (
    <article className={`${card.card} ${styles.card}`}>
      <div className={`${card.link} ${styles.box}`}>
        <Link href={`${item.href}?color=${encodeURIComponent(colour.sku)}`} className={styles.open}>
          <div className={card.photo}>
            <Image
              src={colour.front}
              alt={colour.alt}
              fill
              sizes="(min-width: 1100px) 280px, (min-width: 720px) 33vw, 50vw"
              className={`photo ${card.img}`}
            />
            {colour.back !== colour.front && (
              <Image
                src={colour.back}
                alt=""
                fill
                sizes="(min-width: 1100px) 280px, (min-width: 720px) 33vw, 50vw"
                className={`photo ${card.img} ${styles.back}`}
              />
            )}
            {colour.soon && <span className={`badge ${card.flag}`}>{soonLabel}</span>}
          </div>
          <div className={`${card.body} ${styles.body}`}>
            <h4 className={card.name}>{item.name}</h4>
            <p className={card.priceRow}>
              <span className="price">
                <bdi>{colour.price}</bdi>
              </span>
              {colour.oldPrice && (
                <s className="price-old">
                  <bdi>{colour.oldPrice}</bdi>
                </s>
              )}
              <span className="caption">{colour.name}</span>
            </p>
            {item.offer && <p className={card.offer}>{item.offer}</p>}
          </div>
        </Link>
        <div className={styles.dots} role="group" aria-label={item.coloursLabel}>
          {/* At most six dots keep card heights even; the rest are on the product page. */}
          {item.colours.slice(0, MAX_DOTS).map((c, i) => (
            <button
              key={c.sku}
              type="button"
              className={styles.dot}
              style={{ background: c.hex }}
              aria-label={c.label}
              aria-pressed={i === chosen}
              onClick={() => setChosen(i)}
            />
          ))}
          {item.colours.length > MAX_DOTS && (
            <Link href={item.href} className={styles.more} aria-label={item.moreLabel}>
              +{item.colours.length - MAX_DOTS}
            </Link>
          )}
        </div>
      </div>
    </article>
  );
}
