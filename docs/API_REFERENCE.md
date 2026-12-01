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
