# Architecture Overview (`IvayloB84/rust-portfolio-app`)

## System Topology
- **`crates/portfolio-core`**: Pure Rust financial math & order trigger engine exported with `#[uniffi::export]` so identical rules run on the backend server and native iOS/Android clients.
- **`crates/server` (`rust-portfolio-app`)**: Axum 0.8 HTTP/WebSocket service backed by SQLite (WAL mode) and deployed via GitHub Actions + ArgoCD to k3s (`0.0.0.0:8083`, `Cache-Control: no-store` on HTML).
- **Session Security**: Sliding idle TTL (`SESSION_IDLE_TTL_SECS`) via `HttpOnly; SameSite=Lax` cookie (`portfolio_session`), auto-renewed on authenticated `2xx` responses.

## What Is Done
- **Auth & Sessions**: Argon2id Email/Password login & registration, Google OAuth2 login/account merge by email, sliding idle session renewal (`SESSION_IDLE_TTL_SECS`).
- **Live Market Feeds & Multi-Region Search**: Swissquote FX (3s), Binance Crypto WS, Finnhub US Stocks WS + Yahoo Finance live quote polling (`includePrePost=true`, accepting `REGULAR`/`LIVE`/`24/7`) for European/UK equities (`.DE`, `.F`, `.MI`, `.L`, `.PA`, `.AS`, `.SW`, `.MC`) and indices; automatic multi-region (`US`, `DE`, `GB`, `IT`, `FR`, `CH`) autocomplete search.
- **Order & Risk Engine**: `Long`/`Short`, `Pending`/`Open` (`$0.00` Market Value & Cost Basis while `Pending`), `SL`/`TP` auto-close, `10-pip` / `0.35%` near-trigger alerts; `OPEN` positions lock `quantity` & `avg_buy_price` (only `SL`/`TP` editable); cancelled `PENDING` orders delete cleanly without booking fake trades.
- **Mobile & Desktop SPA (`crates/server/src/index.html`)**: Grouped symbol rows (`×N`, weighted avg entry, `L / S` badge) with individual position selector & `Close All` / single-position sheet; sub-cent P&L precision; XTB-style slide-in chart (multi-day date labels, Candles/Line, 1:1 CTM crosshair); collapsible SL/TP & `+ New Position` drawer with `Long`/`Short` selector; uniform centered Account dropdown; full-screen Trade History & Market News slide-over windows, dismissible paginated Economic & Instrument News feeds (24 headlines, 6/page, 2-min auto-refresh), Forex `Volume` labels, truncated exact SL/TP cash projections, and mandatory 2-step Close/Cancel/Delete confirmation.

## What Is Not Done (Next Milestones)
1. **GitHub OAuth2**: Add `/portfolio/api/auth/github` and `/portfolio/api/auth/github/callback` with verified primary email lookup and account merge.
2. **Native Mobile Clients (UniFFI)**: Generate Kotlin (Android) and Swift (iOS) bindings from `crates/portfolio-core` and build native screens matching the mobile web UX.
3. **Permanent Named Tunnel & K3s ArgoCD Verification**: Cut over from ephemeral `trycloudflare.com` quick tunnels to the permanent Named Tunnel domain (`TUNNEL_TOKEN` in `.env`) and verify k3s/ArgoCD image sync.
4. **Broker & Tracker Portfolio Import (API Key + CSV)**: Add read-only API key connectors (Trading 212 `/api/v0/equity/portfolio`, Binance Spot, IBKR Flex) + CSV fallback with ticker normalization and idempotent sync.

## Multi-Broker & Trading 212 CSV Bulk Import (`POST /portfolio/api/import/holdings`)

- Supports **Trading 212 Invest** exports (aggregating buy/sell fills into net weighted-average positions), **Trading 212 CFD** exports (Long/Short, Forex, Crypto, Indices, Stop Loss & Take Profit), **Interactive Brokers (IBKR)** Flex exports, and generic CSV files.
- Includes an interactive inline-editable preview table, duplicate position skipping (`skip_duplicates: true`), immediate live price seeding, and portfolio asset-class filter tabs (`All`, `Stocks`, `Forex`, `Crypto`, `Indices`).

## Live Demo Sandbox & Registration Security (`POST /portfolio/api/auth/demo`)

- Provides a 1-click **Live Demo Sandbox** pre-seeded with multi-asset positions and historical trades, plus one-click sample reset (`POST /portfolio/api/auth/demo/reset`).
- Enforces password confirmation and complexity rules (`8+` characters with uppercase, lowercase, and numeric characters) on registration.

## TradingView-Inspired Portfolio Analytics & CSV Export

- **Portfolio Analytics Panel:** Interactive SVG Allocation Donut (Asset Class, Symbol, Currency), Top Gainer/Loser attribution, concentration %, total capital at risk to Stop-Loss, and Profit Factor.
- **Portfolio Equity Curve vs. Benchmark (`^GSPC`):** Reconstructed historical portfolio value & % return curve overlaid against `^GSPC` or `BTC-USD` over `1W`, `1M`, `6M`, and `1Y`.
- **CSV Portfolio & Trade History Export:** One-click CSV export of open holdings and closed trade history.
- **Full User Account & Settings Page:** Dedicated profile & preferences screen (account details, password change, default display currency & benchmark, linked OAuth providers, and CSV import/export hub).
- **Trailing 12M Dividend Yield & Payout:** `GET /portfolio/api/history` fetches trailing 12-month dividend distributions for stocks and surfaces `Div: X.XX% ($Y.YY/yr)` inside Box 3 on the Instrument Detail Page.

## Recent Updates (Nov 29, 2026)
- **Global Search & ETP Engine:** Dynamic cross-listed ticker & brand alias discovery, verified share-class badges, preferred stock filtering, duplicate ETP deduplication, and `GBp` → `GBP` (`£`) price normalization.
- **Light-First TradingView UI & Mobile Layout:** Light theme as default with sliding dot theme switch, unified brand-blue gradient, TradingView typography & tabular numbers, non-overlapping chart price pills, and edge-to-edge mobile instrument detail view.

### Latest Updates (Nov 30, 2026)
- **Non-USD Crypto Pairs & Macro News:** Full support for `SOL-EUR`, `BTC-GBP`, and non-USD crypto crosses alongside multi-source macro news (`CNBC`, `FXStreet`, `MarketWatch`, `InvestingLive`).
- **Portfolio Analytics & Responsive UI:** Edge-to-edge Equity Curve with `⤢ Bigger View` (`520px`), ` | ` separators, dedicated `Live Price` & `Status` columns, converted `EUR`/`USD` Forex `SL / TP` risk/reward boxes, high-contrast KPI cards, and tablet/landscape phone layouts.
- **Global Market Intelligence & Targeted Catalysts (`/portfolio/api/market-intel`)**: Live News, FMP/EODHD Dividends, FMP Earnings Call Transcripts, and per-instrument EET Catalyst Schedule with Forecast/Previous/Actual Δ% summary modals.
- **Cash Ledger & TWR (`/portfolio/api/cash`)**: Multi-currency deposits, withdrawals, inter-portfolio transfers, immutable audit reversals, and Time-Weighted Return (`TWR %`).
- **Encrypted Admin Settings & Auth**: AES-256-GCM encrypted runtime API keys (`FINNHUB_API_KEY`, `FMP_API_KEY`, `EODHD_API_KEY`), 6-digit email verification, and 5-slide visual landing showcase with Demo-to-Account migration.
- **Investor Intelligence Hub (`#create-portfolio-view`)**: 2-column registered-user landing hub featuring Global Market Pulse (`PTS`/`USD`/`%` units + 1-tap chart/trade), Portfolio Dividend & Catalyst Calendar, Daily Movers & Currency Exposure, and Interviews & Market Headlines.


## Latest Backup Checkpoint (`2026-12-02`)
- Snapshot ID: `xtb-swap-and-live-calendar-20261202` (`/home/$USER/backups/` + Cloudflare R2 `backups/2026/12/`)

## Automated QA & Verification
- Run `cargo test --workspace` and `python3 scripts/qa_e2e.py`  — full test matrix documented in `QA_TESTS.md` and `QA_TESTS.pdf`.

## Recent Platform Updates (Dec 6, 2026)
- `GET /portfolio/api/admin/telemetry`: Admin-only cookieless, zero-IP 30-day usage analytics (registered users, 24h logins/views, 24-hour peak activity distribution, visited sections & sub-views, login methods, and Cloudflare/timezone country & city breakdown).
- `POST /portfolio/api/telemetry/page`: First-party section/sub-view beacon (`Hub`, `Trade`, `Analytics`, `Pulse`, `Docs`, `Settings`, `Cash Ledger`, `Instrument Chart`).
- `PUT /portfolio/api/admin/api-keys`: Supports encrypted storage of `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` alongside market data keys (`FINNHUB_API_KEY`, `FMP_API_KEY`, `EODHD_API_KEY`).
- `GET /portfolio/api/portfolio`: Broker-accurate `SHORT` equity valuation (`Cost Basis + Unrealized P&L`) and dedicated `#analytics-view` workspace (`P&L Contribution`, `30D Position Correlation Matrix`, `Risk Attribution`, and `S&P 500 / BTC Benchmark Curve`).

## Recent Platform Updates (Dec 7, 2026)
- **Analytics `My Analytics` | `Global Market` & Mobile/Tablet Polish:** Added live Global Market benchmark analytics (`S&P 500`, `Nasdaq 100`, `Nvidia`, `Bitcoin`, `Gold`, `EUR / USD`, `USD / JPY`) with human-readable labels, macro attribution KPIs, and responsive mobile/tablet grid & correlation scrolling.
- **Order Ticket & Header Ergonomics:** Full-word `Commission`, 20s hover-pausing order breakdown in active user currency, site-matched `.pos`/`.neg` colors, drawer `−`/`+` steppers with dirty-state `Save Changes` lock, Dark Theme `Set alarm` modal, uniform `Hub | Trade | Analytics | Pulse` pills, and full `Margin Level` desktop / non-overlapping iPhone header.
- **Admin Telemetry & 23-Check Playwright Smoke Suite:** Added `admin_telemetry_events` startup migration + `demo` login tracking and expanded `scripts/ui_smoke.py` to 23 global checks.

## Dec 8, 2026 — Read-Only Broker Sync, Leveraged Margin & Global Chart Resolution
- Added AES-256-GCM encrypted Read-Only Broker API Sync (**Trading 212**, **Binance Spot**, **IBKR Flex**) inside **Account & Settings → Trading & Preferences** with 60s background auto-sync.
- Standardized leveraged margin valuation (`1:30` Forex, `1:20` Indices) across Live & Demo accounts, mobile comma-to-dot decimal entry, per-portfolio Hub & alert deduplication, newest-first news sorting, and instrument-name Yahoo Finance chart resolution.

- **Trading 212 Instrument Modal & Currency-Aware ETP Resolution (Dec 8, 2026):** Read-only Trading 212 portfolios display `BUY`/`SELL` labels, omit the simulated `SELL | BID · SPREAD · BUY | ASK` bar and order-queue notices, hide dividends/52W performance on leveraged/inverse ETPs, and pass `&currency=` to resolve European ETPs (`ELONM` -> `ELONM.DE`) in native currency.
- **Per-Portfolio Alerts Isolation, T212 Venue & Daily Reference, and 4-Decimal Chart Formatting (Dec 9, 2026):** Scoped alerts, notifications, and trade history by `portfolio_id`; resolved T212 exchange venues (`Borsa Italiana`) and `t212_daily_ref` CET previous closes in SQLite; standardized 4-decimal price formatting and separated Current Price / Buy Order chart lines.
- **Per-Portfolio Alerts Isolation, T212 Venue & Daily Reference, and 4-Decimal Chart Formatting (Dec 9, 2026):** Scoped alerts, notifications, and trade history by `portfolio_id`; resolved T212 exchange venues (`Borsa Italiana`) and `t212_daily_ref` CET previous closes in SQLite; standardized 4-decimal price formatting and separated Current Price / Buy Order chart lines.

## Trading Journal, Split View & Illustrated Cash Ledger Guide (Dec 12, 2026)
- **Trading Journal :** Top-bar `✎ Journal` (circular `J` on mobile/tablet), 1-tap circular `J` capture on Pulse cards and `✎ + Journal` on closed trades, side-by-side **Split View**, exact snapshot unsaved-changes close guard, persistent note storage.
- **How To & Trading Rules Redesign:** Responsive desktop TOC + mobile guide layout with browser-local timezone conversion and an illustrated **Deposit, Withdrawal & Transfer Ledger** guide (clarifying manual-only scope vs. read-only broker-synced accounts).

## Open Visitor Hub, Edge-to-Edge Habitat & Global Market Analytics (Dec 13, 2026)
- **Public Visitor Entry (`Hub` & `Global Market Analytics`):** Unauthenticated visitors open directly into the full-width edge-to-edge **Hub** (`Global Market Pulse`, `Global Dividends & Catalysts`, dynamic `Global Daily Movers`, `Interviews & Market Headlines`) and **Global Market Analytics** (`Basket Mix`, `5-Major FX Spot Rates`, `30D Return Contribution`, `Cross-Asset Correlation`, `2-Line Global Basket vs. Benchmark Curve`, plus a blurred interactive preview behind `My Analytics`).
- **Clean Top Header & Trade-Scoped Controls:** Moved `Margin Level` and `Cash & Ledger` out of the global top bar into the **Trade** workspace; visitors see `Sign In` + `Create Account` pill buttons and trigger the closeable auth/demo modal when clicking **Trade**, **Journal**, **Alerts**, or **Favorites**.

## Open Visitor Habitat & Public Market Intelligence (v2026.12)

- **Public Entry (`/` & `/portfolio/`)**: Visitors land directly on the open **Hub** (`Portfolio Hub`) without a blocking login wall, with access to live **Global Market Pulse**, **Top Catalyst & Market Movers**, **Dividends & Economic Catalysts**, **Global Analytics**, and **Pulse**.
- **Visitor Hub Showcase & Context-Aware Auth Modal**: Guest visitors see a live visual Market Briefing and 4 interactive workspace highlights instead of empty `0.00` portfolio cards. Clicking **Trade**, **My Portfolio**, **Journal**, or **Sign In** opens a frosted-glass modal with a blurred live portfolio preview tailored to the clicked section.
- **Pulse Hero Catalyst Slider & Market Movers Ribbon**: Ranks top macro, earnings, and high-mover stories with article photography alongside a `01`–`05` interactive catalyst rail and a scrollable `.fx-rib-bar` Market Movers pill strip that opens clean instrument charts (`__pulse_`).
- **Tiered Access (Public Visitor vs. Signed-In Member)**:
  - **Public Visitor**: Hub discovery, clean instrument charts, Global Analytics (`GET /portfolio/api/analytics/global`), live news (`GET /portfolio/api/news`), market intel (`GET /portfolio/api/market-intel`), and public movers (`GET /portfolio/api/market-movers`).
  - **Registered Member**: Personal multi-asset portfolios, cross-currency cash & execution ledger, personal risk attribution, personal Trading Journal notes, and price alerts.

- **Hub, Pulse & Mobile UX Polish**: Added full-headline hover tooltips on `TOP CATALYST`, interactive mover pills opening clean `__pulse_` instrument charts, unified centered `See more` / `Show less` buttons across Hub cards, single-line top navigation bar on tablet/mobile, and structured left-aligned Analytics grids.

### Demo Hub & Top Navigation Polish (Dec 13, 2026)
- Added hover tooltips (`data-tip`) across top navigation tabs (**Hub**, **Trade**, **Analytics**, **Pulse**, **Journal**) with unified Light/Dark theme styling.
- Streamlined Demo Hub by hiding the guest showcase and multi-portfolio switcher in Demo mode, moving **↻ Reset Demo Content** into the Account menu, and resolving Demo holdings dividends (`AAPL`, `ASML.AS`, `NVDA`).
- **Hub Dividends & Pulse Performance**: Cut Hub dividend HTTP fanout from 45 requests down to 3 lightweight `/portfolio/api/instrument` calls with in-flight deduplication, displaying live yields and quarterly payouts for all dividend holdings (`AAPL`, `NVDA`, `ASML.AS`) without blocking Pulse.

### Institutional Terminal Navigation, R:R Presets & Session/Session-Hours Hardening (Dec 15, 2026)
- Added flat terminal navigation with Pulse regional/sector mega-menu, `Ctrl+K` global live search, institutional footer with Admin CMS, `1:1`/`1:2`/`1:3` Risk:Reward order presets, sliding session keep-alive, and US class-share + European (`08:00–16:30 UTC`) exchange session close validation.


## Investor Hub & Pulse Newsroom (Free)
- **Daily Movers & FX Exposure (`My Movers` | `Global`):** Switch seamlessly between personal portfolio movers/currency legs and global market movers + 10 spot FX benchmarks.
- **1-Click Article Reader & Top 10 Most Read:** Click any hero slide on Hub or Pulse to read the summary and open the publisher source in 1 click, or browse **Pulse → Top 10 Most Read** (and the top mega-menu).
- **Mobile & Tablet Layout:** On viewports `<= 860px`, hero sliders prioritize crisp headlines and metadata while the Hub `TOP CATALYST` ribbon scrolls horizontally on a single line.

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

## 2026-12-21 Public Community Edition Updates
* **Standalone Live Order Book (`10` Levels / `1Y` Volume):** `GET /portfolio/api/order-book`
* **Maintenance Policy:** Feature-complete public release; ongoing updates focus on bug fixes and visual polish.

