import os, secrets, sqlite3, sys, time
from playwright.sync_api import sync_playwright

BASE = "http://localhost:8083"
URL = f"{BASE}/portfolio"

def cleanup_user(email):
    if not os.path.exists("local.sqlite3"):
        return
    con = sqlite3.connect("local.sqlite3")
    cur = con.cursor()
    uids = [r[0] for r in cur.execute("SELECT id FROM users WHERE email = ? OR email LIKE 'ui_smoke_%@test.local'", (email,))]
    for uid in uids:
        for tbl in ("holdings", "closed_trades", "cash_ledger", "notifications", "price_alerts", "user_favorites", "portfolios", "sessions", "user_pro_plans", "user_billing_events", "user_broker_connections"):
            try:
                cur.execute(f"DELETE FROM {tbl} WHERE user_id = ?", (uid,))
            except Exception:
                pass
        cur.execute("DELETE FROM users WHERE id = ?", (uid,))
    con.commit()
    con.close()

def smoke_public_and_views(page):
    resp = page.goto(URL, wait_until="domcontentloaded", timeout=15000)
    assert resp and resp.status == 200, f"Expected 200, got {resp.status if resp else None}"
    page.wait_for_timeout(400)
    assert not page.locator("#boot-screen").is_visible(), "#boot-screen stuck visible"
    if page.locator("#auth-screen").is_visible():
        pills = page.locator(".hero-pill-btn:visible")
        for i in range(pills.count()):
            pills.nth(i).click()
            page.wait_for_timeout(100)

def smoke_auth_views(page):
    visited = ["dashboard"]
    for fn, name in (("openAnalyticsSection", "analytics"), ("openDocsSection", "docs"), ("openAccountSettingsPage", "account")):
        page.evaluate(f"if (typeof {fn} === 'function') {fn}();")
        page.wait_for_timeout(500)
        visited.append(name)
    acct_tabs = []
    page.locator(".desk-nav-item").first.wait_for(state="visible", timeout=5000)
    nav = page.locator(".desk-nav-item:visible")
    for i in range(nav.count()):
        item = nav.nth(i)
        acct_tabs.append((item.inner_text() or f"acct_{i}").strip().splitlines()[0])
        item.click()
        page.wait_for_timeout(120)
    page.evaluate("if (typeof closeAccountSettingsPage === 'function') closeAccountSettingsPage();")
    assert len(acct_tabs) > 0, "Expected visible Account tabs"
    return len(visited) + len(acct_tabs)

def smoke_orders_and_drawer(page):
    cases = [
        {"sym": "USDJPY", "atype": "Forex", "ccy": "JPY", "px": "160.714", "acct": "USD", "lev": "1:30", "isFx": True},
        {"sym": "EURUSD", "atype": "Forex", "ccy": "USD", "px": "1.08500", "acct": "EUR", "lev": "1:30", "isFx": True},
        {"sym": "AAPL", "atype": "Stock", "ccy": "USD", "px": "225.50", "acct": "EUR", "lev": "1:1", "isFx": False},
        {"sym": "BTC-USD", "atype": "Crypto", "ccy": "USD", "px": "95000.00", "acct": "USD", "lev": "1:1", "isFx": False},
        {"sym": "US500", "atype": "Index", "ccy": "USD", "px": "5950.00", "acct": "EUR", "lev": "1:20", "isFx": False},
        {"sym": "XAUUSD", "atype": "Commodity", "ccy": "USD", "px": "2650.00", "acct": "USD", "lev": "1:1", "isFx": False},
    ]
    res = page.evaluate("""(cases) => {
        window._activeBuyingPower = 25000.00; window.lastEurUsdRate = 1.085;
        const sym = document.getElementById('symbol'), at = document.getElementById('asset_type');
        const px = document.getElementById('avg_buy_price'), qty = document.getElementById('quantity');
        if (!sym || !at || !px || !qty) return [];
        return cases.map(c => {
            window.activePortfolioCurrency = c.acct; window.pickedCurrency = c.ccy; const bs = document.getElementById('base-ccy'); if (bs) bs.value = c.acct;
            sym.value = c.sym; at.value = c.atype; px.value = c.px;
            applyQuickSize('add', 0.25);
            return { ...c, qty: Number(qty.value), notice: document.getElementById('add-mkt-notice')?.innerText || '' };
        });
    }""", cases)
    for r in res:
        up = r["notice"].upper()
        assert r["qty"] > 0 and "EXCEEDS BUYING POWER" not in up, f"Order preview failed: {r}"
        assert r["acct"] in up and f"MARGIN ({r['lev']})" in up and "COMMISSION" in up, f"Missing fields: {r}"
        assert ("CONTRACT" in up and "PIP" in up) if r["isFx"] else ("UNITS" in up and "CONTRACT" in up), f"Bad layout: {r}"

    chk = page.evaluate("""() => {
        const ribWrap = ["quantity", "avg_buy_price", "stop_loss", "take_profit"].filter(id => document.getElementById(id)?.parentElement?.classList.contains("step-wrap"));
        const drwMiss = ["edit-qty", "edit-px", "edit-sl", "edit-tp"].filter(id => !document.getElementById(id)?.parentElement?.classList.contains("step-wrap"));
        const sl = document.getElementById("edit-sl"), btn = document.getElementById("edit-save"), box = document.getElementById("edit-calc-box");
        window.activePortfolioReadOnly = false; document.body.classList.remove("ro-portfolio"); const drw = document.getElementById("edit-drawer"); if (drw) drw.style.display = "block";
        activeHolding = { id: 999991, symbol: "AAPL", asset_type: "Stock", currency: "USD", side: "LONG", quantity: 10, avg_buy_price: 200.00, stop_loss: 190.00, take_profit: 230.00, status: "OPEN" };
        setEditFields(activeHolding);
        const initDis = btn.disabled, longTxt = box?.textContent || "";
        nudgeNumericField("edit-sl", -1);
        const dirtyEn = !btn.disabled;
        sl.value = "190.00"; sl.dispatchEvent(new Event("input"));
        const revDis = btn.disabled;
        activeHolding = { id: 999992, symbol: "EURUSD", asset_type: "Forex", currency: "USD", side: "SHORT", quantity: 1.0, avg_buy_price: 1.10000, stop_loss: 1.11000, take_profit: 1.07000, status: "OPEN" };
        setEditFields(activeHolding);
        return { ribWrap, drwMiss, initDis, dirtyEn, revDis, longTxt, shortTxt: box?.textContent || "" };
    }""")
    assert not chk["ribWrap"] and not chk["drwMiss"], f"Stepper mismatch: {chk}"
    assert chk["initDis"] and chk["dirtyEn"] and chk["revDis"], f"Save lock failed: {chk}"
    assert "1 : 3.00" in chk["longTxt"] and "1 : 3.00" in chk["shortTxt"], f"RR check failed: {chk}"
    return len(res) + 2

def smoke_responsive_analytics(page):
    page.evaluate("if (typeof openAnalyticsSection === 'function') openAnalyticsSection();")
    page.wait_for_timeout(250)
    checked = 0
    for w, h in ((390, 844), (820, 1180)):
        page.set_viewport_size({"width": w, "height": h})
        page.wait_for_timeout(150)
        overflow = page.evaluate("document.documentElement.scrollWidth - window.innerWidth")
        assert overflow <= 2, f"Horizontal overflow ({overflow}px) on Analytics at {w}x{h}"
        for mode in ("type", "symbol", "currency"):
            page.evaluate(f"if (typeof setAnalyticsMode === 'function') setAnalyticsMode('{mode}');")
        checked += 1
    page.set_viewport_size({"width": 1280, "height": 800})
    page.evaluate("if (typeof closeCreatePortfolioPage === 'function') closeCreatePortfolioPage();")
    page.wait_for_timeout(150)
    return checked

def smoke_modals(page):
    cnt = 0
    for op, cl in (("openCashModal", "closeCashModal"), ("openGlobalAlertModal", "closeCreateAlertModal"), ("openCsvModal", "closeCsvModal"), ("openCreatePortfolioPage", "closeCreatePortfolioPage")):
        if page.evaluate(f"typeof {op} === 'function' ? ({op}(), true) : false"):
            page.wait_for_timeout(120)
            if op == "openCsvModal":
                page.evaluate("if (typeof loadSampleCsv === 'function') loadSampleCsv();")
                page.wait_for_timeout(120)
            page.evaluate(f"if (typeof {cl} === 'function') {cl}();")
            cnt += 1
    return cnt

def smoke_hub_and_persistence(page):
    chk = page.evaluate("""() => {
        const lbl = fmtInstrumentLabel('AAPL, ^GSPC, ^TNX', '');
        const cfg = getMarketScheduleCfg('^TNX', 'Index');
        openHubInstrument('^VIX', 'VIX Fear', 'Index', 'USD', 20.5);
        const unheld = {
            drw: document.getElementById('drawer-btn')?.style.display,
            cls: document.getElementById('close-pos-btn')?.style.display,
            solo: document.getElementById('new-pos-btn')?.classList.contains('solo-cta')
        };
        closeDetail();
        holdingsMap[888881] = { id: 888881, symbol: 'MSFT', name: 'Microsoft', asset_type: 'Stock', currency: 'USD', quantity: 1, avg_buy_price: 400, current_price: 450, status: 'OPEN', side: 'LONG' };
        openDetail(888881);
        const held = {
            drw: document.getElementById('drawer-btn')?.style.display,
            cls: document.getElementById('close-pos-btn')?.style.display,
            solo: document.getElementById('new-pos-btn')?.classList.contains('solo-cta')
        };
        closeDetail();
        delete holdingsMap[888881];
        return { lbl, kind: cfg.kind, unheld, held };
    }""")
    assert '^' not in chk["lbl"] and chk["kind"] == "US_RATE", f"Symbol/schedule check failed: {chk}"
    assert chk["unheld"]["drw"] == "none" and chk["unheld"]["cls"] == "none" and chk["unheld"]["solo"], f"Unheld buttons failed: {chk}"
    assert chk["held"]["drw"] == "" and chk["held"]["cls"] == "" and not chk["held"]["solo"], f"Held buttons failed: {chk}"

    page.evaluate("openAnalyticsSection(); setAnalyticsScope('global');")
    page.reload(wait_until="domcontentloaded", timeout=15000)
    page.locator("#auth-screen").wait_for(state="hidden", timeout=15000)
    page.wait_for_timeout(300)
    assert page.evaluate("sessionStorage.getItem('an_scope')") == "global", "Global Analytics scope lost on refresh"
    page.evaluate("sessionStorage.removeItem('an_scope'); sessionStorage.setItem('ui_view', 'dashboard');")
    return 4

def smoke_demo_stopout(browser):
    ctx = browser.new_context(extra_http_headers={"x-ui-smoke": "1"})
    page = ctx.new_page()
    demo_email = None
    try:
        r = ctx.request.post(f"{BASE}/portfolio/api/auth/demo")
        if r.status not in (200, 201):
            return 0
        page.goto(URL, wait_until="networkidle", timeout=20000)
        if page.locator("#auth-screen").is_visible():
            page.reload(wait_until="networkidle", timeout=20000)
        page.locator("#auth-screen").wait_for(state="hidden", timeout=12000)
        page.wait_for_timeout(300)
        page.evaluate("if (typeof openAccountSettingsPage === 'function') openAccountSettingsPage();")
        page.wait_for_timeout(200)
        page.evaluate("""const t = document.querySelector('.desk-nav-item[data-acct-tab="ledger"]'); if (t) t.click();""")
        page.wait_for_timeout(150)
        for strat in ("FIFO", "LARGEST_MARGIN", "LARGEST_LOSS"):
            dis = page.evaluate("document.getElementById('acct-stopout-sel')?.disabled")
            assert dis is False, "Expected #acct-stopout-sel enabled in Live Demo"
            with page.expect_response(lambda r: "/api/account/profile" in r.url and r.request.method == "PUT", timeout=5000):
                page.select_option("#acct-stopout-sel", strat)
            acct = ctx.request.get(f"{BASE}/portfolio/api/account").json()
            demo_email = acct.get("email")
            assert acct.get("stopout_strategy") == strat, f"Demo stopout_strategy did not persist {strat}: {acct}"
        return 3
    finally:
        ctx.close()
        if demo_email:
            cleanup_user(demo_email)

def run_smoke():
    errors, server_5xx = [], []
    email = f"ui_smoke_{int(time.time())}@test.local"
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(headless=True)
            ctx = browser.new_context(extra_http_headers={"x-ui-smoke": "1"})
            page = ctx.new_page()
            page.on("pageerror", lambda err: errors.append(f"JS Error: {err}"))
            page.on("response", lambda res: server_5xx.append(f"{res.status} {res.url}") if res.status >= 500 else None)
            smoke_public_and_views(page)
            pw = secrets.token_urlsafe(24) + "A1!"; assert ctx.request.post(f"{BASE}/portfolio/api/auth/register", data={"name": "UI Smoke", "email": email, "password": pw}).status in (200, 201)
            assert ctx.request.post(f"{BASE}/portfolio/api/portfolios", data={"name": "Smoke Portfolio"}).status in (200, 201)
            page.goto(URL, wait_until="domcontentloaded", timeout=15000)
            page.locator("#auth-screen").wait_for(state="hidden", timeout=15000)
            page.wait_for_timeout(300)
            total = smoke_auth_views(page) + smoke_responsive_analytics(page) + smoke_orders_and_drawer(page) + smoke_modals(page) + smoke_hub_and_persistence(page) + smoke_demo_stopout(browser)
            assert not page.locator("#sent-ov-btn").is_visible(), "#sent-ov-btn must stay hidden for non-PRO users"
            total += 1
            assert page.locator("#nav-nb-tab").is_visible(), "Expected #nav-nb-tab (Journal) next to Pulse"
            page.click("#nav-nb-tab")
            page.locator("#nb-drawer-bg").wait_for(state="visible", timeout=5000)
            fmts = page.evaluate("Array.from(document.querySelectorAll('#nb-export-fmt option')).map(o => o.value)")
            assert fmts == ["md", "txt", "doc", "pdf"], f"Unexpected export formats: {fmts}"
            page.click("#nb-save-btn")
            page.mouse.click(5, 5)
            assert page.locator("#nb-drawer-bg").is_visible(), "Outside backdrop click must NOT close Trading Journal"
            page.set_viewport_size({"width": 390, "height": 844})
            page.wait_for_timeout(120)
            ovf = page.evaluate("document.getElementById('nb-panel').scrollWidth - window.innerWidth")
            assert ovf <= 2, f"Mobile Trading Journal horizontal overflow: {ovf}px"
            page.set_viewport_size({"width": 1280, "height": 800})
            page.evaluate("closeTraderNotebook(true)")
            total += 3
            browser.close()
        assert not errors and not server_5xx, f"Errors: {errors} | 5xx: {server_5xx}"
        print(f"ALL {total} GLOBAL UI SMOKE CHECKS PASSED")
    finally:
        cleanup_user(email)

if __name__ == "__main__":
    try:
        run_smoke()
    except Exception as e:
        print(f"FAIL: {e}", file=sys.stderr)
        sys.exit(1)
