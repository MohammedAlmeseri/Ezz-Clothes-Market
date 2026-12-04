"use client";
// -----------------------------
// Dashboard charts, drawn as plain SVG:
//   * RevenueChart: one line over 12 months, crosshair + tooltip on hover
//     or keyboard, the latest value labelled directly.
//   * MonthCompare: this month vs last month, one pair of bars per measure,
//     each measure on its own scale (never a second y-axis).
// Each chart also has a data table for screen readers.
// -----------------------------
import { useId, useState } from "react";
import styles from "./Charts.module.css";

export interface Point {
  label: string; // formatted month
  value: number;
  display: string; // formatted value
}

// -----------------------------
// Revenue line
// -----------------------------
export function RevenueChart({ points, title, rtl }: { points: Point[]; title: string; rtl: boolean }) {
  const [active, setActive] = useState<number | null>(null);
  const titleId = useId();
  const W = 640;
  const H = 220;
  const pad = { top: 16, bottom: 28, side: 12 };
  const max = Math.max(1, ...points.map((p) => p.value));
  const step = (W - pad.side * 2) / Math.max(1, points.length - 1);
  // Time reads right-to-left in Arabic, so the axis mirrors.
  const x = (i: number) => (rtl ? W - pad.side - i * step : pad.side + i * step);
  const y = (v: number) => pad.top + (1 - v / max) * (H - pad.top - pad.bottom);
  const path = points.map((p, i) => `${i ? "L" : "M"}${x(i).toFixed(1)} ${y(p.value).toFixed(1)}`).join("");
  const last = points.length - 1;
  const shown = active ?? last;

  return (
    <figure className={styles.figure} aria-labelledby={titleId}>
      <figcaption id={titleId} className={styles.title}>
        {title}
      </figcaption>
      <div className={styles.plot}>
        <svg
          viewBox={`0 0 ${W} ${H}`}
          className={styles.svg}
          role="img"
          aria-labelledby={titleId}
          tabIndex={0}
          onKeyDown={(e) => {
            const forward = rtl ? "ArrowLeft" : "ArrowRight";
            const back = rtl ? "ArrowRight" : "ArrowLeft";
            if (e.key === forward) setActive((a) => Math.min(last, (a ?? last) + 1));
            if (e.key === back) setActive((a) => Math.max(0, (a ?? last) - 1));
          }}
          onBlur={() => setActive(null)}
          onPointerLeave={() => setActive(null)}
        >
          {[0.5, 1].map((f) => (
            <line
              key={f}
              x1={pad.side}
              x2={W - pad.side}
              y1={y(max * f)}
              y2={y(max * f)}
              className={styles.grid}
            />
          ))}
          <line x1={pad.side} x2={W - pad.side} y1={y(0)} y2={y(0)} className={styles.baseline} />
          <path d={path} className={styles.line} />
          {/* crosshair + marker for the active month */}
          <line x1={x(shown)} x2={x(shown)} y1={pad.top} y2={y(0)} className={styles.crosshair} />
          <circle cx={x(shown)} cy={y(points[shown]?.value ?? 0)} r={5} className={styles.marker} />
          {points.map((p, i) => (
            <text key={p.label} x={x(i)} y={H - 8} textAnchor="middle" className={styles.axis}>
              {i % 2 === last % 2 ? p.label : ""}
            </text>
          ))}
          {/* wide invisible hit areas, one per month */}
          {points.map((p, i) => (
            <rect
              key={`hit-${p.label}`}
              x={x(i) - step / 2}
              y={0}
              width={step}
              height={H}
              fill="transparent"
              onPointerEnter={() => setActive(i)}
            />
          ))}
        </svg>
        <p className={styles.tooltip} aria-live="polite">
          <span className={styles.tipLabel}>{points[shown]?.label}</span>
          <bdi className={styles.tipValue}>{points[shown]?.display}</bdi>
        </p>
      </div>
      <table className="visually-hidden">
        <tbody>
          {points.map((p) => (
            <tr key={p.label}>
              <th scope="row">{p.label}</th>
              <td>{p.display}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  );
}

// -----------------------------
// This month vs last month
// -----------------------------
export interface Pair {
  label: string;
  current: number;
  previous: number;
  currentDisplay: string;
  previousDisplay: string;
}

export function MonthCompare({
  pairs,
  title,
  legend,
}: {
  pairs: Pair[];
  title: string;
  legend: { current: string; previous: string };
}) {
  const titleId = useId();
  return (
    <figure className={styles.figure} aria-labelledby={titleId}>
      <figcaption id={titleId} className={styles.title}>
        {title}
      </figcaption>
      <p className={styles.legend}>
        <span>
          <i className={styles.keyCurrent} aria-hidden /> {legend.current}
        </span>
        <span>
          <i className={styles.keyPrevious} aria-hidden /> {legend.previous}
        </span>
      </p>
      <dl className={styles.pairs}>
        {pairs.map((pair) => {
          const max = Math.max(1, pair.current, pair.previous);
          return (
            <div key={pair.label} className={styles.pair}>
              <dt>{pair.label}</dt>
              <dd>
                <span className={styles.barRow}>
                  <span
                    className={styles.barCurrent}
                    style={{ inlineSize: `${(pair.current / max) * 100}%` }}
                  />
                  <bdi className={styles.barValue}>
                    <span className="visually-hidden">{legend.current}: </span>
                    {pair.currentDisplay}
                  </bdi>
                </span>
                <span className={styles.barRow}>
                  <span
                    className={styles.barPrevious}
                    style={{ inlineSize: `${(pair.previous / max) * 100}%` }}
                  />
                  <bdi className={styles.barValueMuted}>
                    <span className="visually-hidden">{legend.previous}: </span>
                    {pair.previousDisplay}
                  </bdi>
                </span>
              </dd>
            </div>
          );
        })}
      </dl>
    </figure>
  );
}
