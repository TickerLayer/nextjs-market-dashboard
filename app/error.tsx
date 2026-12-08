"use client";

import styles from "./status-page.module.css";

/** Last resort. API failures are handled inside the pages; this catches anything unexpected. */
export default function ErrorPage({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="container">
      <section className={styles.panel} role="alert">
        <p className="eyebrow">Error</p>
        <h1 className={styles.title}>This page could not be rendered</h1>
        <p className={styles.body}>Something unexpected happened on the server. Try again in a moment.</p>
        <button type="button" onClick={() => reset()} className={styles.action}>
          Try again
        </button>
      </section>
    </div>
  );
}
