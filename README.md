# Rust Portfolio & Forex Tracker (`axum + sqlx + UniFFI`)

Real-time multi-currency portfolio and simulated order management microservice for **Stocks, Forex, Crypto & Indices**, backed by SQLite (WAL mode), built via GitHub Actions, and deployed to k3s via ArgoCD.

- **Web UI & API:** `/portfolio` (`GET/POST /portfolio/api/holdings`, `/portfolio/api/trades`, `/portfolio/ws/prices`)
- **Health Check:** `/portfolio/health`
- **Container Image:** `ghcr.io/ivaylob84/rust-portfolio-app:latest`
- **Backstage TechDocs:** See `catalog-info.yaml` and `docs/` (`Architecture`, `Domain Engine`, `API Reference`, `Runbook`).

## Quick Start with Docker

Build and run the self-contained container (includes SQLite persistence under `/app/storage`):

```bash
docker build -t rust-portfolio-free .
docker run -d \
  --name rust-portfolio-free \
  -p 8086:3000 \
  -v rust-portfolio-free-data:/app/storage \
  rust-portfolio-free
```

Once the container is running, open `/portfolio` on your mapped host port (`8086` in the example above):
- **Automatic First-User Admin:** The **first registered user** automatically becomes the **Root Owner & Administrator**.
- **Promoting Additional Admins:** From **Account Settings → Admin**, the Root Owner can generate invite links or promote/revoke additional administrators, view 30-day platform telemetry, and configure market data API keys & swap schedules.

## Open Visitor Habitat & Market Intelligence
Guests can explore the live Portfolio Hub, Global Market Pulse, Top Catalysts, Market Movers, Global Analytics, and Pulse newsroom without registration, or sign in to unlock personal multi-asset portfolios, risk attribution, price alerts, and the private Trading Journal. Includes top-navigation tooltips, theme-consistent Light/Dark tooltips, and streamlined Demo Hub controls. Features fast non-blocking Hub dividend resolution and instant Pulse feed loading.
- **Institutional Navigation, Global Search & Risk Presets (Dec 2026):** Features a flat terminal navigation bar with regional/sector Pulse mega-menu, `Ctrl+K` global live instrument search, institutional footer with Admin CMS, `1:1` / `1:2` / `1:3` Risk:Reward order presets, and verified 100-check Playwright E2E coverage.


### Recent Platform Updates
- **Dual-Scope Daily Movers & Currency Exposure (`My Movers` | `Global`):** Filter Hub Module 3 between personal open-position gainers/losers & USD/EUR/JPY exposure or live global market movers & 10 major/cross FX spot pairs with `See more` expansion.
- **Docked / Floating / Hidden Account Balance Card:** Switch the authenticated Hub Account Balance card between docked hero-right, floating bottom-right overlay, or minimized state with isolated per-portfolio equity & Trading 212 history.
- **Unified 1-Click Article Reader Modal & Top 10 Most Read:** Open any Hub or Pulse hero slide in an instant uncropped 16:9 reader modal with release timestamps, publisher attribution, and a public **Top 10 Most Read** ranking in Pulse and the top mega-menu.
- **Mobile & Tablet Responsive Optimization:** Single-line horizontal-scrolling `TOP CATALYST` ribbon on mobile and clean headline-focused hero sliders across Hub and Pulse on mobile/tablet viewports.
- **Admin 30D Telemetry & Full-Width Workspace:** Tracks top 10 most-read articles alongside 30-day page views, auth methods, and Cloudflare geo telemetry inside a full-width Admin & Broker Swaps panel.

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

## 2026-12-21 Mobile Chart & Order Book Modal Polish
* **Mobile-Only Right-Axis Price Pill Centering:** Normalized `#d-chart` internal table/canvas `line-height` and `vertical-align` inside `@media (max-width: 680px)` so horizontal price lines pass through the vertical center of right-axis badges on mobile without altering desktop.
* **Mobile Order Book Modal Fit:** Constrained `.ob-card` to `calc(100vw - 1rem)` on narrow screens so the Order Book header and Close button stay fully visible on iPhone/mobile devices.

### CMS Studio & Pro Tier Roadmap
* **Admin Backstage CMS & SEO Engine (Planned for Free / Active in Pro):** Powers Hub promo slides, SSR SEO landing pages (`/p/{slug}`), `/sitemap.xml`, Search Console/GA4 meta tags, AES-256-GCM private drafts, and the 4-tier Hybrid AI Copywriter.
* **Free vs. Pro Feature Split:** **Free** includes real-time prices, interactive charts with the drawing toolbar (`3` saved drawings), multi-portfolio/cash/dividend ledgers, and `10`-level Order Book depth (`12M` / `1Y` volume profile). **Pro** unlocks **Community Trade Ideas & Before/Now Overlays**, `50` saved chart drawings with thesis notes, `20`-level Order Book depth, `5+ Year` (`60M`) volume profiles, 30D Position Correlation, and AI Risk & Stress Labs.
