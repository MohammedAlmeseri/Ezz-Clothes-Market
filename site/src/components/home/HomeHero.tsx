"use client";
// -----------------------------
// Home hero (draft 8, "deck").
//   * Four real pieces fanned like a deck. The front one opens its page;
//     a piece behind it comes to the front. The deck leans toward the mouse.
//   * Faint cross-stitches behind the hero that only react near the mouse.
//   * The عز mark writes itself once behind the headline, then stays.
// Nothing is redrawn while nothing changes; reduced motion keeps it still.
// -----------------------------
import Image from "next/image";
import Link from "next/link";
import { Fragment, useEffect, useRef, useState, type CSSProperties } from "react";
import { LOGO } from "@/components/brand/logo-paths";
import styles from "./HomeHero.module.css";

export interface DeckPiece {
  href: string;
  name: string;
  price: string;
  image: string;
  /** Accessible names for the card when in front ("open") and behind ("bring forward"). */
  openLabel: string;
  showLabel: string;
}

interface Props {
  title: string;
  text: string;
  primary: { href: string; label: string };
  secondary: { href: string; label: string };
  deckLabel: string;
  pieces: DeckPiece[];
}

// -----------------------------
// Stitch field settings
// -----------------------------
const GAP = 40; // px between stitches
const REACH = 110; // px radius of the mouse's pull

/** "#rrggbb" -> [r, g, b]; falls back to brass. */
function rgb(hex: string): [number, number, number] {
  const m = /^#?([\da-f]{2})([\da-f]{2})([\da-f]{2})$/i.exec(hex.trim());
  return m ? [parseInt(m[1]!, 16), parseInt(m[2]!, 16), parseInt(m[3]!, 16)] : [179, 156, 107];
}

export function HomeHero({ title, text, primary, secondary, deckLabel, pieces }: Props) {
  const heroRef = useRef<HTMLElement>(null);
  const baseRef = useRef<HTMLCanvasElement>(null);
  const glowRef = useRef<HTMLCanvasElement>(null);
  const markRef = useRef<SVGPathElement>(null);
  const deckRef = useRef<HTMLDivElement>(null);
  const tiltRef = useRef<HTMLDivElement>(null);
  const [order, setOrder] = useState(() => pieces.map((_, i) => i));

  useEffect(() => {
    const hero = heroRef.current!;
    const base = baseRef.current!;
    const glow = glowRef.current!;
    const baseCtx = base.getContext("2d");
    const glowCtx = glow.getContext("2d");
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    const mouse = { x: 0, y: 0, in: false }; // in hero coordinates
    const aim = { x: 0, y: 0 }; // where the deck should lean, -1..1
    const spot = { x: 0, y: 0, k: 0 }; // k: how strongly the mouse pulls, eased 0..1
    const lean = { x: 0, y: 0 };
    const reach = REACH * 2.2; // beyond this the pull is invisible
    let colours = { thread: rgb(""), pulled: rgb("") };
    let size = { w: 0, h: 0 };
    let dpr = 1;
    let dirty: { x: number; y: number; w: number; h: number } | null = null;
    let frame = 0;

    // The mark's stroke length, for the one-time "writing" animation.
    markRef.current?.style.setProperty("--len", String(Math.ceil(markRef.current.getTotalLength())));

    // -----------------------------
    // Drawing: the full grid once (base), and only the stitches near the
    // mouse on every frame (glow). Colours are read from the theme tokens
    // once, and again only when the theme changes.
    // -----------------------------
    function readColours() {
      const css = getComputedStyle(hero);
      colours = {
        thread: rgb(css.getPropertyValue("--rule")),
        pulled: rgb(css.getPropertyValue("--accent")),
      };
    }

    function cross(ctx: CanvasRenderingContext2D, x: number, y: number, arm: number) {
      ctx.moveTo(x - arm, y - arm);
      ctx.lineTo(x + arm, y + arm);
      ctx.moveTo(x + arm, y - arm);
      ctx.lineTo(x - arm, y + arm);
    }

    function drawBase() {
      if (!baseCtx) return;
      const [r, g, b] = colours.thread;
      baseCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
      baseCtx.clearRect(0, 0, size.w, size.h);
      baseCtx.lineWidth = 1.3;
      baseCtx.lineCap = "round";
      baseCtx.strokeStyle = `rgba(${r},${g},${b},0.18)`;
      baseCtx.beginPath(); // one path, one stroke for the whole grid
      for (let y = GAP / 2; y < size.h; y += GAP)
        for (let x = GAP / 2; x < size.w; x += GAP) cross(baseCtx, x, y, 2.4);
      baseCtx.stroke();
    }

    function drawGlow() {
      if (!glowCtx) return;
      glowCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (dirty) glowCtx.clearRect(dirty.x, dirty.y, dirty.w, dirty.h);
      dirty = null;
      if (spot.k < 0.01) return;
      const { thread, pulled } = colours;
      glowCtx.lineWidth = 1.3;
      glowCtx.lineCap = "round";
      const first = (v: number) => Math.max(0, Math.floor((v - reach - GAP / 2) / GAP));
      for (
        let j = first(spot.y), y = GAP / 2 + j * GAP;
        y < Math.min(size.h, spot.y + reach);
        j++, y += GAP
      ) {
        for (
          let i = first(spot.x), x = GAP / 2 + i * GAP;
          x < Math.min(size.w, spot.x + reach);
          i++, x += GAP
        ) {
          const d = Math.hypot(spot.x - x, spot.y - y);
          const pull = spot.k * Math.exp(-(d * d) / (2 * REACH * REACH));
          if (pull < 0.02) continue;
          const c = thread.map((v, n) => Math.round(v + (pulled[n]! - v) * pull));
          glowCtx.strokeStyle = `rgba(${c[0]},${c[1]},${c[2]},${0.5 * pull + 0.18})`;
          glowCtx.beginPath();
          cross(glowCtx, x, y, 2.4 + 3 * pull);
          glowCtx.stroke();
        }
      }
      // The loop can start one grid step before spot - reach, so clear that far too.
      const pad = reach + GAP + 8;
      dirty = { x: spot.x - pad, y: spot.y - pad, w: 2 * pad, h: 2 * pad };
    }

    // -----------------------------
    // One loop for the glow and the deck lean. It reads nothing from the
    // page (positions are measured in the pointer handler) and sleeps
    // once both have settled.
    // -----------------------------
    function step() {
      const target = mouse.in ? 1 : 0;
      spot.x += (mouse.x - spot.x) * 0.2;
      spot.y += (mouse.y - spot.y) * 0.2;
      spot.k += (target - spot.k) * 0.12;
      drawGlow();

      lean.x += (aim.x - lean.x) * 0.08;
      lean.y += (aim.y - lean.y) * 0.08;
      tiltRef.current!.style.transform = `rotateX(${(-lean.y * 4).toFixed(2)}deg) rotateY(${(lean.x * 6).toFixed(2)}deg)`;

      const moving =
        Math.abs(spot.k - target) > 0.01 ||
        (mouse.in && Math.hypot(mouse.x - spot.x, mouse.y - spot.y) > 0.5) ||
        Math.abs(aim.x - lean.x) > 0.002 ||
        Math.abs(aim.y - lean.y) > 0.002;
      frame = moving ? requestAnimationFrame(step) : 0;
    }
    const wake = () => {
      if (!frame) frame = requestAnimationFrame(step);
    };

    // Mouse only: a finger's last touch must not leave anything "pulled".
    function onMove(e: PointerEvent) {
      if (e.pointerType !== "mouse" || reduced.matches) return;
      const h = hero.getBoundingClientRect();
      mouse.in = e.clientY > h.top && e.clientY < h.bottom;
      mouse.x = e.clientX - h.left;
      mouse.y = e.clientY - h.top;
      const d = deckRef.current!.getBoundingClientRect();
      aim.x = mouse.in ? Math.max(-1, Math.min(1, (e.clientX - (d.left + d.width / 2)) / d.width)) : 0;
      aim.y = mouse.in ? Math.max(-1, Math.min(1, (e.clientY - (d.top + d.height / 2)) / d.height)) : 0;
      wake();
    }
    function onLeave() {
      mouse.in = false;
      aim.x = aim.y = 0;
      wake();
    }

    const resize = new ResizeObserver(([entry]) => {
      dpr = Math.min(devicePixelRatio || 1, 2);
      size = { w: entry!.contentRect.width, h: entry!.contentRect.height };
      for (const canvas of [base, glow]) {
        canvas.width = size.w * dpr;
        canvas.height = size.h * dpr;
      }
      dirty = null;
      drawBase();
    });
    // Redraw in the new colours when the theme changes.
    const theme = new MutationObserver(() => {
      readColours();
      drawBase();
    });
    readColours();
    resize.observe(hero);
    theme.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });

    document.addEventListener("pointermove", onMove);
    document.documentElement.addEventListener("mouseleave", onLeave);
    return () => {
      cancelAnimationFrame(frame);
      resize.disconnect();
      theme.disconnect();
      document.removeEventListener("pointermove", onMove);
      document.documentElement.removeEventListener("mouseleave", onLeave);
    };
  }, []);

  return (
    <section ref={heroRef} className={styles.hero} aria-labelledby="hero-title">
      <canvas ref={baseRef} className={styles.field} aria-hidden="true" />
      <canvas ref={glowRef} className={styles.field} aria-hidden="true" />
      <svg className={styles.mark} viewBox={LOGO.mark.viewBox} aria-hidden="true">
        <path ref={markRef} transform={LOGO.mark.arabic} d={LOGO.arabic} />
      </svg>

      <div className={`container ${styles.grid}`}>
        <div className={styles.text}>
          <h1 id="hero-title" className={styles.title}>
            {/* The space goes between the spans: inside an inline-block it would collapse. */}
            {title.split(" ").map((word, i) => (
              <Fragment key={i}>
                {i > 0 && " "}
                <span style={{ "--i": i } as CSSProperties}>{word}</span>
              </Fragment>
            ))}
          </h1>
          <p className={styles.lede}>{text}</p>
          <div className={styles.actions}>
            <Link href={primary.href} className="btn btn-primary btn-ink">
              {primary.label}
            </Link>
            <Link href={secondary.href} className="btn btn-secondary btn-ink">
              {secondary.label}
            </Link>
          </div>
        </div>

        <div ref={deckRef} className={styles.deck} role="group" aria-label={deckLabel}>
          <div ref={tiltRef} className={styles.tilt}>
            {pieces.map((piece, k) => {
              const place = order.indexOf(k);
              return (
                <Link
                  key={piece.href}
                  href={piece.href}
                  className={styles.card}
                  style={{ "--i": place } as CSSProperties}
                  data-front={place === 0 || undefined}
                  aria-label={place === 0 ? piece.openLabel : piece.showLabel}
                  onClick={(e) => {
                    if (place === 0) return; // the front piece opens normally
                    e.preventDefault();
                    setOrder([k, ...order.filter((o) => o !== k)]);
                  }}
                >
                  <Image
                    src={piece.image}
                    alt=""
                    fill
                    priority={k === 0}
                    sizes="(min-width: 960px) 360px, 70vw"
                    className={styles.cardImg}
                  />
                  <span className={styles.cardTag} aria-hidden="true">
                    <b>{piece.name}</b>
                    <bdi>{piece.price}</bdi>
                  </span>
                </Link>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
