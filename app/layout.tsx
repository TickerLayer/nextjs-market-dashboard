import type { Metadata, Viewport } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { SetupPanel } from "@/components/SetupPanel";
import { hasApiKey } from "@/lib/tickerlayer";
import styles from "./layout.module.css";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Market dashboard", template: "%s | Market dashboard" },
  description: "A cross-asset market data dashboard built with Next.js and the TickerLayer API.",
  // Every crawl of a page spends API calls from your quota; remove this to let search engines index it.
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  colorScheme: "light dark",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#fbfaf8" },
    { media: "(prefers-color-scheme: dark)", color: "#0f0f11" },
  ],
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>
        <header className={styles.header}>
          <div className={`container ${styles.headerInner}`}>
            <Link href="/" className={styles.brand}>
              Market dashboard
            </Link>
            <nav aria-label="TickerLayer" className={styles.nav}>
              <a href="https://tickerlayer.com/docs">API docs</a>
              <a href="https://tickerlayer.com/symbols">Symbols</a>
            </nav>
          </div>
        </header>

        <main>{hasApiKey() ? children : <SetupPanel />}</main>

        <footer className={styles.footer}>
          <div className={`container ${styles.footerInner}`}>
            <p>
              Market data by <a href="https://tickerlayer.com">TickerLayer</a>
            </p>
            <p>Values are shown for display only, can lag the market by the cache window, and are not investment advice.</p>
          </div>
        </footer>
      </body>
    </html>
  );
}
