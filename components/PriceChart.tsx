import type { CSSProperties } from "react";
import { formatDate, formatNumber, formatPercent } from "@/lib/format";
import type { DailyBar } from "@/lib/tickerlayer";
import styles from "./PriceChart.module.css";

/** SVG user units. The SVG stretches to its box, so only the ratio of x to y matters inside it. */
const VIEW_W = 1000;
const VIEW_H = 300;
/** Share of the height kept free above the high and below the low, where their labels sit. */
const PAD = 0.15;
/** Above this many bars, keep the low and the high of each bucket so the shape and extremes survive. */
const MAX_POINTS = 600;

interface PriceChartProps {
  bars: DailyBar[];
  /** Used in the accessible summary, e.g. "Coca-Cola". */
  name: string;
  /** e.g. "1 year". */
  rangeLabel: string;
  decimals: number;
}

export interface ChartStats {
  first: DailyBar;
  last: DailyBar;
  high: DailyBar;
  low: DailyBar;
  /** Percent change from the first to the last close, or null if the first close is 0. */
  changePercent: number | null;
}

export function chartStats(bars: DailyBar[]): ChartStats | null {
  if (bars.length === 0) return null;
  let high = bars[0];
  let low = bars[0];
  for (const bar of bars) {
    if (bar.c > high.c) high = bar;
    if (bar.c < low.c) low = bar;
  }
  const first = bars[0];
  const last = bars[bars.length - 1];
  const changePercent = first.c !== 0 ? ((last.c - first.c) / Math.abs(first.c)) * 100 : null;
  return { first, last, high, low, changePercent };
}

function sampleIndices(bars: DailyBar[]): number[] {
  const n = bars.length;
  if (n <= MAX_POINTS) return bars.map((_, i) => i);
  const buckets = Math.floor(MAX_POINTS / 2);
  const picked: number[] = [0];
  for (let b = 0; b < buckets; b++) {
    const start = Math.floor((b * n) / buckets);
    const end = Math.floor(((b + 1) * n) / buckets);
    let lo = start;
    let hi = start;
    for (let i = start; i < end; i++) {
      if (bars[i].c < bars[lo].c) lo = i;
      if (bars[i].c > bars[hi].c) hi = i;
    }
    picked.push(Math.min(lo, hi), Math.max(lo, hi));
  }
  picked.push(n - 1);
  return picked.filter((index, k) => k === 0 || index > picked[k - 1]);
}

export function PriceChart({ bars, name, rangeLabel, decimals }: PriceChartProps) {
  const stats = chartStats(bars);
  if (!stats || bars.length < 2) {
    return <p className={styles.empty}>Not enough daily bars in this range to draw a chart.</p>;
  }

  const { first, last, high, low, changePercent } = stats;
  const span = high.c - low.c;
  const xAt = (index: number) => index / (bars.length - 1);
  // 0 is the top of the plot, 1 the bottom.
  const yAt = (close: number) => (span === 0 ? 0.5 : PAD + (1 - (close - low.c) / span) * (1 - 2 * PAD));

  const indices = sampleIndices(bars);
  const line = indices
    .map((index, k) => `${k === 0 ? "M" : "L"}${(xAt(index) * VIEW_W).toFixed(1)} ${(yAt(bars[index].c) * VIEW_H).toFixed(1)}`)
    .join("");
  const area = `${line}L${VIEW_W} ${VIEW_H}L0 ${VIEW_H}Z`;

  const fmt = (value: number) => formatNumber(value, decimals);
  const move =
    changePercent === null || changePercent === 0
      ? "unchanged"
      : `${changePercent > 0 ? "up" : "down"} ${formatPercent(Math.abs(changePercent)).replace("+", "")}`;
  const summary =
    `${name}, daily closes over ${rangeLabel}, ${formatDate(first.t)} to ${formatDate(last.t)}: ` +
    `${move}, from ${fmt(first.c)} to ${fmt(last.c)}. ` +
    `High ${fmt(high.c)} on ${formatDate(high.t)}, low ${fmt(low.c)} on ${formatDate(low.t)}.`;

  const highIndex = bars.indexOf(high);
  const lowIndex = bars.indexOf(low);
  const at = (index: number, close: number): CSSProperties => ({
    left: `${(xAt(index) * 100).toFixed(2)}%`,
    top: `${(yAt(close) * 100).toFixed(2)}%`,
  });

  return (
    <figure className={styles.figure}>
      <div className={styles.plot}>
        <svg
          className={styles.svg}
          viewBox={`0 0 ${VIEW_W} ${VIEW_H}`}
          preserveAspectRatio="none"
          role="img"
          aria-label={summary}
        >
          <path d={area} className={styles.area} />
          <path d={line} className={styles.line} vectorEffect="non-scaling-stroke" />
        </svg>

        {span > 0 ? (
          <>
            <div className={styles.level} style={{ top: `${PAD * 100}%` }} aria-hidden="true">
              <span className={`${styles.levelLabel} num`} data-side="above" data-align={xAt(highIndex) < 0.4 ? "end" : "start"}>
                High {fmt(high.c)}
              </span>
            </div>
            <div className={styles.level} style={{ top: `${(1 - PAD) * 100}%` }} aria-hidden="true">
              <span className={`${styles.levelLabel} num`} data-side="below" data-align={xAt(lowIndex) < 0.4 ? "end" : "start"}>
                Low {fmt(low.c)}
              </span>
            </div>
            <span className={styles.marker} style={at(highIndex, high.c)} aria-hidden="true" />
            <span className={styles.marker} style={at(lowIndex, low.c)} aria-hidden="true" />
          </>
        ) : null}
        <span className={`${styles.marker} ${styles.lastMarker}`} style={at(bars.length - 1, last.c)} aria-hidden="true" />
      </div>
      <figcaption className={`${styles.caption} num`}>
        <time dateTime={new Date(first.t).toISOString().slice(0, 10)}>{formatDate(first.t)}</time>
        <span className="visually-hidden"> to </span>
        <time dateTime={new Date(last.t).toISOString().slice(0, 10)}>{formatDate(last.t)}</time>
      </figcaption>
    </figure>
  );
}
