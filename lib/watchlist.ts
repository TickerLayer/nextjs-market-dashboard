import type { AssetClass } from "./tickerlayer";

export interface WatchlistItem {
  /** TickerLayer symbol. Stocks use COUNTRY:TICKER, e.g. "US:KO". */
  symbol: string;
  /** Asset class. Picks the REST route, e.g. /stocks/snapshot/US%3AKO. */
  asset: AssetClass;
  /** Display name. Falls back to the symbol. */
  label?: string;
}

/**
 * The symbols on the home page, in display order. Edit freely.
 * Each one costs one snapshot call per 60 second window while the page gets traffic.
 * Browse what is available at https://tickerlayer.com/symbols
 */
export const WATCHLIST: WatchlistItem[] = [
  { symbol: "US:KO", asset: "stocks", label: "Coca-Cola" },
  { symbol: "US:JPM", asset: "stocks", label: "JPMorgan Chase" },
  { symbol: "SPY", asset: "etfs", label: "US large-cap ETF" },
  { symbol: "US500", asset: "indices", label: "US 500" },
  { symbol: "EURUSD", asset: "forex", label: "Euro / US dollar" },
  { symbol: "BTCUSD", asset: "crypto", label: "Bitcoin" },
  { symbol: "XAUUSD", asset: "commodities", label: "Gold" },
  { symbol: "US:10Y", asset: "bonds", label: "US 10-year yield" },
];

export function itemLabel(item: WatchlistItem): string {
  return item.label ?? item.symbol;
}

export function itemHref(item: WatchlistItem): string {
  return `/symbol/${item.asset}/${encodeURIComponent(item.symbol)}`;
}

/**
 * Detail pages exist only for watchlist symbols, so a crawler following made-up
 * URLs cannot spend API calls. `bond` is accepted as an alias of `bonds`.
 */
export function findWatchlistItem(asset: string, symbol: string): WatchlistItem | undefined {
  const wantedAsset = asset === "bond" ? "bonds" : asset;
  const wantedSymbol = symbol.toUpperCase();
  return WATCHLIST.find((item) => item.asset === wantedAsset && item.symbol.toUpperCase() === wantedSymbol);
}
