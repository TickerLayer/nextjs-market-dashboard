import { formatTime } from "@/lib/format";
import type { MarketSession, Result } from "@/lib/tickerlayer";
import styles from "./MarketStatusStrip.module.css";

const STATUS_LABELS: Record<string, string> = {
  open: "Open",
  closed: "Closed",
  pre_market: "Pre-market",
  after_hours: "After hours",
};

function statusLabel(status: string): string {
  const known = STATUS_LABELS[status];
  if (known) return known;
  const words = status.replace(/_/g, " ");
  return words.charAt(0).toUpperCase() + words.slice(1);
}

/** open: regular session. extended: open outside it, e.g. pre-market. closed: no session. */
function tone(session: MarketSession): "open" | "extended" | "closed" {
  if (!session.isOpen) return "closed";
  return session.status === "open" ? "open" : "extended";
}

function nextEvent(session: MarketSession, now: Date): string | null {
  if (session.isOpen && session.status === "open" && session.nextClose) {
    return `Closes ${formatTime(session.nextClose, now)}`;
  }
  if (session.nextOpen) return `Opens ${formatTime(session.nextOpen, now)}`;
  if (session.nextClose) return `Closes ${formatTime(session.nextClose, now)}`;
  return session.reason;
}

export function MarketStatusStrip({ status, now }: { status: Result<MarketSession[]>; now: Date }) {
  return (
    <section className={styles.strip} aria-labelledby="market-status-title">
      <h2 id="market-status-title" className="visually-hidden">
        Market status
      </h2>
      {status.ok ? (
        <ul className={styles.list}>
          {status.value.map((session) => {
            const next = nextEvent(session, now);
            return (
              <li key={session.id} className={styles.item}>
                <span className={styles.market}>{session.label}</span>
                <span className={styles.state} data-tone={tone(session)}>
                  <span className={styles.dot} aria-hidden="true" />
                  {statusLabel(session.status)}
                </span>
                {next ? <span className={`${styles.next} num`}>{next}</span> : null}
              </li>
            );
          })}
        </ul>
      ) : (
        <p className={styles.error}>Market status is unavailable. {status.error.message}</p>
      )}
    </section>
  );
}
