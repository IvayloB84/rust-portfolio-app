# REST & WebSocket API Reference (`/portfolio`)

## Authentication

| Method | Path | Body / Params | Description |
|---|---|---|---|
| `POST` | `/portfolio/api/auth/register` | `{ email, password, name? }` | Create user & set HTTP-only sliding-TTL session cookie (`SESSION_IDLE_TTL_SECS`). |
| `POST` | `/portfolio/api/auth/login` | `{ email, password }` | Authenticate & set HTTP-only sliding-TTL session cookie (auto-renewed on `2xx` requests). |
| `POST` | `/portfolio/api/auth/logout` | — | Clear session cookie. |
| `GET` | `/portfolio/api/auth/me` | — | Return `{ id, email, name }` or `401`. |
| `POST` | `/portfolio/api/auth/demo` | — | Start clean 1-click Live Demo sandbox session (`provider: "demo"`). |

| `POST` | `/portfolio/api/auth/demo/reset` | — | Load multi-asset sample positions & closed trades into Demo sandbox without deleting manual positions. |
| `POST` | `/portfolio/api/auth/demo/clear` | — | Delete Demo sample positions & sample closed trades while preserving manually added instruments. |
| `GET` | `/portfolio/api/portfolios` | — | List user portfolios (max 3 per registered user; 1 in Demo). |
| `POST` | `/portfolio/api/portfolios` | `{ name }` | Create a new named portfolio (enforces 3-portfolio limit). |
| `POST` | `/portfolio/api/import/holdings` | `{ rows, portfolio_id? }` | Bulk import Trading 212 (Invest/CFD), IBKR, or generic CSV holdings with duplicate detection. |
| `GET` | `/portfolio/api/export/csv` | `?base=NATIVE\|USD\|EUR` | Export open positions or closed trades to 2-decimal CSV. |
| `GET` | `/portfolio/api/auth/google` | — | Start Google OAuth2 login flow. |

## Portfolio, Orders & History

| Method | Path | Body / Params | Description |
|---|---|---|---|
| `GET` | `/portfolio/api/portfolio` | `?base=NATIVE\|USD\|EUR` | Returns holdings, live valuations, `near_sl`/`near_tp` flags, `total_unrealized_pnl`, and `total_realized_pnl`. |
| `POST` | `/portfolio/api/holdings` | `{ symbol, asset_type, side?, quantity, avg_buy_price, stop_loss?, take_profit?, currency }` | Creates `OPEN` market order or auto-detects `PENDING` limit/stop order if entry differs from live price. |
| `PUT` | `/portfolio/api/holdings/{id}` | `{ quantity, avg_buy_price, stop_loss?, take_profit? }` | Updates SL/TP levels on `OPEN` positions (size & entry locked), or all fields on `PENDING` orders. |
| `POST` | `/portfolio/api/holdings/{id}/close` | `{ exit_price? }` | Closes `OPEN` position at live/exit price and archives to `closed_trades`, or deletes `PENDING` order cleanly without archiving. |
| `DELETE` | `/portfolio/api/holdings/{id}` | — | Deletes holding without archiving to history. |
| `GET` | `/portfolio/api/trades` | `?base=EUR\|USD` | Lists closed trades with `realized_pnl` (native) and `converted_pnl` (user display currency). |
| `GET` | `/portfolio/api/search` | `?q=AAPL` | Symbol autocomplete across Yahoo Finance & static index/FX catalog. |
| `GET` | `/portfolio/api/history` | `?symbol=...&asset_type=...&range=1d` | OHLC candles (with `1d -> 5d -> 1mo` fallback), 52-week range, and 14-day ATR (pips for Forex). |
| `GET` | `/portfolio/api/equity` | `?range=5d\|1mo\|6mo\|1y&bench=^GSPC\|BTC-USD` | Historical portfolio performance time-series overlaid against S&P 500 or BTC-USD benchmark. |
| `GET` | `/portfolio/api/news` | `?symbol=...` | Multi-source Economic & Market News feed (`CNBC`, `FXStreet`, `MarketWatch`, `InvestingLive`, plus Yahoo Finance). |
| `WS` | `/portfolio/ws/prices` | Server pushes `Vec<PriceTick>` | Broadcasts live price ticks and triggers `process_symbol_triggers` on every update. |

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
  - Real-time 24/7 WebSocket ticker stream (`{pair}@ticker`) for USD and non-USD crypto pairs (`BTCUSDT`, `ETHUSDT`, `SOL-EUR`, `BTC-GBP`, etc.).
  - Real-time 24/7 WebSocket ticker stream (`{pair}@ticker`) for major Crypto pairs (`BTCUSDT`, `ETHUSDT`, `SOLUSDT`, etc.).

## Market Intelligence, Cash Ledger & Admin Keys

| Method | Path | Body / Params | Description |
|---|---|---|---|
| `GET` | `/portfolio/api/market-intel` | `?symbols=AAPL,USDJPY` | Return FMP/EODHD dividends, FMP earnings transcripts & targeted EET catalysts. |
| `GET` / `POST` | `/portfolio/api/cash` | `{ portfolio_id, entry_type, amount, currency, note }` | List or record `DEPOSIT`, `WITHDRAWAL`, `TRANSFER`, `DIVIDEND` & compute TWR %. |
| `POST` | `/portfolio/api/cash/{id}/reverse` | — | Record an immutable audit reversal entry for a cash ledger transaction. |
| `GET` / `PUT` | `/portfolio/api/admin/api-keys` | `{ finnhub_api_key?, fmp_api_key?, eodhd_api_key? }` | Admin-only masked status & AES-256-GCM encrypted SQLite `app_settings` storage. |

## Multi-Portfolio Isolation, Price Alerts, Swap Table, Account & Admin Governance (Dec 2026)

| Method | Path | Body / Params | Description |
|---|---|---|---|
| `GET` / `POST` / `DELETE` | `/portfolio/api/portfolios` (`/{id}`) | `{ name }` | Manage up to 3 isolated portfolios per account (`Main Portfolio`, etc.). |
| `GET` | `/portfolio/api/trades` | `?base=EUR\|USD&portfolio_id=ID` | Portfolio-isolated closed trades (`CAST(closed_at AS INTEGER)`) with converted P&L. |
| `GET` | `/portfolio/api/notifications` | `?portfolio_id=ID` | Portfolio-isolated order executions, SL/TP triggers & inter-portfolio transfer logs. |
| `POST` | `/portfolio/api/notifications/read` | — | Mark unread notifications as read. |
| `GET` / `POST` / `DELETE` | `/portfolio/api/alerts` (`/{id}`) | `{ symbol, asset_type, direction, target_price, note }` | Custom `ABOVE` / `BELOW` target price alerts evaluated on every live tick. |
| `GET` | `/portfolio/api/instrument` | `?symbol=AAPL` | Full company/ETP/FX/Crypto metadata, 5+5 historical returns, dividends & trading sessions. |
| `GET` / `POST` / `DELETE` | `/portfolio/api/swap-table/*` | PDF multipart upload | Weekly XTB Swap Points Table PDF parser & live swap schedule lookup. |
| `GET` / `DELETE` | `/portfolio/api/account` | — | Retrieve full account profile/sessions or permanently delete account. |
| `PUT` / `POST` | `/portfolio/api/account/profile`, `/password` | `{ name }`, `{ current_password, new_password }` | Update user profile or rotate Argon2id password. |
| `POST` | `/portfolio/api/admin/claim` | `{ claim_token }` | One-time startup claim token promotion to Root Owner (`is_admin = 1`). |

## Admin Telemetry & Analytics Endpoints (Dec 6, 2026)
- `GET /portfolio/api/admin/telemetry`: Admin-only cookieless, zero-IP 30-day usage analytics (registered users, 24h logins/views, 24-hour peak activity distribution, visited sections & sub-views, login methods, and Cloudflare/timezone country & city breakdown).
- `POST /portfolio/api/telemetry/page`: First-party section/sub-view beacon (`Hub`, `Trade`, `Analytics`, `Pulse`, `Docs`, `Settings`, `Cash Ledger`, `Instrument Chart`).
- `PUT /portfolio/api/admin/api-keys`: Supports encrypted storage of `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` alongside market data keys (`FINNHUB_API_KEY`, `FMP_API_KEY`, `EODHD_API_KEY`).
- `GET /portfolio/api/portfolio`: Broker-accurate `SHORT` equity valuation (`Cost Basis + Unrealized P&L`) and dedicated `#analytics-view` workspace (`P&L Contribution`, `30D Position Correlation Matrix`, `Risk Attribution`, and `S&P 500 / BTC Benchmark Curve`).

## Analytics Global Market Scope, Demo Stop-Out & Telemetry Hardening (Dec 7, 2026)
- `PUT /portfolio/api/account/profile`: Allows Live Demo sessions (`provider == "demo"`) to update `stopout_strategy` (`FIFO`, `LARGEST_MARGIN`, `LARGEST_LOSS`) for interactive margin liquidation testing while keeping profile identity locked.
- `POST /portfolio/api/auth/demo`: Records cookieless `LOGIN` (`demo`) telemetry in `admin_telemetry_events` (excluding `x-ui-smoke` automated test probes) and initializes `admin_telemetry_events` on SQLite startup.
- **Analytics `My Analytics` | `Global Market` & Responsive UI (`crates/server/src/app.js`, `styles.css`, `index.html`):** Added global market benchmark mode (`S&P 500`, `Nasdaq 100`, `Nvidia`, `Bitcoin`, `Gold`, `EUR / USD`, `USD / JPY`) with dynamic macro KPIs, site-matched `.pos`/`.neg` order preview pills, drawer `−`/`+` steppers with dirty-state `Save Changes` lock, Dark Theme `Set alarm` modal, and iPhone/Tablet responsive top bar (`Margin Level` desktop / two-row mobile `ML` header).

## Direct Broker Read-Only API Sync, Leveraged Margin & Global Chart Resolution (Dec 8, 2026)
- `GET /portfolio/api/broker-sync` / `POST /portfolio/api/broker-sync/connect` / `POST /portfolio/api/broker-sync/{id}/sync` / `DELETE /portfolio/api/broker-sync/{id}`: Read-only broker connectors (**Trading 212**, **Binance Spot**, **IBKR Flex**) with AES-256-GCM encrypted credentials, 60-second background auto-sync, read-only broker portfolio creation (`mode: "broker_sync"`), and 1-click `Sync Now` banner.
- `GET /portfolio/api/portfolio`: Leveraged margin valuation (`1:30` Forex, `1:20` Indices, `1:1` Stocks/Crypto) across both Live and Demo (`$50,000 USD` initial capital) accounts so `Portfolio Value = Invested + Cash` and `Cost Basis = Used Margin` reconcile identically.
- `GET /portfolio/api/history`: Supports `&name=` instrument title fallback alongside Yahoo Finance `/v1/finance/search` + exchange suffix resolution (`.L`, `.DE`, `.AS`, `.PA`, `.MI`, `.SW`) to load candlestick charts for Cboe DXE / European leveraged ETPs (`ELONM`, etc.) while preserving exchange badges (`DXE | Stock`).

- `GET /portfolio/api/history` & `GET /portfolio/api/instrument`: Accept optional `&currency=EUR|GBP|CHF` alongside `&name=` so `resolve_ccy_ticker` resolves multi-listed European ETPs (`ELONM` -> `ELONM.DE`) in the holding's native currency.
- `POST /portfolio/api/alerts` & `GET /portfolio/api/alerts` / `GET /portfolio/api/notifications` / `GET /portfolio/api/trades` (Dec 9, 2026): Accept and scope by `portfolio_id` (defaulting to the user's primary portfolio when omitted) to isolate read-only broker portfolios from Live/Demo state.
- `GET /portfolio/api/instrument` & `GET /portfolio/api/history` (Dec 9, 2026): Hydrate Trading 212 exchange venue metadata (`Borsa Italiana`, `Xetra`, `LSE`) and `t212_daily_ref` CET previous-close values for EUR-denominated leveraged ETPs.
- `POST /portfolio/api/alerts` & `GET /portfolio/api/alerts` / `GET /portfolio/api/notifications` / `GET /portfolio/api/trades` (Dec 9, 2026): Accept and scope by `portfolio_id` (defaulting to the user's primary portfolio when omitted) to isolate read-only broker portfolios from Live/Demo state.
- `GET /portfolio/api/instrument` & `GET /portfolio/api/history` (Dec 9, 2026): Hydrate Trading 212 exchange venue metadata (`Borsa Italiana`, `Xetra`, `LSE`) and `t212_daily_ref` CET previous-close values for EUR-denominated leveraged ETPs.

## Trading Journal & Account Ledger Rules (Dec 11, 2026)
- `GET /portfolio/api/notes` / `POST /portfolio/api/notes` / `PUT /portfolio/api/notes/{id}` / `DELETE /portfolio/api/notes/{id}` / `POST /portfolio/api/notes/migrate-demo`: Persistent rich-text Trading Journal (`user_notes`) enabled for registered accounts, featuring side-by-side Split View, 1-tap Pulse & closed-trade capture buttons, unsaved-changes close guard, 5,000-line per-note cap, and `.md`/`.txt`/`.doc`/`.pdf` download.
- `PUT /portfolio/api/account/profile` & `POST /portfolio/api/cash`: Enforces `margin_type` (`CROSS` vs `ISOLATED` 50% stop-out), `stopout_strategy`, `dividend_rule` (`AUTO_CASH` vs `DRIP` fractional reinvestment), and `fx_fee_bps` cross-currency transfer spread fees.

## Open Visitor Hub, Public Market Movers & Edge-to-Edge Habitat (Dec 13, 2026)
- `GET /portfolio/api/market-movers`: Public 5-minute cached Yahoo Finance screener endpoint (`day_gainers` + `day_losers`) powering **Daily Movers** on the open visitor Hub.
- `GET /portfolio/api/market-intel`: Public read-only access for unauthenticated visitor **Hub** (`Global Dividends & Catalysts` and `Interviews & Market Headlines`).
- **Open Visitor Mode & Edge-to-Edge Habitat (`crates/server/src/index.html`, `styles.css`, `app.js`):** Removes the entry login wall so visitors land directly in the full-width edge-to-edge **Hub** and **Global Market Analytics** (with 2-line `Global Basket` vs. `Benchmark` curve, 5-major FX spot rates, and blurred live preview behind `My Analytics`), relocates `Margin Level` and `Cash & Ledger` to the **Trade** workspace bar, and triggers the closeable `#auth-screen` modal when visitors access **Trade**, **Journal**, **Alerts**, or **Favorites**.
- **Demo Hub & Pulse Ribbon**: Parallelizes `/portfolio/api/market-movers` and `/portfolio/api/news` with client-side caching for immediate `TOP CATALYST` ribbon rendering.
- **Hub Dividend Resolution**: Uses lightweight `/portfolio/api/instrument` essentials per portfolio holding first and defers global dividend benchmarks to keep browser connection pools free for **Pulse**.
- **Session Keep-Alive, EU/US Market Hours & Equity Ledger Hardening (Dec 15, 2026):** Renews HTTP-only session cookies on authenticated requests, validates US class tickers (`BRK.B`) and European exchange hours (`08:00–16:30 UTC`) on order closes, prevents equity double-counting, and enforces open + pending margin in Buying Power.


### Popular Articles & Telemetry (Free)
- `GET /portfolio/api/popular-articles` — Returns the deduplicated Top 10 most-read articles over the last 30 days (`title`, `publisher`, `summary`, `thumb`, `url`, `time`, `pub_date`) without exposing internal view counts.
- `POST /portfolio/api/popular-articles/meta` — Persists article metadata (`title`, `publisher`, `summary`, `thumb`, `url`, `time`, `pub_date`) when a user opens the 1-Click Article Reader Modal.
- `GET /portfolio/api/admin/telemetry` — Returns 30-day admin telemetry including `by_page`, `by_articles` (Top 10 read articles with counts), `by_hour`, `by_auth`, and `by_geo`.

## Completed on 2026-12-19 — Institutional `4px` Terminal UI, Wall Drawers & Live Demo Parity (`a496ab6`)
- **Live Demo Sandbox & Market Resilience:** Seeded all 8 multi-asset positions (`AAPL`, `NVDA`, `MSFT`, `AMZN`, `EURUSD`, `USDJPY`, `XAUUSD`, `BTC-USD`) with live dynamic pricing, weekend `ALTSYMBOL` commodity/index quote support (`crates/server/src/main.rs`), and clean logout/onboarding guards.
- **Unified Navigation & Wall Drawers (`#user-wall-drawer`, `#pulse-wall-drawer`, `#all-markets-drawer`):**
  - Replaced legacy desktop `#user-dd` dropdown with the right-docked `#user-wall-drawer` across desktop, tablet, and mobile.
  - Added top-left `All` markets drawer trigger, single-row mobile top bar (`PT` + `All` + search + user controls), and 2-row mobile nav bar (`Pulse`, `Analytics`, `Trade`, circular `36x36` `J` Journal button).
- **Trade Desk `4px` Hairline Terminal Grid & Single Portfolio Overview:**
  - Moved `Portfolio Overview` (`#existing-portfolios-top`) cleanly into `Trade` (`#dashboard-main`) as the single portfolio switcher/creator, unified `Account & Margin` + `4 KPI` strip into a sharp `4px` hairline grid, and auto-hid the mobile floating `Account Balance` card near `#site-footer` so the Risk Disclosure is always visible.
- **Hub, Analytics & Journal Polish:**
  - Defaulted Hub **Daily Movers & Currency Exposure** to `My Movers` when logged in (and `Global Movers` when logged out), raised mobile/tablet list rows from `3 -> 5`, and made Hub/Pulse sliders `+1/3` taller with a direct `mask-image` dark-theme bottom fade.
  - Made **Analytics** panels borderless full-width on the page canvas, flattened `Performance & Risk Attribution` into a transparent `2x3` `4px` hairline grid, cached `Global Market Basket Mix` (`10m` TTL), aligned mobile `[My Analytics | Global Market] <-> [← Back to Trade]` on a single row, and wrapped the full **Journal** toolbar on desktop.
- **Verification & Isolation:** Verified **7/7 Rust unit tests**, **0 PRO-only code markers**, and isolated port `:8088` smoke boot with `PORTFOLIO_DB_PATH` (`main` & `fix/free-charts-commodities-hub` @ `a496ab6`).

## Standalone Live Order Book Endpoint (2026-12-21)
* `GET /portfolio/api/order-book?symbol=...&asset_type=...` — Returns `10` bid/ask depth levels, live spread, 24h volume & `12M` (`1Y`) monthly volume bars.

