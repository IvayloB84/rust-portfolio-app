# Domain Engine (`crates/portfolio-core/src/lib.rs`)

## Core Types

| Type | Values | Description |
|---|---|---|
| `AssetType` | `Stock`, `Forex`, `Crypto`, `Index` | Asset classification (`Forex` uses `100,000` units/lot contract multiplier). |
| `OrderSide` | `Long`, `Short` | Position direction (`Long` profits when `price > entry`; `Short` profits when `price < entry`). |
| `OrderStatus` | `Pending`, `Open` | `Pending` orders yield `$0.00` Market Value, Cost Basis, and Unrealized P&L until live price crosses `entry_price`. |
| `TriggerDir` | `Above`, `Below` | Direction required for a `Pending` limit/stop order to fill into `Open`. |
| `CloseReason` | `Manual`, `StopLoss`, `TakeProfit` | Reason recorded when archiving an order to `closed_trades`. |

## Exported Functions
- `evaluate_position(holding, current_price, side, status) -> HoldingValuation`
  - Computes `effective_qty = qty * 100_000` for `Forex`, else `qty`.
  - Computes signed `unrealized_pnl` and `pnl_percent` (`0` while `Pending`).
- `evaluate_order_triggers(asset_type, side, status, trigger_dir, entry_price, stop_loss, take_profit, current_price) -> TriggerOutcome`
  - **Pending Activation**: Flips `Pending -> Open` when `Above` (`price >= entry`) or `Below` (`price <= entry`).
  - **Near-Trigger Alert**: Sets `near_sl` or `near_tp` when live price is within **10 pips** (`0.0010` or `0.10` for `JPY` pairs) on Forex, or **0.35%** on Stocks/Indices/Crypto.
  - **Auto-Close**: Returns `close_reason = Some(StopLoss | TakeProfit)` when price breaches `SL` or `TP`.

## Multi-Currency & Non-USD Crypto Crosses
- Supports native quote currencies (`USD`, `EUR`, `GBP`, `CHF`, `JPY`) across Stocks, Forex pairs, and non-USD Crypto crosses (`SOL-EUR`, `BTC-GBP`), converting valuations and SL/TP risk/reward into the active portfolio display currency.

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
