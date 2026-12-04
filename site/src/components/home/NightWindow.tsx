"use client";
// -----------------------------
// Closing band: the shop window after closing. Pieces sit in the dark;
// a warm light follows the mouse across them and stays where it stops.
// The easing is CSS (registered --mx/--my), so there is no animation loop.
// -----------------------------
import Image from "next/image";
import Link from "next/link";
import type { PointerEvent } from "react";
import styles from "./NightWindow.module.css";

interface Props {
  images: string[];
  title: string;
  text: string;
  primary: { href: string; label: string };
  secondary: { href: string; label: string };
}

export function NightWindow({ images, title, text, primary, secondary }: Props) {
  function move(e: PointerEvent<HTMLElement>) {
    if (e.pointerType !== "mouse") return;
    const r = e.currentTarget.getBoundingClientRect();
    e.currentTarget.style.setProperty("--mx", `${((e.clientX - r.left) / r.width) * 100}%`);
    e.currentTarget.style.setProperty("--my", `${((e.clientY - r.top) / r.height) * 100}%`);
  }

  // The same row twice: dim underneath, lit on top inside the spotlight mask.
  const row = (lit: boolean) => (
    <div className={`${styles.window} ${lit ? styles.lit : ""}`} aria-hidden="true">
      {images.map((src) => (
        <div key={src} className={styles.pane}>
          <Image src={src} alt="" fill sizes="(min-width: 900px) 20vw, 34vw" className={styles.img} />
        </div>
      ))}
    </div>
  );

  return (
    <section className={styles.band} onPointerMove={move} data-dark aria-labelledby="window-title">
      {row(false)}
      {row(true)}
      <div className={`container ${styles.text}`}>
        <h2 id="window-title" className={styles.title}>
          {title}
        </h2>
        <p className={styles.lede}>{text}</p>
        <div className={styles.actions}>
          <a href={primary.href} className="btn btn-primary" target="_blank" rel="noopener noreferrer">
            {primary.label}
          </a>
          <Link href={secondary.href} className="btn btn-secondary">
            {secondary.label}
          </Link>
        </div>
      </div>
    </section>
  );
}
