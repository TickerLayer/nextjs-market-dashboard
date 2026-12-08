import { isoDate } from "./format";

export const RANGES = [
  { id: "1M", label: "1 month", months: 1 },
  { id: "6M", label: "6 months", months: 6 },
  { id: "1Y", label: "1 year", months: 12 },
  { id: "5Y", label: "5 years", months: 60 },
] as const;

export type Range = (typeof RANGES)[number];

export const DEFAULT_RANGE: Range = RANGES[2];

/** Reads `?range=`; anything unknown falls back to 1Y. */
export function parseRange(value: string | string[] | undefined): Range {
  const id = (Array.isArray(value) ? value[0] : value)?.toUpperCase();
  return RANGES.find((range) => range.id === id) ?? DEFAULT_RANGE;
}

/** UTC dates for the bars call. `to` is today, so the cache key changes once a day. */
export function rangeDates(range: Range, now: Date = new Date()): { from: string; to: string } {
  const from = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - range.months, now.getUTCDate()));
  return { from: isoDate(from), to: isoDate(now) };
}
