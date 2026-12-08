# Next.js market dashboard

A small Next.js starter that renders a cross-asset market dashboard from the [TickerLayer](https://tickerlayer.com) REST API: a market status strip, a watchlist of snapshots (stocks, ETFs, indices, forex, crypto, metals and bonds) and a page per symbol with a chart of daily closes. It uses the App Router and React Server Components, so the API key stays on the server and the browser receives plain HTML. There is no UI kit, chart library or CSS framework: the styles are plain CSS, the chart is SVG, and the only runtime dependencies are `next`, `react` and `react-dom`.

![Screenshot](./public/screenshot.png)

## Deploy

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2FTickerLayer%2Fnextjs-market-dashboard&env=TICKERLAYER_API_KEY&envDescription=Your%20TickerLayer%20API%20key&envLink=https%3A%2F%2Ftickerlayer.com%2Fsignup&project-name=market-dashboard&repository-name=market-dashboard)

Vercel asks for `TICKERLAYER_API_KEY` while it imports the project. You can create a free key at [tickerlayer.com/signup](https://tickerlayer.com/signup).

## Run locally

Requires Node.js 20.9 or later.

```bash
git clone https://github.com/TickerLayer/nextjs-market-dashboard.git
cd nextjs-market-dashboard
npm install
cp .env.example .env.local   # then set TICKERLAYER_API_KEY in .env.local
npm run dev
```

Open http://localhost:3000. Without a key, every page shows a setup panel instead of data and no API calls are made.

`npm run build && npm start` runs the production build.

## How it fits together

| Path | What it does |
| --- | --- |
| `lib/tickerlayer.ts` | Typed fetch wrapper: `x-api-key` header, 8 second timeout, Next.js data cache, readable errors for 401, 403, 404 and 429 |
| `lib/watchlist.ts` | The symbols on the home page |
| `app/page.tsx` | Home: market status and the watchlist grid, regenerated at most once every 60 seconds (ISR) |
| `app/symbol/[asset]/[symbol]/page.tsx` | Symbol page: snapshot, bid and ask, and daily closes for `?range=1M`, `6M`, `1Y` or `5Y` |
| `components/PriceChart.tsx` | The chart, rendered on the server as SVG with no client JavaScript |
| `app/layout.tsx` | Header, footer, and the setup panel when the key is missing |

The key is read from `process.env.TICKERLAYER_API_KEY` in server code only. Do not rename it with a `NEXT_PUBLIC_` prefix: that would ship it to the browser.

## Change the watchlist

Edit the array in `lib/watchlist.ts`:

```ts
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
```

`asset` picks the REST route and `label` is optional. Symbol pages exist only for entries in this list, so a crawler following made-up URLs cannot spend your API calls. Browse the available symbols at [tickerlayer.com/symbols](https://tickerlayer.com/symbols).

If a symbol is not covered by your key, its card says so ("Not included in your plan") and the rest of the page renders normally.

## Symbol format

| Asset class | `asset` | Example | Snapshot request |
| --- | --- | --- | --- |
| Stocks | `stocks` | `US:KO`, `US:JPM` | `GET /stocks/snapshot/US%3AKO` |
| ETFs | `etfs` | `SPY` | `GET /etfs/snapshot/SPY` |
| Indices | `indices` | `US500` | `GET /indices/snapshot/US500` |
| Forex | `forex` | `EURUSD` | `GET /forex/snapshot/EURUSD` |
| Crypto | `crypto` | `BTCUSD` | `GET /crypto/snapshot/BTCUSD` |
| Commodities and metals | `commodities` | `XAUUSD` | `GET /commodities/snapshot/XAUUSD` |
| Perpetual futures | `perpetuals` | `BTCUSDT` | `GET /perpetuals/snapshot/BTCUSDT` |
| Bonds | `bonds` | `US:10Y` | `GET /bond/snapshot/US%3A10Y` |

- Stocks use `COUNTRY:TICKER`. A `:` in a symbol is URL-encoded in the path (`US%3AKO`).
- Daily closes come from `GET /{asset}/agg/{symbol}/1/day/{from}/{to}?sort=asc&limit=5000`, with dates as `YYYY-MM-DD` in UTC.
- Perpetuals can have no last trade yet; the dashboard then shows the mark price.
- Bonds return a yield in percent. There is no bars route for bonds, so their page shows the snapshot only.

## API call budget

The Free plan includes 3,000 REST calls per 30 days and 10 requests per second, without WebSocket access. This dashboard only calls the API when someone opens a page whose cached data is older than its window, so an idle deployment makes no calls.

| What | Calls |
| --- | --- |
| Home page `/` | 1 market status call + 1 snapshot call per watchlist symbol, at most once every 60 seconds (ISR). 9 with the default watchlist |
| Symbol page | 1 snapshot call (reused for 60 seconds) + 1 daily bars call per range (reused for 5 minutes). Bonds: the snapshot only |
| `next build` | 9, because the home page is prerendered at build time |

Free plan math with the default watchlist:

- 3,000 calls over 30 days is 100 calls a day, or about 11 home page refreshes a day at 9 calls each.
- Opening the dashboard a few times a day fits comfortably.
- A page that gets traffic all day refreshes at most once a minute: 9 calls a minute, 540 an hour. That would use the month's calls in about 5.5 hours.

For a public or always-open dashboard, raise the windows or use a paid plan. The page refreshes as often as its shortest window, so change these together:

- `export const revalidate` in `app/page.tsx`
- `QUOTE_REVALIDATE_SECONDS` and `BARS_REVALIDATE_SECONDS` in `lib/tickerlayer.ts`

At 7,800 seconds (2 hours 10 minutes) the home page refreshes about 11 times a day even under constant traffic, which keeps the home page alone within the Free plan with the default watchlist.

Search engines are asked not to index the dashboard (`robots` in `app/layout.tsx`), since every crawl of a page spends calls from your quota. Remove that line if you want it indexed.

On a cold render, snapshot calls start eight per second, so a longer watchlist stays under the 10 requests per second limit.

## Errors

| Status | Shown as |
| --- | --- |
| 401 | The API key was not accepted. Check TICKERLAYER_API_KEY. |
| 403 | Not included in your plan. |
| 404 | Symbol not found. |
| 429 | Rate limit reached. Try again in a minute. |

For a 403, the symbol page also shows the explanation the API returns. Timeouts and other failures show "Data is unavailable right now." Failed calls are logged on the server with the status and path, never the key.

## Links

- API reference: [tickerlayer.com/docs](https://tickerlayer.com/docs)
- Symbol directory: [tickerlayer.com/symbols](https://tickerlayer.com/symbols)
- Get a key: [tickerlayer.com/signup](https://tickerlayer.com/signup)

## License

MIT. See [LICENSE](./LICENSE).
