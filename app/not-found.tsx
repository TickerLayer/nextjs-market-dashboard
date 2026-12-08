import Link from "next/link";
import styles from "./status-page.module.css";

export default function NotFound() {
  return (
    <div className="container">
      <section className={styles.panel}>
        <p className="eyebrow">404</p>
        <h1 className={styles.title}>Page not found</h1>
        <p className={styles.body}>
          Symbol pages exist for the entries in <code>lib/watchlist.ts</code>, so a made-up URL cannot spend API calls.
          Add a symbol there to give it a page.
        </p>
        <Link href="/" className={styles.action}>
          Back to the watchlist
        </Link>
      </section>
    </div>
  );
}
