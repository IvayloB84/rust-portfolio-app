# Automated QA & Test Suite Documentation

## 1. Overview & Execution
All test suites run automatically during build and deployment:
- **Backend Rust Unit & Integration Tests (`cargo test --workspace`)**: 6 suites running against an isolated in-memory SQLite database and Axum router.
- **Live Server End-to-End QA (`python3 scripts/qa_e2e.py`)**: 13 suites executed automatically on every server boot against the local server with automatic database cleanup.

## 2. Rust Unit & Integration Suites (`crates/server/src/main.rs`)
1. **`tests::test_health_endpoint`**: Verifies `/portfolio/health` returns HTTP `200 OK` and valid readiness payload.
2. **`tests::test_add_and_fetch_portfolio`**: Validates creating positions, fetching portfolio snapshots, and JSON serialization.
3. **`ledger_qa_tests::portfolio_qa_long_short_and_fx_calculations`**: Audits Long/Short unrealized P&L, USD-quoted FX conversion (`USDJPY`), and multi-currency aggregation.
4. **`ledger_qa_tests::ledger_qa_validation_transfer_and_reversal`**: Enforces positive ledger amounts, atomic inter-portfolio transfers, and entry reversals.
5. **`ledger_qa_tests::instrument_metrics_qa_fx_swap_dividend_and_volatility`**: Verifies daily overnight swap accrual (including 3× Wednesday rollover), dividend yield estimates, and volatility metrics.
6. **`tests::multi_portfolio_isolation_transfers_and_closed_trades_qa`**: Verifies strict per-portfolio isolation, cumulative $50,000 USD deposit cap, transfer notifications, single-lot close isolation, and 24/7 server-side Margin Call (`<= 100%`) & Stop-Out (`<= 50%`) FIFO/Largest-Loss liquidation.

## 3. End-to-End Live Server Suites (`scripts/qa_e2e.py`)
1. **Suite 1 — Frontend Contract & Live Binary Freshness**: Confirms required DOM IDs (`#cash-bal`, `#trade-bp-bar`, `#an-donut`), two-click safety guards, and embedded `app.js` parity.
2. **Suite 2 — Email Registration & Profile Persistence**: Registers test user, updates `stopout_strategy = FIFO`, and creates isolated portfolios.
3. **Suite 3 — Google OAuth Session & Multi-Portfolio Ledger**: Validates OAuth user sessions and multi-portfolio cash deposits.
4. **Suite 4 — $50,000 USD Deposit Cap & Cross-Currency Transfers**: Enforces cumulative $50k deposit limit, EUR conversion on cross-portfolio transfers, and isolated Sent/Received notifications.
5. **Suite 5 — Multi-Asset Directional SL/TP & Margin Guards**: Validates live quotes and directional SL/TP rules across `AAPL` (Stock), `USDJPY` (Forex), `^GSPC` (Index), and `SOL-USD` (Crypto), plus overspend rejection.
6. **Suite 6 — Separate Same-Symbol Order Rows & Closed Trades Archive**: Confirms multiple orders on the same ticker remain distinct rows and single-lot closes archive solely under the active portfolio.
7. **Suite 7 — Custom Price Alerts CRUD**: Creates, lists, and deletes target price alerts via `/portfolio/api/alerts`.
8. **Suite 8 — CSV Bulk Import & Demo Sandbox Isolation**: Tests CSV holdings import with duplicate skipping and enforces HTTP `403` withdrawal blocks on Demo accounts.
9. **Suite 9 — Legacy Pre-Ledger Cash Preservation**: Ensures accounts created prior to cash-ledger migration retain post-ledger deposits without double-counting historical holdings.

## 4. Headless Playwright UI Smoke Suite (`scripts/ui_smoke.py`)
Executed automatically on every server boot via `rust-portfolio-server`  with `x-ui-smoke: 1` telemetry isolation and automatic SQLite cleanup:
- **Public Landing & Views (`8` checks):** Verifies `/portfolio` `200 OK`, `#boot-screen` dismissal, hero carousel pills, `Dashboard`, `Analytics`, `Docs`, and all `Account` sub-tabs.
- **Mobile & Tablet Responsive Analytics (`2` checks):** Verifies `scrollWidth - window.innerWidth <= 2` across `390x844` (iPhone) and `820x1180` (Tablet) viewports across `Asset Class`, `Symbol`, and `Currency` modes.
- **Multi-Asset & Multi-Currency Order Ticket Matrix (`6` checks):** Tests `USDJPY`, `EURUSD`, `AAPL`, `BTC-USD`, `US500`, and `XAUUSD` across `USD`/`EUR` display currencies (`Contract`, `Margin`, `Pip`, `Commission`, zero false Buying Power warnings).
- **Drawer `−`/`+` Steppers, `1:3.00` SL/TP Risk:Reward & Dirty-State `Save Changes` Lock (`2` checks):** Confirms numeric steppers on `#edit-drawer`, `LONG`/`SHORT` `1 : 3.00` Risk:Reward math, and disabled `#edit-save` until values change.
- **Core Modals & Live Demo Stop-Out Persistence (`7` checks):** Exercises Cash Ledger, Set Alarm, CSV Sample Import, Create Portfolio, and Live Demo `stopout_strategy` (`FIFO`, `LARGEST_MARGIN`, `LARGEST_LOSS`) persistence.

- **Deterministic `PUT /portfolio/api/account/profile` Synchronization (`scripts/ui_smoke.py`):** Uses `page.expect_response` on `/api/account/profile` before verifying Live Demo `stopout_strategy` persistence.
- **Per-Portfolio Alerts Isolation & T212 Venue/Daily-Ref Verification (Dec 9, 2026):** Verified `POST /portfolio/api/alerts` with `portfolio_id`, isolated `GET /portfolio/api/alerts` and `/api/trades` across Live/Demo/T212 portfolios, and confirmed `Borsa Italiana | Stock`, `08:00–16:30 UTC` EU session hours, and 4-decimal price formatting.
- **Per-Portfolio Alerts Isolation & T212 Venue/Daily-Ref Verification (Dec 9, 2026):** Verified `POST /portfolio/api/alerts` with `portfolio_id`, isolated `GET /portfolio/api/alerts` and `/api/trades` across Live/Demo/T212 portfolios, and confirmed `Borsa Italiana | Stock`, `08:00–16:30 UTC` EU session hours, and 4-decimal price formatting.
- **Ledger Rules & Trading Journal QA (Dec 11, 2026):** Added `ledger_qa_margin_drip_and_fx_spread_integration` and `trader_notebook_quota_autosave_and_line_limit_qa` (7 Rust unit/integration suites), plus `scripts/ui_smoke.py` Trading Journal & 4-format export checks (32 UI smoke checks + 12 E2E QA suites).

- **Mobile Trading Journal & Outside-Click Protection (Dec 11, 2026):** Verified `390x844` iPhone zero-overflow layout (`scrollWidth <= innerWidth + 2`), outside backdrop click protection, 4-format export (`.md`, `.txt`, `.doc`, `.pdf`), and Suite 13 `/portfolio/api/notes` 5-note Free quota (`13 E2E QA suites` + `33 UI smoke checks`).

## Open Visitor Hub & Global Analytics (Dec 13, 2026)
- Verifies unauthenticated `/` load enters `#create-portfolio-view` (open **Hub**) with `#guest-auth-bar` (`Sign In` / `Create Account`), public `GET /portfolio/api/market-movers` & `GET /portfolio/api/market-intel`, **Global Market Analytics**, and `#auth-screen` modal gating on **Trade** and **Journal**.

## Open Visitor Habitat & Responsive UI Gate
- Verifies guest access to `/portfolio/`, **Hub** Visitor Showcase, **Pulse** Hero Catalyst Slider & Market Movers ribbon, **Global Analytics** (`← Back to Hub`), context-aware **Member Workspace** modal, and `0px` horizontal overflow across `390x844`, `820x1180`, and `1440x900` viewports.
- Verifies Account & Settings view visibility in Live Demo stop-out tests and authenticated Trading Journal drawer flows.
- Verifies live multi-holding dividend resolution (`AAPL`, `NVDA`, `ASML.AS`) on Hub and non-blocking Pulse navigation.

## 100 Global UI Smoke Checks & Session/Market-Hours Gate (Dec 15, 2026)
- Expanded `scripts/ui_smoke.py` to **100 real-click E2E browser checks** across Anonymous Visitor, Live Demo, and Registered User flows (Hub, Instrument `1:1`/`1:2`/`1:3` R:R presets, Analytics, Journal, and Account), running alongside **13 `scripts/qa_e2e.py` suites** and **7 `cargo test` suites**.


## UI Smoke & Telemetry Hygiene (Updated 2026-12-15)
- **Automated Demo User Cleanup:** `scripts/ui_smoke.py` purges ephemeral `demo+*@portfolio.local` and `*@test.local` records in `finally:` after executing all 100 global UI smoke checks so registered user tables remain clean.
- **Hub Balance & Timeframe Verification:** Verifies all 7 Hub Account Balance timeframes (`1h`, `1d`, `1w`, `1mo`, `6mo`, `1y`, `all`) render valid SVG sparklines without cross-portfolio bleed-over.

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
