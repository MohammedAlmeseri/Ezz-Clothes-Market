"use client";
// -----------------------------
// Offer ticker: the shop's real offers sliding past in Amiri.
// It is the only thing on the page that moves by itself, so it has its
// own pause button (WCAG 2.2.2) and stands still for reduced motion.
// Screen readers get the items once, as a plain list.
// -----------------------------
import { useState } from "react";
import { Pause, Play } from "lucide-react";
import styles from "./OfferTicker.module.css";

interface Props {
  items: string[];
  labels: { pause: string; play: string };
}

export function OfferTicker({ items, labels }: Props) {
  const [paused, setPaused] = useState(false);
  // Two identical halves, each repeating the items, so the loop has no seam.
  const half = [...items, ...items];

  return (
    <div className={styles.ticker} data-paused={paused || undefined}>
      <ul className="visually-hidden">
        {items.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
      <div className={styles.track} aria-hidden="true">
        {[0, 1].map((copy) => (
          <span key={copy} className={styles.half}>
            {half.map((item, i) => (
              <span key={i} className={styles.item}>
                {item}
              </span>
            ))}
          </span>
        ))}
      </div>
      <button
        type="button"
        className={`icon-btn ${styles.toggle}`}
        onClick={() => setPaused(!paused)}
        aria-label={paused ? labels.play : labels.pause}
      >
        {paused ? <Play size={16} aria-hidden /> : <Pause size={16} aria-hidden />}
      </button>
    </div>
  );
}
