# Project To-Do Roadmap

## 4. Current To-Do Roadmap (`project_state.csv` & `TODO.md`)
0. **Frontend Modularization & GitHub Release (Tomorrow Morning's First Task):**
   - Split inline CSS and JS out of `crates/server/src/index.html` into separate static files (`styles.css`, `app.js`) served by Axum, verify build/tests, and push to GitHub (`main`).
1. **Rust Search Engine & Finnhub Integration Upgrades:**
   - Add local SQLite / in-memory TTL caching for `/portfolio/api/search` queries for sub-10ms repeat lookups and reduced upstream rate-limit exposure.
   - Integrate Finnhub REST symbol search (`GET /api/v1/search?q={term}&token={FINNHUB_API_KEY}`) alongside Yahoo Finance `/v1/finance/search` for faster, broader global exchange and ETP coverage.
   - Expand built-in ticker aliases and multi-exchange ISIN/underlying matching for leveraged ETPs (`3NVD`, `NVDL`, `NVDS`, etc.).
2. **Full User Account & Settings Page + Delete User Account:** Dedicated slide-over/page with profile info, password change, default display currency & benchmark preferences, active session/OAuth management, CSV hub, and **Delete User Account** with explicit confirmation modal (wiping user, sessions, portfolios, holdings, and trade history).
3. **GitHub OAuth2 Login:** Add `/portfolio/api/auth/github` alongside Google OAuth2 and email/password auth.
4. **Cash Balance & Deposit / Withdrawal Ledger (TWR):** Track uninvested cash (`EUR`/`USD`), deposits/withdrawals, and Time-Weighted Return (`TWR %`).
5. **Native Mobile UniFFI Bindings (Swift / Kotlin):** Generate Swift and Kotlin bindings from `portfolio-core`.
