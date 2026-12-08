/**
 * Small server-side client for the TickerLayer REST API.
 *
 * Every request sends the key in the `x-api-key` header and goes through the
 * Next.js data cache, so a given URL is fetched at most once per revalidation
 * window, however many people load the page.
 *
 * Reference: https://tickerlayer.com/docs
 */

export const API_BASE_URL = "https://api.tickerlayer.com";

/** Seconds a snapshot or market status response is reused before the next call. */
export const QUOTE_REVALIDATE_SECONDS = 60;

/** Seconds a daily bars response is reused before the next call. */
export const BARS_REVALIDATE_SECONDS = 300;

const REQUEST_TIMEOUT_MS = 8_000;

export const ASSET_CLASSES = [
  "stocks",
  "etfs",
  "indices",
  "forex",
  "crypto",
  "commodities",
  "perpetuals",
  "bonds",
] as const;

export type AssetClass = (typeof ASSET_CLASSES)[number];

export const ASSET_LABELS: Record<AssetClass, string> = {
  stocks: "Stocks",
  etfs: "ETFs",
  indices: "Indices",
  forex: "Forex",
  crypto: "Crypto",
  commodities: "Commodities",
  perpetuals: "Perpetuals",
  bonds: "Bonds",
};

export function isAssetClass(value: string): value is AssetClass {
  return (ASSET_CLASSES as readonly string[]).includes(value);
}

/** Bonds have their own singular route (`/bond/snapshot/US:10Y`) and no bars endpoint. */
export function hasDailyBars(asset: AssetClass): boolean {
  return asset !== "bonds";
}

export function snapshotPath(asset: AssetClass, symbol: string): string {
  const segment = asset === "bonds" ? "bond" : asset;
  return `/${segment}/snapshot/${encodeURIComponent(symbol)}`;
}

/** `from` and `to` are UTC dates (YYYY-MM-DD). The daily range is capped at 5,000 days. */
export function dailyBarsPath(asset: AssetClass, symbol: string, from: string, to: string): string {
  return `/${asset}/agg/${encodeURIComponent(symbol)}/1/day/${from}/${to}?sort=asc&limit=5000`;
}

/* ------------------------------------------------------------------ */
/* Errors                                                              */
/* ------------------------------------------------------------------ */

export type TickerLayerErrorCode =
  | "missing_key"
  | "unauthorized"
  | "forbidden"
  | "not_found"
  | "rate_limited"
  | "timeout"
  | "unavailable";

const FRIENDLY_MESSAGES: Record<TickerLayerErrorCode, string> = {
  missing_key: "TICKERLAYER_API_KEY is not set.",
  unauthorized: "The API key was not accepted. Check TICKERLAYER_API_KEY.",
  forbidden: "Not included in your plan.",
  not_found: "Symbol not found.",
  rate_limited: "Rate limit reached. Try again in a minute.",
  timeout: "The request timed out.",
  unavailable: "Data is unavailable right now.",
};

export class TickerLayerError extends Error {
  readonly code: TickerLayerErrorCode;
  /** HTTP status, or null when no response arrived. */
  readonly status: number | null;
  /** The `message` field of the error body, when the API sent one. */
  readonly detail: string | null;

  /** Extra context worth showing to a reader: the API's own explanation of a plan restriction. */
  get explanation(): string | null {
    return this.code === "forbidden" ? this.detail : null;
  }

  constructor(code: TickerLayerErrorCode, status: number | null = null, detail: string | null = null) {
    super(FRIENDLY_MESSAGES[code]);
    this.name = "TickerLayerError";
    this.code = code;
    this.status = status;
    this.detail = detail;
  }
}

function codeForStatus(status: number): TickerLayerErrorCode {
  if (status === 401) return "unauthorized";
  if (status === 403) return "forbidden";
  if (status === 404) return "not_found";
  if (status === 429) return "rate_limited";
  return "unavailable";
}

async function readErrorMessage(res: Response): Promise<string | null> {
  try {
    const body: unknown = await res.json();
    if (body && typeof body === "object" && "message" in body) {
      const message = (body as { message: unknown }).message;
      const text = Array.isArray(message) ? message.join(" ") : message;
      return typeof text === "string" && text ? text.slice(0, 240) : null;
    }
  } catch {
    // Not JSON: fall back to the friendly message.
  }
  return null;
}

/* ------------------------------------------------------------------ */
/* Transport                                                           */
/* ------------------------------------------------------------------ */

/** The key is read on the server only. It is never prefixed with NEXT_PUBLIC_. */
export function getApiKey(): string | null {
  const key = process.env.TICKERLAYER_API_KEY?.trim();
  return key ? key : null;
}

export function hasApiKey(): boolean {
  return getApiKey() !== null;
}

async function request<T>(path: string, revalidate: number): Promise<T> {
  const apiKey = getApiKey();
  if (!apiKey) throw new TickerLayerError("missing_key");

  let res: Response;
  try {
    res = await fetch(`${API_BASE_URL}${path}`, {
      headers: { "x-api-key": apiKey, accept: "application/json" },
      next: { revalidate },
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
  } catch (err) {
    const name = err instanceof Error ? err.name : "";
    const code = name === "TimeoutError" || name === "AbortError" ? "timeout" : "unavailable";
    console.error(`[tickerlayer] ${code} GET ${path}`);
    throw new TickerLayerError(code);
  }

  if (!res.ok) {
    const detail = await readErrorMessage(res);
    console.error(`[tickerlayer] HTTP ${res.status} GET ${path}${detail ? `: ${detail}` : ""}`);
    throw new TickerLayerError(codeForStatus(res.status), res.status, detail);
  }

  try {
    return (await res.json()) as T;
  } catch {
    console.error(`[tickerlayer] invalid JSON GET ${path}`);
    throw new TickerLayerError("unavailable", res.status);
  }
}

export type Result<T> = { ok: true; value: T } | { ok: false; error: TickerLayerError };

/** Turns a rejected call into a value, so one failing symbol never breaks a page. */
export async function settle<T>(promise: Promise<T>): Promise<Result<T>> {
  try {
    return { ok: true, value: await promise };
  } catch (err) {
    return { ok: false, error: err instanceof TickerLayerError ? err : new TickerLayerError("unavailable") };
  }
}

/* ------------------------------------------------------------------ */
/* Snapshots                                                           */
/* ------------------------------------------------------------------ */

interface SnapshotResponse {
  symbol?: string;
  bid?: number | null;
  ask?: number | null;
  last_price?: number | null;
  mark_price?: number | null;
  last_timestamp?: number | null;
  mark_timestamp?: number | null;
  timestamp?: number | null;
  prev_close?: number | null;
  change?: number | null;
  change_percent?: number | null;
}

interface BondSnapshotResponse {
  symbol?: string;
  rate?: number | null;
  unit?: string;
  date?: string;
  timestamp?: number | null;
  prev_rate?: number | null;
  prev_date?: string;
  change?: number | null;
  change_bps?: number | null;
  change_percent?: number | null;
}

/** One shape for every asset class, so the UI does not branch on raw payloads. */
export interface Quote {
  symbol: string;
  asset: AssetClass;
  /** Last price; mark price for a perpetual without a last trade; yield in percent for bonds. */
  value: number | null;
  valueKind: "last" | "mark" | "yield";
  change: number | null;
  /** Already in percent: -0.3 means -0.3%. */
  changePercent: number | null;
  /** Bonds only. */
  changeBps: number | null;
  bid: number | null;
  ask: number | null;
  /** Previous close, or the previous yield for bonds. */
  previous: number | null;
  /** Unix milliseconds. */
  updatedAt: number | null;
  /** Bonds only: the date (YYYY-MM-DD) the yield and the previous yield refer to. */
  observationDate: string | null;
  previousDate: string | null;
}

function finite(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

export async function getQuote(asset: AssetClass, symbol: string): Promise<Quote> {
  if (asset === "bonds") {
    const body = await request<BondSnapshotResponse>(snapshotPath(asset, symbol), QUOTE_REVALIDATE_SECONDS);
    return {
      symbol: body.symbol ?? symbol,
      asset,
      value: finite(body.rate),
      valueKind: "yield",
      change: finite(body.change),
      changePercent: finite(body.change_percent),
      changeBps: finite(body.change_bps),
      bid: null,
      ask: null,
      previous: finite(body.prev_rate),
      updatedAt: finite(body.timestamp),
      observationDate: body.date ?? null,
      previousDate: body.prev_date ?? null,
    };
  }

  const body = await request<SnapshotResponse>(snapshotPath(asset, symbol), QUOTE_REVALIDATE_SECONDS);
  const last = finite(body.last_price);
  return {
    symbol: body.symbol ?? symbol,
    asset,
    // A perpetual can have no last trade yet; its mark price is the reference value.
    value: last ?? finite(body.mark_price),
    valueKind: last === null && finite(body.mark_price) !== null ? "mark" : "last",
    change: finite(body.change),
    changePercent: finite(body.change_percent),
    changeBps: null,
    bid: finite(body.bid),
    ask: finite(body.ask),
    previous: finite(body.prev_close),
    updatedAt: finite(body.last_timestamp) ?? finite(body.mark_timestamp) ?? finite(body.timestamp),
    observationDate: null,
    previousDate: null,
  };
}

/** How many snapshot calls start in the same second. The Free plan allows 10 requests per second. */
const SNAPSHOTS_PER_SECOND = 8;

/**
 * Fetches many snapshots without exceeding the per-second limit on a cold render:
 * the first eight start at once, the next eight a little over a second later, and so on.
 */
export function getQuotes(items: ReadonlyArray<{ asset: AssetClass; symbol: string }>): Promise<Result<Quote>[]> {
  return Promise.all(
    items.map(async (item, index) => {
      const wave = Math.floor(index / SNAPSHOTS_PER_SECOND);
      if (wave > 0) await new Promise((resolve) => setTimeout(resolve, wave * 1_100));
      return settle(getQuote(item.asset, item.symbol));
    }),
  );
}

/* ------------------------------------------------------------------ */
/* Daily bars                                                          */
/* ------------------------------------------------------------------ */

interface AggResponse {
  symbol?: string;
  results?: Array<{ t?: number; o?: number; h?: number; l?: number; c?: number; v?: number }> | null;
}

export interface DailyBar {
  /** Bar start, Unix milliseconds. */
  t: number;
  /** Close. */
  c: number;
}

export async function getDailyBars(asset: AssetClass, symbol: string, from: string, to: string): Promise<DailyBar[]> {
  const body = await request<AggResponse>(dailyBarsPath(asset, symbol, from, to), BARS_REVALIDATE_SECONDS);
  const bars: DailyBar[] = [];
  for (const bar of body.results ?? []) {
    const t = finite(bar?.t);
    const c = finite(bar?.c);
    if (t !== null && c !== null) bars.push({ t, c });
  }
  return bars;
}

/* ------------------------------------------------------------------ */
/* Market status                                                       */
/* ------------------------------------------------------------------ */

interface MarketEntry {
  status?: string;
  is_open?: boolean;
  phase?: string;
  reason?: string;
  next_open?: string;
  next_close?: string;
}

interface MarketStatusResponse {
  markets?: {
    crypto?: MarketEntry;
    forex?: MarketEntry;
    /** Keyed by region, e.g. `us`. */
    stocks?: Record<string, MarketEntry | undefined>;
  };
}

export interface MarketSession {
  id: string;
  label: string;
  /** e.g. `open`, `closed`, `pre_market`, `after_hours`. */
  status: string;
  isOpen: boolean;
  reason: string | null;
  /** ISO 8601. */
  nextOpen: string | null;
  nextClose: string | null;
}

function toSession(id: string, label: string, entry: MarketEntry | undefined): MarketSession | null {
  if (!entry || typeof entry.status !== "string") return null;
  return {
    id,
    label,
    status: entry.status,
    isOpen: entry.is_open === true,
    reason: entry.reason ?? null,
    nextOpen: entry.next_open ?? null,
    nextClose: entry.next_close ?? null,
  };
}

/** US stocks, forex and crypto, in that order. */
export async function getMarketStatus(): Promise<MarketSession[]> {
  const body = await request<MarketStatusResponse>("/markets/status", QUOTE_REVALIDATE_SECONDS);
  const markets = body.markets ?? {};
  return [
    toSession("us-stocks", "US stocks", markets.stocks?.us),
    toSession("forex", "Forex", markets.forex),
    toSession("crypto", "Crypto", markets.crypto),
  ].filter((session): session is MarketSession => session !== null);
}
