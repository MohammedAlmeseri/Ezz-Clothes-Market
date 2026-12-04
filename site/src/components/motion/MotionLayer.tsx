"use client";
// -----------------------------
// Site-wide motion, mounted once in the layout.
//   * Cursor: an exact diamond and a brass ring that follows it (mouse
//     and trackpad only; touch keeps the system behaviour).
//   * Ripple on every .btn press, from the contact point (CSS in globals).
//   * .btn-ink: the ink fill starts where the pointer enters.
//   * "Added" flight: an ink drop from the add button to the order-list
//     icon (any element with data-cart-target), which splashes on landing.
// Nothing here runs for people who ask for reduced motion.
// -----------------------------
import { useEffect, useRef } from "react";
import styles from "./MotionLayer.module.css";

/** Fire with detail {x, y} (viewport px) after something is added to the order list. */
export const ADDED_EVENT = "izz:added";

export function MotionLayer() {
  const layerRef = useRef<HTMLDivElement>(null);
  const dotRef = useRef<HTMLSpanElement>(null);
  const ringRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const layer = layerRef.current!;
    const dot = dotRef.current!;
    const ring = ringRef.current!;
    const html = document.documentElement;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    const fine = matchMedia("(hover: hover) and (pointer: fine)");
    const mouse = { x: 0, y: 0 };
    const ringAt = { x: 0, y: 0 };
    let frame = 0;
    let shown = false;

    // -----------------------------
    // Cursor
    // -----------------------------
    function show(on: boolean) {
      shown = on;
      html.classList.toggle("has-cursor", on);
      layer.dataset.cursor = on ? "on" : "off";
    }

    function follow() {
      ringAt.x += (mouse.x - ringAt.x) * 0.22;
      ringAt.y += (mouse.y - ringAt.y) * 0.22;
      ring.style.transform = `translate3d(${ringAt.x}px, ${ringAt.y}px, 0)`;
      // The loop sleeps once the ring has caught up.
      frame = Math.hypot(mouse.x - ringAt.x, mouse.y - ringAt.y) > 0.3 ? requestAnimationFrame(follow) : 0;
    }

    function onMove(e: PointerEvent) {
      if (e.pointerType !== "mouse" || reduced.matches || !fine.matches) {
        if (shown) show(false);
        return;
      }
      mouse.x = e.clientX;
      mouse.y = e.clientY;
      if (!shown) {
        Object.assign(ringAt, mouse); // start under the mouse, not at the corner
        show(true);
      }
      dot.style.transform = `translate3d(${mouse.x}px, ${mouse.y}px, 0)`;
      if (!frame) frame = requestAnimationFrame(follow);
    }

    function onOver(e: PointerEvent) {
      const target = e.target as Element;
      layer.dataset.over = target.closest("input, textarea, select, [contenteditable]")
        ? "text"
        : target.closest("a, button, label, summary, [role='button']")
          ? "link"
          : "";
      layer.dataset.dark = target.closest("[data-dark]") ? "1" : "";

      // Ink fill grows from the point the pointer came in.
      const ink = target.closest<HTMLElement>(".btn-ink");
      if (ink && !ink.contains(e.relatedTarget as Node | null)) {
        const r = ink.getBoundingClientRect();
        const x = e.clientX - r.left;
        const y = e.clientY - r.top;
        ink.style.setProperty("--x", `${x}px`);
        ink.style.setProperty("--y", `${y}px`);
        ink.style.setProperty(
          "--d",
          `${Math.ceil(Math.hypot(Math.max(x, r.width - x), Math.max(y, r.height - y)) * 2)}px`,
        );
      }
    }

    // -----------------------------
    // Press: ring tightens, buttons ripple from the contact point
    // -----------------------------
    function onDown(e: PointerEvent) {
      layer.dataset.down = "1";
      const btn = (e.target as Element).closest<HTMLElement>(".btn");
      if (!btn || reduced.matches) return;
      const r = btn.getBoundingClientRect();
      btn.style.setProperty("--rx", `${e.clientX - r.left}px`);
      btn.style.setProperty("--ry", `${e.clientY - r.top}px`);
      btn.style.setProperty("--rs", String(Math.ceil((Math.hypot(r.width, r.height) * 2) / 16)));
      // Two identical animations, alternated, so every press replays it.
      btn.dataset.ripple = btn.dataset.ripple === "a" ? "b" : "a";
    }
    const onUp = () => delete layer.dataset.down;
    const onLeave = () => show(false);
    const onPreference = () => {
      if (!fine.matches || reduced.matches) show(false);
    };

    // -----------------------------
    // Added: ink drop along an arc to the order-list icon
    // -----------------------------
    function onAdded(e: Event) {
      const target = document.querySelector<HTMLElement>("[data-cart-target]");
      const from = (e as CustomEvent<{ x: number; y: number }>).detail;
      if (!target || !from || reduced.matches) return;
      const b = target.getBoundingClientRect();
      const to = { x: b.left + b.width / 2, y: b.top + b.height / 2 };
      const lift = Math.min(160, Math.abs(from.y - to.y) * 0.35 + 60);
      const frames = Array.from({ length: 13 }, (_, i) => {
        const t = i / 12;
        const x = from.x + (to.x - from.x) * t;
        const y = from.y + (to.y - from.y) * t - lift * 4 * t * (1 - t);
        return { transform: `translate3d(${x}px, ${y}px, 0)` };
      });
      const drop = document.createElement("span");
      drop.className = styles.drop!;
      layer.append(drop);
      const flight = drop.animate(frames, { duration: 700, easing: "cubic-bezier(0.45, 0, 0.25, 1)" });
      flight.onfinish = () => {
        drop.remove();
        target.classList.remove(styles.splash!);
        void target.offsetWidth; // restart the splash if it is still applied
        target.classList.add(styles.splash!);
      };
      flight.oncancel = () => drop.remove();
    }

    document.addEventListener("pointermove", onMove);
    document.addEventListener("pointerover", onOver);
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("pointerup", onUp);
    html.addEventListener("mouseleave", onLeave);
    reduced.addEventListener("change", onPreference);
    fine.addEventListener("change", onPreference);
    window.addEventListener(ADDED_EVENT, onAdded);
    return () => {
      cancelAnimationFrame(frame);
      show(false);
      document.removeEventListener("pointermove", onMove);
      document.removeEventListener("pointerover", onOver);
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("pointerup", onUp);
      html.removeEventListener("mouseleave", onLeave);
      reduced.removeEventListener("change", onPreference);
      fine.removeEventListener("change", onPreference);
      window.removeEventListener(ADDED_EVENT, onAdded);
    };
  }, []);

  return (
    <div ref={layerRef} className={styles.layer} aria-hidden="true" data-cursor="off">
      <span ref={ringRef} className={styles.ring} />
      <span ref={dotRef} className={styles.dot} />
    </div>
  );
}
