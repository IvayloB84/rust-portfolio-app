# Rust Portfolio & Forex Tracker (`axum + sqlx + UniFFI`)

Real-time multi-currency portfolio and simulated order management microservice for **Stocks, Forex, Crypto & Indices**, backed by SQLite (WAL mode), built via GitHub Actions, and deployed to k3s via ArgoCD.

- **Web UI & API:** `/portfolio` (`GET/POST /portfolio/api/holdings`, `/portfolio/api/trades`, `/portfolio/ws/prices`)
- **Health Check:** `/portfolio/health`
- **Container Image:** `ghcr.io/ivaylob84/rust-portfolio-app:latest`
- **Backstage TechDocs:** See `catalog-info.yaml` and `docs/` (`Architecture`, `Domain Engine`, `API Reference`, `Runbook`).

## Editions & Dual-Repository Workflow (`FREE` vs. `PRO`)
- **FREE Edition (`origin`):** `https://github.com/IvayloB84/rust-portfolio-app` — Core multi-asset portfolio tracker, live WebSocket quotes, XTB Swap parser, Cash & Ledger (`TWR`), Analytics, and Trading Journal (`5`-note Free tier).
- **PRO Edition (`pro`):** `https://github.com/IvayloB84/rust-portfolio-app-pro` — Full PRO Intelligence Suite (`90D` Stress Score, VaR, Wall St. 12M Targets, Smart-Money vs. Retail Divergence Radar, Historical Sentiment Chart Overlay, Unlimited Trading Journal + Bundle Export, and Admin Subscription Controls).
- **Dual-Remote Git Commands:**
  - Push to FREE repo: `git push-free` (`git push origin HEAD && git push origin HEAD:main`)
  - Push to PRO repo: `git push-pro` (`git push pro HEAD && git push pro HEAD:main`)
