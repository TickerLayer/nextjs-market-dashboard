import { MarketStatusStrip } from "@/components/MarketStatusStrip";
import { QuoteCard } from "@/components/QuoteCard";
import { formatTime } from "@/lib/format";
import { getMarketStatus, getQuotes, settle } from "@/lib/tickerlayer";
import { WATCHLIST } from "@/lib/watchlist";
import styles from "./page.module.css";

/**
 * Incremental Static Regeneration: the page is rebuilt at most once every 60 seconds,
 * and only when someone visits. Each rebuild costs 1 market status call plus 1 snapshot
 * call per watchlist symbol. Raise the number to spend fewer calls.
 */
export const revalidate = 60;

export default async function HomePage() {
  const now = new Date();
  const [status, quotes] = await Promise.all([settle(getMarketStatus()), getQuotes(WATCHLIST)]);

  return (
    <div className="container">
      <header className={styles.intro}>
        <h1 className="display">Watchlist</h1>
        <p className={styles.lede}>
          A cross-asset watchlist rendered on the server. Each snapshot is reused for 60 seconds, then refreshed on the
          next visit.
        </p>
      </header>

      <MarketStatusStrip status={status} now={now} />

      <section aria-labelledby="watchlist-title" className={styles.watchlist}>
        <h2 id="watchlist-title" className="visually-hidden">
          Symbols
        </h2>
        <ul className={styles.grid}>
          {WATCHLIST.map((item, index) => (
            <li key={`${item.asset}:${item.symbol}`}>
              <QuoteCard item={item} quote={quotes[index]} now={now} />
            </li>
          ))}
        </ul>
      </section>

      <p className={styles.meta}>
        Rendered <time dateTime={now.toISOString()}>{formatTime(now.getTime(), now)}</time>. Symbols come from{" "}
        <code>lib/watchlist.ts</code>.
      </p>
    </div>
  );
}
