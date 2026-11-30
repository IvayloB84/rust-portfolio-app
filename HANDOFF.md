# AI Engineering Handoff — `rust-portfolio-app`

## 1. Repository & Stack
- **Repo:** `https://github.com/IvayloB84/rust-portfolio-app` (branch: `main`)
- **Workspace Crates:**
  - `crates/portfolio-core`: Pure Rust domain valuation, P&L, Forex pip/notional math, order triggers (`PENDING` -> `OPEN`, `SL`/`TP` execution), and `uniffi` exports.
  - `crates/server`: Single-binary `axum` + `sqlx` (SQLite WAL mode) web server (`crates/server/src/main.rs`) serving an embedded single-page frontend (`crates/server/src/index.html`).
- **Deployment & Backups:**
  - Local dev server: `./start.sh` (runs on `http://localhost:8083/portfolio`, logs to `server.log`).
  - Backups: `/home/theone/backups/backup-r2.sh` (backs up SQLite DB + source tarball locally and to Cloudflare R2).
  - Production CI/CD: GitHub Actions builds container image `ghcr.io/ivaylob84/rust-portfolio-app:latest`, deployed to `k3s` via ArgoCD.

## 2. Coding & Workflow Rules (Must Follow)
- **Step-by-step incremental changes:** Build, compile (`cargo fmt && cargo clippy --workspace -- -D warnings && cargo build -p rust-portfolio-server`), restart (`./start.sh`), and verify one feature at a time.
- **Compact code blocks:** Keep terminal snippets short and self-contained (split larger edits into 2–3 small boxes).
- **Do NOT push to GitHub on every small change:** Wait until several updates are tested and the user explicitly asks to push (`git push origin HEAD && git push origin HEAD:main`).
- **Standardized UI Typography & Responsive Layout:**
  - Use CSS variables `--font-sans`, `--fs-xs` (`0.72rem`), `--fs-sm` (`0.8rem`), `--fs-base` (`0.9rem`), `--fs-lg` (`1.15rem`), `--fs-xl` (`1.45rem`) and `font-variant-numeric: tabular-nums`.
  - Always verify both desktop and mobile (`<= 680px`, iPhone 15) viewports, including responsive SVG `viewBox` sizing.

## 3. Recently Completed Features
- **Live Market Data & Order Execution:** Real-time WebSockets (`/portfolio/ws/prices`), Stocks, Forex (`0.01` lot micro-lots, `100,000` units/lot), Crypto, and Caret Indices (`^VIX`, `^GSPC`).
- **Directional SL/TP Validation:** Enforces `SL < Entry < TP` for `LONG` and `TP < Entry < SL` for `SHORT` across Add, Modify, `+ New Position`, and Bulk CSV Import (`Trading 212` / `IBKR` / generic).
- **Interactive SVG Charts:** Candlesticks/Line/Area, XTB-style inline `BUY`/`SELL` & `SL`/`TP` cash flags, translucent right-axis price tags, out-of-range auto-stretch, and trailing 12M Dividend Yield (`Div: X.XX% ($Y.YY/yr)`) on dividend stocks.
- **Portfolio Analytics & CSV Export:** Interactive SVG Allocation Donut (`Asset Class`, `Symbol`, `Currency`), Risk & Attribution KPIs (`Top Gainer`, `Top Drawdown`, `Max Concentration %`, `Capital at Risk to SL`), Equity Curve vs. Benchmark (`^GSPC` / `BTC-USD`), and 2-decimal CSV exports for open positions and closed trades.

- **3-Step Live Demo & Multi-Portfolio Hub:** Clean 3-option Portfolios landing hub (`Import CSV` locked in Demo, `Add Instruments Manually`, `Add/Reset Demo Content`), non-destructive sample data (`is_demo_sample`), UTC Forex weekend market-hours detection (`MKT CLOSED`), full-width responsive UI with circular initial avatar, and state persistence across browser refresh.

- **Global Multi-Exchange Search & Leveraged ETP Discovery (`crates/server/src/main.rs`):** Dynamic Wikipedia brand/alias extraction, cross-listed ticker root discovery, verified `CLASS A`/`B`/`C` badges, preferred/depositary filtering, cross-company prefix guard, duplicate same-exchange/currency ETP deduplication, and `GBp` (pence) → `GBP` (`£`) normalization.
- **Light-First Theme, TradingView Typography & Mobile UI Polish (`crates/server/src/index.html`):** Light Mode as platform default with TradingView-style sliding dot switch, unified brand-blue gradient (`#0284c7` → `#2563eb`), TradingView font stack & tabular numbers, solid non-overlapping chart price tags with Y-collision avoidance, emoji-free modern UI, single-row mobile `#portfolio-bar`, and edge-to-edge mobile Instrument Detail sheet.
- **Global Currency Code Standardization & Bracket-Free `+/-` UI (`crates/server/src/main.rs` & `crates/server/src/index.html`):**
  - Unified all 4 KPI cards (`Portfolio Value`, `Cost Basis`, `Unrealized Gain` with `Last day` money & `%`, and `Realized Gain` with `Total dividends`), holdings table (2-line stacked `Unrealized P&L`), Portfolio Analytics, Instrument Detail stats, Forex multi-position cards, chart flags, and Trade History to use small uppercase currency codes (`USD`, `EUR`, `GBP`, `CHF`, `JPY`) and bracket-free `+/-` signs.
  - Added `★ Favorites` filter tab before `All` on the dashboard list, `☆ Favorite` / `★ Favorited` toggle and true full-screen `⛶ Full View` mode on the Instrument Detail page, responsive auto-fit text scaling for detail stat boxes, preserved trailing decimals (`159.250`) on Forex inputs, `#F7F7F7` chart background with `#22C55E` (up) / `#EF243C` (down) palette, `5d` intraday window for `1m` Forex candles with `▲`/`▼` out-of-range SL/TP edge badges, Light Theme fixes for Trading History, Analytics Donut, Forex active position selection, and `4h` X-axis dates, plus clickable instrument header (`▾`) opening **Official Listings & Related ETPs** with 1-tap Add to Portfolio.
- **Non-USD Crypto Crosses, Macro News & Dashboard/Responsive Polish (`crates/server/src/main.rs` & `crates/server/src/index.html` — Nov 30, 2026):**
  - Enabled non-USD crypto crosses (`SOL-EUR`, `BTC-GBP`, etc.) across symbol validation, spot quote fetching, and live price streaming.
  - Upgraded Economic & Market News feed (`CNBC`, `FXStreet`, `MarketWatch`, `InvestingLive`) and cleaned up leftover news placeholders on the Instrument Detail view.
  - Standardized `" | "` separators across analytics, KPI cards, and mobile rows; aligned Allocation Breakdown symbol rows cleanly; stretched Equity Curve chart full-width (`305px` standard / `520px` `⤢ Bigger View` toggle) with auto-resize on rotation.
  - Split Investments table into dedicated `Live Price` and `Status` columns with uniform single-line row heights and auto-fit width (no horizontal scroll), high-contrast KPI card labels with green/red `+/-` sub-values, active `EUR`/`USD` currency conversion on Forex `SL / TP` risk/reward boxes, equal-height non-overlapping mobile `Positions & Orders` cards, and tablet/landscape phone responsive layouts with spaced instrument tabs.

## 4. Current To-Do Roadmap (`project_state.csv` & `TODO.md`)
0. **Frontend Modularization & GitHub Release (Tomorrow Morning's First Task):**
   - Split inline `<style>` and `<script>` out of `crates/server/src/index.html` into standalone static assets (`styles.css` & `app.js`) served cleanly by Axum with cache-busting versioning, then commit and push all accumulated changes to GitHub (`main`).
1. **Rust Search Engine & Finnhub Integration Upgrades:**
   - Add local SQLite / in-memory TTL caching for `/portfolio/api/search` queries for sub-10ms repeat lookups and reduced upstream rate-limit exposure.
   - Integrate Finnhub REST symbol search (`GET /api/v1/search?q={term}&token={FINNHUB_API_KEY}`) alongside Yahoo Finance `/v1/finance/search` for faster, broader global exchange and ETP coverage.
   - Expand built-in ticker aliases and multi-exchange ISIN/underlying matching for leveraged ETPs (`3NVD`, `NVDL`, `NVDS`, etc.).
2. **Full User Account & Settings Page + Delete User Account:** Dedicated slide-over/page with profile info, password change, default display currency & benchmark preferences, active session/OAuth management, CSV hub, and **Delete User Account** with explicit confirmation modal (wiping user, sessions, portfolios, holdings, and trade history).
3. **GitHub OAuth2 Login:** Add `/portfolio/api/auth/github` alongside Google OAuth2 and email/password auth.
4. **Cash Balance & Deposit / Withdrawal Ledger (TWR):** Track uninvested cash (`EUR`/`USD`), deposits/withdrawals, and Time-Weighted Return (`TWR %`).
5. **Native Mobile UniFFI Bindings (Swift / Kotlin):** Generate Swift and Kotlin bindings from `portfolio-core`.

## 5. External Market Data Providers (Upstream APIs)
- **Yahoo Finance (`query1.finance.yahoo.com` & `query2.finance.yahoo.com`):**
  - Search & Popularity Ranking: `GET /v1/finance/search?q={term}&region={US|GB|DE|...}&quotesCount=12&newsCount=0` (uses native `score` field for popularity sorting).
  - Live Quotes & Historical OHLCV Candles: `GET /v8/finance/chart/{symbol}?interval={1m..1d}&range={1d..1y}` (Stocks, ETFs, Leveraged ETPs, Indices, Crypto `-USD`, and FX fallback).
  - Market & Symbol News: `GET /v1/finance/search?q={symbol}&quotesCount=0&newsCount=12`.
- **Finnhub (`finnhub.io` & `wss://ws.finnhub.io` — configured via `FINNHUB_API_KEY` in `.env`):**
  - Real-time US/global equity WebSocket ticks (`{"type":"subscribe","symbol":"..."}`) and REST global symbol search (`GET /api/v1/search?q={term}&token={FINNHUB_API_KEY}`).
- **Swissquote Live Forex Feed (`forex-data-feed.swissquote.com`):**
  - Sub-second BBO bid/ask quotes for all major/minor/exotic FX pairs (`GET /public-quotes/bboquotes/instrument/{BASE}/{QUOTE}`), paired with global FX weekend market-hours detection (`Fri 22:00 UTC` – `Sun 22:00 UTC`).
- **Binance Public Spot Stream (`wss://stream.binance.com:9443`):**
  - Real-time 24/7 WebSocket ticker stream (`{pair}@ticker`) for major Crypto pairs (`BTCUSDT`, `ETHUSDT`, `SOLUSDT`, etc.).
