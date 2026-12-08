import type { AssetClass } from "./tickerlayer";

const numberFormats = new Map<string, Intl.NumberFormat>();

function numberFormat(decimals: number, signed: boolean): Intl.NumberFormat {
  const key = `${decimals}:${signed}`;
  let format = numberFormats.get(key);
  if (!format) {
    format = new Intl.NumberFormat("en-US", {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
      signDisplay: signed ? "exceptZero" : "auto",
    });
    numberFormats.set(key, format);
  }
  return format;
}

/** Decimal places for a price, from its size and asset class (EURUSD 1.08496, BTCUSD 47,419.60). */
export function priceDecimals(reference: number, asset: AssetClass): number {
  const abs = Math.abs(reference);
  if (asset === "forex") return abs < 10 ? 5 : abs < 1000 ? 3 : 2;
  if (abs >= 1) return 2;
  if (abs >= 0.01) return 4;
  return 6;
}

export function formatNumber(value: number, decimals: number): string {
  return numberFormat(decimals, false).format(value);
}

/** "+0.29", "-0.29", "0.00". */
export function formatSigned(value: number, decimals: number): string {
  return numberFormat(decimals, true).format(value);
}

/** Input is already in percent: -0.3 becomes "-0.30%". */
export function formatPercent(value: number): string {
  return `${numberFormat(2, true).format(value)}%`;
}

export function formatYield(value: number): string {
  return `${numberFormat(2, false).format(value)}%`;
}

export function formatBps(value: number): string {
  return `${numberFormat(0, true).format(value)} bp`;
}

export type Direction = "up" | "down" | "flat";

export function direction(value: number | null): Direction {
  if (value === null || value === 0) return "flat";
  return value > 0 ? "up" : "down";
}

const dateFormat = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  year: "numeric",
  timeZone: "UTC",
});

const shortDateFormat = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", timeZone: "UTC" });

const timeFormat = new Intl.DateTimeFormat("en-US", {
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
  timeZone: "UTC",
});

function toDate(input: number | string): Date {
  // "2026-12-07" is a calendar date: read it as UTC midnight.
  return typeof input === "string" && /^\d{4}-\d{2}-\d{2}$/.test(input) ? new Date(`${input}T00:00:00Z`) : new Date(input);
}

/** "Dec 7, 2026". */
export function formatDate(input: number | string): string {
  return dateFormat.format(toDate(input));
}

/** "13:36 UTC" today, "Dec 7, 21:00 UTC" this year, "Dec 7, 2025, 21:00 UTC" before. */
export function formatTime(input: number | string, now: Date = new Date()): string {
  const date = toDate(input);
  const time = `${timeFormat.format(date)} UTC`;
  if (date.toISOString().slice(0, 10) === now.toISOString().slice(0, 10)) return time;
  if (date.getUTCFullYear() === now.getUTCFullYear()) return `${shortDateFormat.format(date)}, ${time}`;
  return `${dateFormat.format(date)}, ${time}`;
}

/** YYYY-MM-DD in UTC. */
export function isoDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}
