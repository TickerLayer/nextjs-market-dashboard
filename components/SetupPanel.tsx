import styles from "./SetupPanel.module.css";

/** Shown on every page while TICKERLAYER_API_KEY is unset. Makes no API calls. */
export function SetupPanel() {
  return (
    <div className="container">
      <section className={styles.panel} aria-labelledby="setup-title">
        <p className="eyebrow">Setup</p>
        <h1 id="setup-title" className={styles.title}>
          Add your TickerLayer API key
        </h1>
        <p className={styles.lede}>
          This dashboard reads market data on the server with one environment variable, <code>TICKERLAYER_API_KEY</code>.
          It is not set yet.
        </p>

        <ol className={styles.steps}>
          <li>
            <h2>Get a key</h2>
            <p>
              Create a free key at <a href="https://tickerlayer.com/signup">tickerlayer.com/signup</a>. The Free plan
              includes 3,000 REST calls per 30 days.
            </p>
          </li>
          <li>
            <h2>On Vercel</h2>
            <p>
              Open Project Settings, then Environment Variables, add <code>TICKERLAYER_API_KEY</code>, and redeploy.
            </p>
          </li>
          <li>
            <h2>Locally</h2>
            <p>
              Copy <code>.env.example</code> to <code>.env.local</code>, set the key, and restart{" "}
              <code>npm run dev</code>.
            </p>
            <pre className={styles.snippet}>
              <code>TICKERLAYER_API_KEY=your_key_here</code>
            </pre>
          </li>
        </ol>

        <p className={styles.note}>
          The key stays on the server and is never sent to the browser. Do not prefix it with <code>NEXT_PUBLIC_</code>.
        </p>
      </section>
    </div>
  );
}
