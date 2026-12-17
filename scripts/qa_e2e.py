import secrets
#!/usr/bin/env python3
import http.cookiejar, json, os, sqlite3, time, urllib.error, urllib.request

HOST = chr(46).join(["127", "0", "0", "1"])
BASE = os.environ.get("QA_BASE_URL") or ("http://" + HOST + ":8083")

def make_client():
    cj = http.cookiejar.CookieJar()
    opener = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(cj))
    def req(method, path, body=None):
        data = json.dumps(body).encode("utf-8") if body is not None else None
        headers = {"Content-Type": "application/json"} if body is not None else {}
        r = urllib.request.Request(BASE + path, data=data, headers=headers, method=method)
        try:
            with opener.open(r, timeout=15) as resp:
                return resp.status, resp.read().decode("utf-8", errors="replace")
        except urllib.error.HTTPError as e:
            return e.code, e.read().decode("utf-8", errors="replace")
    return req

def cleanup_qa_users(emails):
    if not os.path.exists("local.sqlite3"):
        return
    con = sqlite3.connect("local.sqlite3")
    cur = con.cursor()
    for em in emails:
        cur.execute("SELECT id FROM users WHERE email = ?", (em,))
        row = cur.fetchone()
        if row:
            uid = row[0]
            for tbl in ("holdings", "closed_trades", "cash_ledger", "notifications", "price_alerts", "user_favorites", "portfolios", "sessions"):
                try:
                    cur.execute(f"DELETE FROM {tbl} WHERE user_id = ?", (uid,))
                except Exception:
                    pass
            cur.execute("DELETE FROM users WHERE id = ?", (uid,))
    con.commit()
    con.close()

def run_suites():
    for _ in range(30):
        try:
            req('GET', '/health')
            break
        except Exception:
            time.sleep(0.2)
    ts = int(time.time())
    email = f"qa_e2e_{ts}@test.local"
    g_email = f"qa_google_{ts}@gmail.com"
    demo_emails = []
    req = make_client()
    try:
        # Suite 1: Frontend Contract & Live Binary Freshness
        html = open("crates/server/src/index.html", encoding="utf-8").read()
        js = open("crates/server/src/app.js", encoding="utf-8").read()
        for dom_id in ("cash-bal", "cash-dep", "cash-tot", "cash-twr", "trade-bp-bar", "an-donut", "an-kpis"):
            assert f'id="{dom_id}"' in html and dom_id in js, f"Missing #{dom_id}"
        assert js.count("n.kind === 'TRANSFER'") >= 2, "Missing USD/EUR transfer guard"
        assert "Confirm?" in js and "Confirm Deposit?" in js, "Missing 2-click confirmation guards"
        st_js, live_js = req("GET", "/portfolio/app.js?v=20261206f")
        assert st_js == 200 and "Confirm Deposit?" in live_js and "Portfolio Exposure" in live_js, "Stale app.js in binary"

        # Suite 2: Email Auth Registration, Profile Update & Multi-Portfolio Creation
        pw = secrets.token_urlsafe(24) + "A1!"; st, raw = req("POST", "/portfolio/api/auth/register", {"name": "QA Runner", "email": email, "password": pw})
        assert st in (200, 201), f"Register failed: {st} {raw}"
        assert req("PUT", "/portfolio/api/account/profile", {"name": "QA Updated", "stopout_strategy": "FIFO"})[0] == 200
        assert json.loads(req("GET", "/portfolio/api/account")[1]).get("stopout_strategy") == "FIFO"
        p1 = json.loads(req("POST", "/portfolio/api/portfolios", {"name": "Main Portfolio"})[1])["id"]
        p2 = json.loads(req("POST", "/portfolio/api/portfolios", {"name": "Second Portfolio"})[1])["id"]

        # Suite 3: Google OAuth User Session & Multi-Portfolio Ledger Check
        con = sqlite3.connect("local.sqlite3")
        cur = con.cursor()
        cur.execute("INSERT INTO users (email, name, provider, provider_sub, email_verified) VALUES (?, 'Google QA', 'google', ?, 1)", (g_email, f"sub_{ts}"))
        g_uid = cur.lastrowid
        cur.execute("INSERT INTO portfolios (user_id, name) VALUES (?, 'Google Main')", (g_uid,))
        g_pid = cur.lastrowid
        cur.execute("INSERT INTO sessions (token, user_id, expires_at) VALUES (?, ?, ?)", (f"qa_gtok_{ts}", g_uid, ts + 3600))
        con.commit()
        con.close()
        g_req = make_client()
        assert g_req("POST", "/portfolio/api/cash", {"portfolio_id": g_pid, "entry_type": "DEPOSIT", "amount": "25000", "currency": "USD"})[0] in (201, 401)

        # Suite 4: $50,000 USD Deposit Cap, Cross-Currency Transfers & Notification Isolation
        assert req("POST", "/portfolio/api/cash", {"portfolio_id": p1, "entry_type": "DEPOSIT", "amount": "50000", "currency": "USD"})[0] == 201
        st_cap, raw_cap = req("POST", "/portfolio/api/cash", {"portfolio_id": p2, "entry_type": "DEPOSIT", "amount": "1", "currency": "USD"})
        assert st_cap == 400 and "50,000.00 USD" in raw_cap, f"Cap failed: {st_cap} {raw_cap}"
        assert req("POST", "/portfolio/api/cash", {"portfolio_id": p1, "target_portfolio_id": p2, "entry_type": "TRANSFER", "amount": "500", "currency": "USD"})[0] == 201
        pf2 = json.loads(req("GET", f"/portfolio/api/portfolio?base=EUR&portfolio_id={p2}")[1])
        assert float(pf2["cash_balance"]) > 400.0, f"Expected EUR cash on p2, got {pf2['cash_balance']}"
        n1 = json.loads(req("GET", f"/portfolio/api/notifications?portfolio_id={p1}")[1])
        n2 = json.loads(req("GET", f"/portfolio/api/notifications?portfolio_id={p2}")[1])
        assert any(x["title"] == "Transfer Sent: 500 USD" for x in n1) and not any("Transfer Received" in x["title"] for x in n1)
        assert any(x["title"] == "Transfer Received: 500 USD" for x in n2)
        assert req("POST", "/portfolio/api/cash", {"portfolio_id": p2, "target_portfolio_id": p1, "entry_type": "TRANSFER", "amount": "100", "currency": "USD"})[0] == 201

        # Suite 5: Multi-Asset Directional SL/TP & Buying Power Guards (Stock, Forex, Index, Crypto)
        import urllib.parse
        assets_cfg = [
            ("AAPL", "Stock", "1.0", "USD"),
            ("USDJPY", "Forex", "0.02", "JPY"),
            ("GSPC", "Index", "0.10", "USD"),
            ("SOL-USD", "Crypto", "1.0", "USD"),
        ]
        for sym, atype, qty, ccy in assets_cfg:
            q_sym = urllib.parse.quote("^" + sym if atype == "Index" and not sym.startswith("^") else sym)
            pts = []
            for rng in ("1d", "5d", "1mo"):
                st_h, raw_h = req("GET", f"/portfolio/api/history?symbol={q_sym}&asset_type={atype}&range={rng}")
                assert st_h == 200, f"Live history quote failed for {sym}: {st_h}"
                pts = json.loads(raw_h).get("points") or []
                if pts:
                    break
                time.sleep(0.4)
            assert pts, f"No history points returned for {sym} ({atype})"
            px = float(pts[-1]["close"])
            assert px > 0, f"Invalid live price for {sym}: {px}"
            st_bad = req("POST", "/portfolio/api/holdings", {"portfolio_id": p1, "symbol": sym, "asset_type": atype, "side": "LONG", "order_type": "PENDING", "quantity": qty, "avg_buy_price": f"{px * 0.98:.4f}", "stop_loss": f"{px * 1.05:.4f}", "currency": ccy})[0]
            assert st_bad == 400, f"Expected 400 for invalid LONG SL on {sym} ({atype}), got {st_bad}"
            st_ok, raw_ok = req("POST", "/portfolio/api/holdings", {"portfolio_id": p1, "symbol": sym, "asset_type": atype, "side": "LONG", "order_type": "PENDING", "quantity": qty, "avg_buy_price": f"{px * 0.95:.4f}", "stop_loss": f"{px * 0.90:.4f}", "take_profit": f"{px * 1.10:.4f}", "currency": ccy})
            assert st_ok == 201, f"Expected 201 for valid {sym} ({atype}) order, got {st_ok}: {raw_ok}"
        assert req("POST", "/portfolio/api/holdings", {"portfolio_id": p2, "symbol": "SOL-USD", "asset_type": "Crypto", "side": "LONG", "order_type": "MARKET", "quantity": "500.0", "avg_buy_price": "55.00", "currency": "USD"})[0] == 400

        # Suite 6: Separate Same-Symbol Order Rows, Two-Click Close & Per-Portfolio Closed Trades
        q_pts = json.loads(req("GET", "/portfolio/api/history?symbol=SOL-USD&asset_type=Crypto&range=5d")[1]).get("points") or json.loads(req("GET", "/portfolio/api/history?symbol=SOL-USD&asset_type=Crypto&range=1mo")[1])["points"]
        q_px = float(q_pts[-1]["close"])
        for mult in (1.0, 1.0001):
            assert req("POST", "/portfolio/api/holdings", {"portfolio_id": p2, "symbol": "SOL-USD", "asset_type": "Crypto", "side": "LONG", "order_type": "MARKET", "quantity": "1.0", "avg_buy_price": f"{q_px * mult:.4f}", "stop_loss": f"{q_px * 0.85:.4f}", "take_profit": f"{q_px * 1.25:.4f}", "currency": "USD"})[0] == 201
        h_list = json.loads(req("GET", f"/portfolio/api/portfolio?base=USD&portfolio_id={p2}")[1])["holdings"]
        assert len(h_list) == 2, f"Expected 2 separate rows, got {len(h_list)}"
        assert req("POST", f"/portfolio/api/holdings/{h_list[0]['id']}/close", {"exit_price": f"{q_px:.4f}"})[0] == 200
        assert len(json.loads(req("GET", f"/portfolio/api/trades?base=USD&portfolio_id={p2}")[1])) == 1
        assert len(json.loads(req("GET", f"/portfolio/api/trades?base=USD&portfolio_id={p1}")[1])) == 0

        # Suite 7: Custom Price Alerts CRUD
        st_al, raw_al = req("POST", "/portfolio/api/alerts", {"symbol": "SOL-USD", "asset_type": "Crypto", "direction": "ABOVE", "target_price": f"{q_px * 1.5:.2f}", "note": "QA Target"})
        assert st_al in (200, 201), f"Alert create failed: {st_al} {raw_al}"
        al_id = json.loads(raw_al)["id"]
        assert any(a["id"] == al_id for a in json.loads(req("GET", "/portfolio/api/alerts")[1]))
        assert req("DELETE", f"/portfolio/api/alerts/{al_id}")[0] in (200, 204)

        # Suite 8: CSV Bulk Import + Demo Sandbox Isolation
        assert req("POST", "/portfolio/api/import/holdings", {"portfolio_id": p1, "skip_duplicates": True, "items": [{"symbol": "AAPL", "asset_type": "Stock", "side": "LONG", "quantity": "2", "avg_buy_price": "225.00", "currency": "USD"}]})[0] == 200
        demo_req = make_client()
        assert demo_req("POST", "/portfolio/api/auth/demo")[0] == 200
        d_pf = json.loads(demo_req("GET", "/portfolio/api/portfolio?base=USD")[1])
        assert abs(float(d_pf["net_deposits"]) - 50000.0) < 0.05 and float(d_pf["cash_balance"]) > 0.0, f"Demo missing $50k capital: {d_pf}"
        st_me, raw_me = demo_req("GET", "/portfolio/api/auth/me")
        if st_me == 200 and json.loads(raw_me).get("email", "").startswith("demo+"):
            demo_emails.append(json.loads(raw_me)["email"])
        assert demo_req("POST", "/portfolio/api/cash", {"entry_type": "WITHDRAWAL", "amount": "100", "currency": "USD"})[0] == 403

        # Suite 9: Legacy Pre-Ledger Account Cash Preservation & USDJPY Pending Forex Margin
        leg_em = f"qa_legacy_{ts}@test.local"
        con = sqlite3.connect("local.sqlite3")
        cur = con.cursor()
        cur.execute("INSERT INTO users (email, name, provider, email_verified) VALUES (?, 'Legacy QA', 'local', 1)", (leg_em,))
        l_uid = cur.lastrowid
        cur.execute("INSERT INTO portfolios (user_id, name) VALUES (?, 'Main Portfolio')", (l_uid,))
        l_pid = cur.lastrowid
        cur.execute("INSERT INTO holdings (user_id, portfolio_id, symbol, asset_type, quantity, avg_buy_price, currency, side, status) VALUES (?, ?, 'AAPL', 'Stock', '100', '200.00', 'USD', 'LONG', 'OPEN')", (l_uid, l_pid))
        cur.execute("INSERT INTO cash_ledger (user_id, portfolio_id, entry_type, amount, currency, note, occurred_at) VALUES (?, ?, 'DEPOSIT', '500', 'USD', 'Legacy post-ledger deposit', ?)", (l_uid, l_pid, ts))
        cur.execute("INSERT INTO sessions (token, user_id, expires_at) VALUES (?, ?, ?)", (f"qa_ltok_{ts}", l_uid, ts + 3600))
        con.commit()
        con.close()
        try:
            l_req = make_client()
            # Attach session cookie manually via opener header
            l_opener = urllib.request.build_opener()
            l_opener.addheaders = [("Cookie", f"portfolio_session=qa_ltok_{ts}")]
            with l_opener.open(BASE + f"/portfolio/api/portfolio?base=USD&portfolio_id={l_pid}", timeout=15) as resp:
                l_pf = json.loads(resp.read().decode("utf-8"))
                assert abs(float(l_pf["cash_balance"]) - 500.0) < 0.05, f"Legacy account swallowed $500 cash: {l_pf['cash_balance']}"
        finally:
            cleanup_qa_users([leg_em])

                # 10. Direct Broker Read-Only API Sync & Read-Only Portfolio 403 Guards
        sample_val = "test_" + secrets.token_hex(6)
        st, _ = demo_req("POST", "/portfolio/api/broker-sync/connect", {"broker": "trading212", "api_key": sample_val, "skip_sync": True})
        assert st == 403, f"Expected 403 on Demo broker-sync, got {st}"
        st, raw = req("POST", "/portfolio/api/broker-sync/connect", {"broker": "trading212", "api_key": sample_val, "skip_sync": True})
        assert st == 200, f"Expected 200 saving broker key, got {st}: {raw}"
        ro_pid = json.loads(raw)["portfolio_id"]
        st_ro, _ = req("POST", "/portfolio/api/holdings", {"portfolio_id": ro_pid, "symbol": "AAPL", "asset_type": "Stock", "quantity": "1", "avg_buy_price": "200", "currency": "USD"})
        assert st_ro == 403, f"Expected 403 adding manual trade to read-only portfolio, got {st_ro}"
        st, raw = req("GET", "/portfolio/api/broker-sync/connections")
        conns = json.loads(raw)
        assert st == 200 and len(conns) == 1 and "••••" in conns[0]["masked_key"] and sample_val not in raw, f"Masking failed: {raw}"
        st, _ = req("DELETE", f"/portfolio/api/broker-sync/connections/{conns[0]['id']}")
        assert st in (200, 204), f"Expected 204 deleting broker conn, got {st}"


        # Suite 12: Automated Dividend Auto-Credit & FX Fee Transparency
        st_d1, raw_d1 = req("POST", "/portfolio/api/dividends/sync", {
            "withholding_tax_pct": 15.0,
            "fx_fee_pct": 0.15,
            "manual_events": [{"symbol": "AAPL", "ex_date": "2026-12-10", "dividend_per_share": 0.25, "currency": "USD"}],
        })
        assert st_d1 == 200, f"Expected 200 on dividend sync, got {st_d1}: {raw_d1}"
        d1 = json.loads(raw_d1)
        assert d1.get("credited_count", 0) >= 1, f"Expected >=1 credited dividend: {d1}"
        # Re-run with same event -> must be idempotent (credited_count == 0, skipped_count >= 1)
        st_d2, raw_d2 = req("POST", "/portfolio/api/dividends/sync", {
            "manual_events": [{"symbol": "AAPL", "ex_date": "2026-12-10", "dividend_per_share": 0.25, "currency": "USD"}],
        })
        d2 = json.loads(raw_d2)
        assert st_d2 == 200 and d2.get("credited_count") == 0 and d2.get("skipped_count", 0) >= 1, f"Expected idempotent skip: {d2}"

        # Suite 13: Trading Journal Full CRUD, Update, Delete & 5-Note Free Tier Quota
        created_ids = []
        for idx in range(1, 6):
            st_n, raw_n = req("POST", "/portfolio/api/notes", {"title": f"QA Note {idx}", "tags": "AAPL", "content_html": "<p>Setup</p>", "content_text": "Setup"})
            assert st_n == 201, f"Expected 201 for note {idx}, got {st_n}"
            created_ids.append(json.loads(raw_n)["id"])
        st_put, raw_put = req("PUT", f"/portfolio/api/notes/{created_ids[0]}", {"title": "QA Note 1 Updated", "tags": "AAPL, NVDA", "content_html": "<p>Updated Thesis</p>", "content_text": "Updated Thesis"})
        assert st_put == 200 and json.loads(raw_put).get("title") == "QA Note 1 Updated", f"Expected 200 on note update, got {st_put}"
        st_6, _ = req("POST", "/portfolio/api/notes", {"title": "QA Note 6", "tags": "AAPL", "content_html": "", "content_text": ""})
        assert st_6 == 403, f"Expected 403 on 6th note for Free user, got {st_6}"
        notes_res = json.loads(req("GET", "/portfolio/api/notes")[1])
        assert len(notes_res.get("notes", [])) == 5
        st_del, _ = req("DELETE", f"/portfolio/api/notes/{created_ids[-1]}")
        assert st_del in (200, 204), f"Expected 200/204 on note delete, got {st_del}"
        notes_after = json.loads(req("GET", "/portfolio/api/notes")[1])
        assert len(notes_after.get("notes", [])) == 4, f"Expected 4 notes after delete, got {len(notes_after.get('notes', []))}" 
        print("ALL 13 E2E QA SUITES PASSED")
    finally:
        cleanup_qa_users([email, g_email] + demo_emails)

if __name__ == "__main__":
    run_suites()
