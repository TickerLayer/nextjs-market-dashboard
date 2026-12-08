import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { chartStats, PriceChart } from "@/components/PriceChart";
import { RangeSwitch } from "@/components/RangeSwitch";
import {
  direction,
  formatBps,
  formatDate,
  formatNumber,
  formatPercent,
  formatSigned,
  formatTime,
  formatYield,
  priceDecimals,
} from "@/lib/format";
import { parseRange, rangeDates, type Range } from "@/lib/ranges";
import {
  API_BASE_URL,
  ASSET_LABELS,
  BARS_REVALIDATE_SECONDS,
  QUOTE_REVALIDATE_SECONDS,
  dailyBarsPath,
  getDailyBars,
  getQuote,
  hasDailyBars,
  settle,
  snapshotPath,
  type DailyBar,
  type Quote,
  type Result,
} from "@/lib/tickerlayer";
import { findWatchlistItem, itemHref, itemLabel } from "@/lib/watchlist";
import styles from "./page.module.css";

interface SymbolPageProps {
  params: Promise<{ asset: string; symbol: string }>;
  searchParams: Promise<{ range?: string | string[] }>;
}

function safeDecode(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

export async function generateMetadata({ params }: SymbolPageProps): Promise<Metadata> {
  const { asset, symbol } = await params;
  const item = findWatchlistItem(asset, safeDecode(symbol));
  return { title: item ? `${itemLabel(item)} (${item.symbol})` : "Not found" };
}

export default async function SymbolPage({ params, searchParams }: SymbolPageProps) {
  const { asset, symbol } = await params;
  const item = findWatchlistItem(asset, safeDecode(symbol));
  if (!item) notFound();

  const range = parseRange((await searchParams).range);
  const { from, to } = rangeDates(range);
  const withBars = hasDailyBars(item.asset);
  const now = new Date();

  // One snapshot call and, except for bonds, one daily bars call. Both go through the data cache.
  const [quote, bars] = await Promise.all([
    settle(getQuote(item.asset, item.symbol)),
    withBars ? settle(getDailyBars(item.asset, item.symbol, from, to)) : Promise.resolve(null),
  ]);

  const name = itemLabel(item);
  const reference = (quote.ok ? quote.value.value : null) ?? (bars?.ok ? bars.value.at(-1)?.c : undefined) ?? 1;
  const decimals = priceDecimals(reference, item.asset);
  const requests = [snapshotPath(item.asset, item.symbol)];
  if (withBars) requests.push(dailyBarsPath(item.asset, item.symbol, from, to));

  return (
    <div className="container">
      <Link href="/" className={styles.back}>
        <span aria-hidden="true">&larr;</span> Watchlist
      </Link>

      <header className={styles.head}>
        <p className="eyebrow">
          {ASSET_LABELS[item.asset]} <span aria-hidden="true">&middot;</span>{" "}
          <span className={styles.symbol}>{item.symbol}</span>
        </p>
        <h1 className={`display ${styles.title}`}>{name}</h1>
        <QuoteHeader quote={quote} decimals={decimals} now={now} />
      </header>

      {withBars && bars ? (
        <section className={styles.section} aria-labelledby="history-title">
          <div className={styles.sectionHead}>
            <h2 id="history-title" className={styles.sectionTitle}>
              Daily closes
            </h2>
            <RangeSwitch basePath={itemHref(item)} current={range} />
          </div>
          <History bars={bars} name={name} range={range} decimals={decimals} />
        </section>
      ) : (
        <section className={styles.section} aria-labelledby="history-title">
          <h2 id="history-title" className={styles.sectionTitle}>
            History
          </h2>
          <p className={styles.notice}>
            History is available through the API. See the <a href="https://tickerlayer.com/docs">API docs</a>.
          </p>
        </section>
      )}

      <section className={styles.section} aria-labelledby="requests-title">
        <h2 id="requests-title" className={styles.sectionTitle}>
          Requests behind this page
        </h2>
        <pre className={styles.code}>
          <code>{requests.map((path) => `GET ${API_BASE_URL}${path}`).join("\n")}</code>
        </pre>
        <p className={styles.small}>
          Sent from the server with the <code>x-api-key</code> header. Snapshots are cached for{" "}
          {QUOTE_REVALIDATE_SECONDS} seconds{withBars ? `, daily bars for ${BARS_REVALIDATE_SECONDS / 60} minutes` : ""}.
        </p>
      </section>
    </div>
  );
}

function QuoteHeader({ quote, decimals, now }: { quote: Result<Quote>; decimals: number; now: Date }) {
  if (!quote.ok) {
    return (
      <div className={styles.quoteError} role="status">
        <p>{quote.error.message}</p>
        {quote.error.explanation ? <p className={styles.small}>{quote.error.explanation}</p> : null}
      </div>
    );
  }

  const q = quote.value;
  if (q.value === null) {
    return <p className={styles.quoteError}>No price available yet.</p>;
  }

  const facts: Array<{ term: string; value: ReactNode }> = [];
  let price: string;
  let change: ReactNode = null;

  if (q.asset === "bonds") {
    price = formatYield(q.value);
    if (q.changeBps !== null) {
      change = <span className={direction(q.changeBps)}>{formatBps(q.changeBps)}</span>;
    }
    if (q.observationDate) facts.push({ term: "Yield for", value: formatDate(q.observationDate) });
    if (q.change !== null) facts.push({ term: "Change", value: `${formatSigned(q.change, 2)} pts` });
    if (q.previous !== null) facts.push({ term: "Previous yield", value: formatYield(q.previous) });
    if (q.previousDate) facts.push({ term: "Previous date", value: formatDate(q.previousDate) });
  } else {
    price = formatNumber(q.value, decimals);
    const tone = direction(q.change ?? q.changePercent);
    if (q.change !== null || q.changePercent !== null) {
      change = (
        <span className={tone}>
          {q.change !== null ? formatSigned(q.change, decimals) : null}
          {q.change !== null && q.changePercent !== null ? " " : null}
          {q.changePercent !== null ? `(${formatPercent(q.changePercent)})` : null}
        </span>
      );
    }
    if (q.bid !== null) facts.push({ term: "Bid", value: formatNumber(q.bid, decimals) });
    if (q.ask !== null) facts.push({ term: "Ask", value: formatNumber(q.ask, decimals) });
    if (q.previous !== null) facts.push({ term: "Previous close", value: formatNumber(q.previous, decimals) });
    if (q.updatedAt !== null) {
      facts.push({
        term: "Updated",
        value: <time dateTime={new Date(q.updatedAt).toISOString()}>{formatTime(q.updatedAt, now)}</time>,
      });
    }
  }

  return (
    <>
      <div className={styles.priceRow}>
        <span className={`${styles.price} num`}>{price}</span>
        {change ? <span className={`${styles.change} num`}>{change}</span> : null}
        {q.valueKind === "mark" ? <span className={styles.small}>Mark price</span> : null}
      </div>
      {facts.length > 0 ? (
        <dl className={styles.facts}>
          {facts.map((fact) => (
            <div key={fact.term}>
              <dt>{fact.term}</dt>
              <dd className="num">{fact.value}</dd>
            </div>
          ))}
        </dl>
      ) : null}
    </>
  );
}

function History({
  bars,
  name,
  range,
  decimals,
}: {
  bars: Result<DailyBar[]>;
  name: string;
  range: Range;
  decimals: number;
}) {
  if (!bars.ok) {
    return (
      <div className={styles.notice} role="status">
        <p>{bars.error.message}</p>
        {bars.error.explanation ? <p className={styles.small}>{bars.error.explanation}</p> : null}
      </div>
    );
  }

  const stats = chartStats(bars.value);
  return (
    <>
      <PriceChart bars={bars.value} name={name} rangeLabel={range.label} decimals={decimals} />
      {stats ? (
        <dl className={styles.facts}>
          <div>
            <dt>Change over {range.label}</dt>
            <dd className={`num ${direction(stats.changePercent)}`}>
              {stats.changePercent !== null ? formatPercent(stats.changePercent) : "n/a"}
            </dd>
          </div>
          <div>
            <dt>High close</dt>
            <dd className="num">
              {formatNumber(stats.high.c, decimals)} <span className="muted">on {formatDate(stats.high.t)}</span>
            </dd>
          </div>
          <div>
            <dt>Low close</dt>
            <dd className="num">
              {formatNumber(stats.low.c, decimals)} <span className="muted">on {formatDate(stats.low.t)}</span>
            </dd>
          </div>
          <div>
            <dt>Daily bars</dt>
            <dd className="num">{bars.value.length.toLocaleString("en-US")}</dd>
          </div>
        </dl>
      ) : null}
    </>
  );
}
