import Link from "next/link";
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
import { ASSET_LABELS, type Quote, type Result } from "@/lib/tickerlayer";
import { itemHref, itemLabel, type WatchlistItem } from "@/lib/watchlist";
import styles from "./QuoteCard.module.css";

export function QuoteCard({ item, quote, now }: { item: WatchlistItem; quote: Result<Quote>; now: Date }) {
  return (
    // prefetch={false}: a detail page costs API calls, so it is only rendered when someone opens it.
    <Link href={itemHref(item)} prefetch={false} className={styles.card}>
      <span className={styles.name}>{itemLabel(item)}</span>
      <span className={styles.asset}>{ASSET_LABELS[item.asset]}</span>
      <span className={styles.symbol}>{item.symbol}</span>
      {quote.ok && quote.value.value !== null ? (
        <QuoteValues quote={quote.value} now={now} />
      ) : (
        <span className={styles.message} title={quote.ok ? undefined : (quote.error.explanation ?? undefined)}>
          {quote.ok ? "No price available yet." : quote.error.message}
        </span>
      )}
    </Link>
  );
}

function QuoteValues({ quote, now }: { quote: Quote; now: Date }) {
  const value = quote.value as number;

  if (quote.asset === "bonds") {
    return (
      <>
        <span className={`${styles.price} num`}>{formatYield(value)}</span>
        <span className={`${styles.change} num ${direction(quote.changeBps)}`}>
          {quote.changeBps !== null ? formatBps(quote.changeBps) : null}
        </span>
        <span className={styles.updated}>
          {quote.observationDate ? `Yield for ${formatDate(quote.observationDate)}` : null}
        </span>
      </>
    );
  }

  const decimals = priceDecimals(value, quote.asset);
  return (
    <>
      <span className={`${styles.price} num`}>{formatNumber(value, decimals)}</span>
      <span className={`${styles.change} num ${direction(quote.change ?? quote.changePercent)}`}>
        {quote.change !== null ? <span>{formatSigned(quote.change, decimals)}</span> : null}
        {quote.changePercent !== null ? <span>{formatPercent(quote.changePercent)}</span> : null}
      </span>
      <span className={styles.updated}>
        {quote.updatedAt !== null ? (
          <>
            Updated{" "}
            <time dateTime={new Date(quote.updatedAt).toISOString()} className="num">
              {formatTime(quote.updatedAt, now)}
            </time>
          </>
        ) : null}
      </span>
    </>
  );
}
