if (!window._infoPopDocWired) {
  window._infoPopDocWired = true;
  document.addEventListener('click', e => {
    if (!e.target.closest('.info-pop-wrap')) {
      document.querySelectorAll('.info-pop-card').forEach(el => el.remove());
      document.querySelectorAll('.info-pop-btn[aria-expanded="true"]').forEach(b => b.setAttribute('aria-expanded', 'false'));
    }
  });
}

window.playNotifChime = function(force) {
  if (!force && localStorage.getItem('notifSoundMuted') === '1') return;
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    const ctx = window._notifAudioCtx || (window._notifAudioCtx = new Ctx());
    if (ctx.state === 'suspended') ctx.resume();
    const now = ctx.currentTime;
    [[1046.5, 0, 0.14], [1318.5, 0.11, 0.22]].forEach(([freq, delay, dur]) => {
      const osc = ctx.createOscillator(), gain = ctx.createGain();
      osc.type = 'sine'; osc.frequency.setValueAtTime(freq, now + delay);
      gain.gain.setValueAtTime(0.0001, now + delay);
      gain.gain.exponentialRampToValueAtTime(0.09, now + delay + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + delay + dur);
      osc.connect(gain); gain.connect(ctx.destination);
      osc.start(now + delay); osc.stop(now + delay + dur + 0.02);
    });
  } catch (_) {}
};
function styleNotifSoundBtn(btn, muted) {
  if (!btn) return;
  btn.textContent = muted ? 'Sound: Off' : 'Sound: On';
  btn.classList.toggle('snd-off', muted);
  btn.classList.toggle('snd-on', !muted);
}
window.toggleNotifSound = function(btn) {
  const nextMuted = localStorage.getItem('notifSoundMuted') !== '1';
  localStorage.setItem('notifSoundMuted', nextMuted ? '1' : '0');
  if (!nextMuted) window.playNotifChime(true);
  styleNotifSoundBtn(btn, nextMuted);
};

document.addEventListener('input', e => {
  const t = e.target;
  if (t && ['quantity','avg_buy_price','stop_loss','take_profit','edit-qty','edit-px','edit-sl','edit-tp','cash-amt','am-px'].includes(t.id) && typeof t.value === 'string' && t.value.includes(',')) {
    const p = t.selectionStart;
    t.value = t.value.replace(/,/g, '.');
    try { if (p != null) t.setSelectionRange(p, p); } catch (_) {}
  }
}, true);
function fmtExactPx(v, minDp) { const n = Number(v); if (!Number.isFinite(n)) return String(v); const clean = Number(n.toFixed(6)); const maxDp = minDp >= 3 ? 5 : 4; const s = String(clean); const dec = s.includes('.') ? s.split('.')[1].length : 0; return dec <= minDp ? clean.toFixed(minDp) : (dec > maxDp ? clean.toFixed(maxDp) : s); }
window.toggleMarginDrawer = function(ev) {
  if (ev) ev.stopPropagation();
  ['user-dd', 'notif-dd'].forEach(id => { const el = document.getElementById(id); if (el) el.style.display = 'none'; });
  const dd = document.getElementById('ml-dd'); if (!dd) return;
  dd.style.display = dd.style.display === 'block' ? 'none' : 'block';
};
document.addEventListener('click', e => { const dd = document.getElementById('ml-dd'); if (dd && !e.target.closest('.ml-wrap')) dd.style.display = 'none'; });
function onOrderTypeChange() {
  const ot = document.getElementById('order_type')?.value || 'MARKET';
  const px = document.getElementById('avg_buy_price');
  if (!px) return;
  if (ot === 'MARKET') {
    px.placeholder = 'Market Price (auto)';
  } else if (ot === 'LIMIT') {
    px.placeholder = 'Limit Price';
    px.focus();
  } else {
    px.placeholder = 'Stop Entry Price';
    px.focus();
  }
}
window._mktNoticeItems = window._mktNoticeItems || {};
window.cleanDisplaySymbol = function(sym) {
  return String(sym || '').trim().replace(/^[^A-Za-z0-9]+/, '');
};
window.cleanInstrumentText = function(txt, rawSym) {
  let out = String(txt || '');
  const raw = String(rawSym || '').trim();
  const clean = window.cleanDisplaySymbol(raw);
  if (raw && clean && raw !== clean) {
    out = out.split(raw).join(clean);
  }
  return out.replace(/\(\^([A-Za-z0-9._-]+)\)/g, '($1)');
};
function getMarketScheduleCfg(sym, atype) {
  const up = String(sym || '').trim().toUpperCase();
  const cleanUp = window.cleanDisplaySymbol(up).toUpperCase();
  if (atype === 'Crypto') return { kind: 'CRYPTO', openH: 0, openM: 0, startMin: 0, endMin: 1440, hrsLbl: '24/7' };
  if (atype === 'Forex') return { kind: 'FX', openH: 22, openM: 0, startMin: 0, endMin: 1440, hrsLbl: 'Sun 22:00–Fri 22:00 UTC' };
  if (atype === 'Index') {
    if (['TNX','FVX','TYX','IRX'].includes(cleanUp)) {
      return { kind: 'US_RATE', openH: 13, openM: 20, startMin: 800, endMin: 1200, hrsLbl: '13:20–20:00 UTC' };
    }
    if (['N225','TOPX','AXJO','AORD','KS11','TWII'].includes(cleanUp) || up.endsWith('.T') || up.endsWith('.AX')) {
      return { kind: 'ASIA', openH: 0, openM: 0, startMin: 0, endMin: 360, hrsLbl: '00:00–06:00 UTC' };
    }
    if (['HSI','HSCE','000001.SS','399001.SZ'].includes(cleanUp) || up.endsWith('.HK')) {
      return { kind: 'HK', openH: 1, openM: 30, startMin: 90, endMin: 480, hrsLbl: '01:30–08:00 UTC' };
    }
    if (['FTSE','GDAXI','FCHI','STOXX50E','AEX','IBEX','SSMI','FTSEMIB.MI','OMX'].includes(cleanUp) || ['.L','.DE','.PA','.AS','.MI','.MC','.SW','.BR','.HE','.ST','.OL','.CO'].some(s => up.endsWith(s))) {
      return { kind: 'EU', openH: 8, openM: 0, startMin: 480, endMin: 990, hrsLbl: '08:00–16:30 UTC' };
    }
    return { kind: 'US_IDX', openH: 14, openM: 30, startMin: 870, endMin: 1260, hrsLbl: '14:30–21:00 UTC' };
  }
  const matchedH = (typeof holdingsMap !== 'undefined' && holdingsMap) ? Object.values(holdingsMap).find(x => x && String(x.symbol || '').toUpperCase() === up) : null;
  const hCcyU = String(matchedH?.currency || '').toUpperCase();
  const isRoEu = ['EUR', 'GBP', 'GBX', 'CHF'].includes(hCcyU) || (typeof window !== 'undefined' && window.activePortfolioReadOnly && matchedH && matchedH.market_state === 'CLOSED');
  if (atype === 'Stock' && isRoEu) return { kind: 'EU', openH: 8, openM: 0, startMin: 480, endMin: 990, hrsLbl: '08:00–16:30 UTC' };
  const isUsEq = atype === 'Stock' && up && (!up.includes('.') || up.endsWith('.TO')) && !up.startsWith('^');
  if (isUsEq) return { kind: 'US', openH: 14, openM: 30, startMin: 870, endMin: 1260, hrsLbl: '14:30–21:00 UTC' };
  if (up.endsWith('.T') || up.endsWith('.AX')) return { kind: 'ASIA', openH: 0, openM: 0, startMin: 0, endMin: 360, hrsLbl: '00:00–06:00 UTC' };
  if (up.endsWith('.HK')) return { kind: 'HK', openH: 1, openM: 30, startMin: 90, endMin: 480, hrsLbl: '01:30–08:00 UTC' };
  if (['.L','.DE','.PA','.AS','.MI','.MC','.SW','.BR','.HE','.ST','.OL','.CO'].some(s => up.endsWith(s))) {
    return { kind: 'EU', openH: 8, openM: 0, startMin: 480, endMin: 990, hrsLbl: '08:00–16:30 UTC' };
  }
  return { kind: 'EU', openH: 8, openM: 0, startMin: 480, endMin: 990, hrsLbl: '08:00–16:30 UTC' };
}
function getNextMarketOpenInfo(sym, atype) {
  if (atype === 'Crypto') return null;
  const cfg = getMarketScheduleCfg(sym, atype);
  const isFxOrIdx = cfg.kind === 'FX';
  const now = new Date();
  const cand = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), cfg.openH, cfg.openM, 0));
  for (let dOff = 0; dOff <= 10; dOff++) {
    const t = new Date(cand.getTime() + dOff * 86400000);
    if (t.getTime() <= now.getTime()) continue;
    const wd = t.getUTCDay();
    if (isFxOrIdx) {
      if (wd === 5 || wd === 6) continue;
    } else {
      if (wd === 0 || wd === 6) continue;
    }
    const y = t.getUTCFullYear(), m = t.getUTCMonth() + 1, d = t.getUTCDate();
    if ((m === 1 && d === 1) || (m === 12 && d === 25)) continue;
    const diffMs = t.getTime() - now.getTime();
    const totMin = Math.max(1, Math.ceil(diffMs / 60000));
    const days = Math.floor(totMin / 1440);
    const hrs = Math.floor((totMin % 1440) / 60);
    const mins = totMin % 60;
    const parts = [];
    if (days > 0) parts.push(days + 'd');
    if (hrs > 0 || days > 0) parts.push(hrs + 'h');
    parts.push(mins + 'm');
    const openLocal = t.toLocaleString([], { weekday: 'short', hour: '2-digit', minute: '2-digit', hour12: false });
    return { countdown: parts.join(' '), openLocal };
  }
  return null;
}
function renderMktNotice(elId, it) {
  const el = document.getElementById(elId);
  if (!el) return;
  if (!it) { delete window._mktNoticeItems[elId]; el.style.display = 'none'; el.textContent = ''; el.className = 'mkt-notice'; return; }
  window._mktNoticeItems[elId] = it;
  const utcSess = getInstrumentUtcSession(it.symbol, it.asset_type);
  const s = utcSess || String(it.market_state || '').toUpperCase();
  const schedCfg = getMarketScheduleCfg(it.symbol, it.asset_type);
  const isUsEq = schedCfg.kind === 'US';
  const hrsTag = (it.asset_type === 'Stock' && schedCfg.hrsLbl) ? (' (' + schedCfg.hrsLbl + ')') : '';
  if (!s) { el.style.display = 'none'; return; }
  el.style.display = 'block';
  el.className = 'mkt-notice';
  if (s === 'REGULAR') {
    el.textContent = isT212Port() ? ('Market Open' + hrsTag) : ('Market Open' + hrsTag + ' — Market and Limit orders execute immediately.');
    return;
  }
  const nxt = getNextMarketOpenInfo(it.symbol, it.asset_type);
  const statusLbl = (s === 'PRE' || s === 'PREPRE') ? 'Pre-Market'
    : (s === 'POST' || s === 'POSTPOST') ? 'After-Hours'
    : s === 'HOLIDAY' ? 'Market Closed (Holiday)'
    : 'Market Closed';
  const head = nxt ? (statusLbl + ' · Opens in ' + nxt.countdown + ' (' + nxt.openLocal + ')') : statusLbl;
  if (isT212Port()) { el.textContent = head; return; }
  const isExt = (s === 'PRE' || s === 'PREPRE' || s === 'POST' || s === 'POSTPOST') && isUsEq;
  el.textContent = isExt ? (head + ' — Limit orders execute in Extended Hours; Market orders queue as Pending for regular open (price not guaranteed).') : (head + ' — Market orders queue as Pending and fill at open (price not guaranteed), or set a Limit price.');
}
if (!window._mktNoticeTimer) {
  window._mktNoticeTimer = setInterval(() => {
    Object.entries(window._mktNoticeItems || {}).forEach(([id, item]) => renderMktNotice(id, item));
  }, 30000);
}
function isBankHolidayUtc(isUsEq) {
  const now = new Date();
  const y = now.getUTCFullYear(), m = now.getUTCMonth() + 1, d = now.getUTCDate(), wd = now.getUTCDay();
  const a = y % 19, b = Math.floor(y / 100), c = y % 100, d1 = Math.floor(b / 4), e = b % 4;
  const f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d1 - g + 15) % 30, i = Math.floor(c / 4), k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7, me = Math.floor((a + 11 * h + 22 * l) / 451);
  const em = Math.floor((h + l - 7 * me + 114) / 31), ed = ((h + l - 7 * me + 114) % 31) + 1;
  const gfm = ed > 2 ? em : 3, gfd = ed > 2 ? ed - 2 : 31 + ed - 2;
  if ((m === 1 && d === 1) || (m === 12 && d === 25) || (m === gfm && d === gfd)) return true;
  if (!isUsEq) return false;
  const obs = (hm, hd) => (m === hm && d === hd) || (wd === 5 && m === hm && d + 1 === hd) || (wd === 1 && m === hm && d > 1 && d - 1 === hd);
  const nthMon = (hm, n) => wd === 1 && m === hm && Math.floor((d - 1) / 7) + 1 === n;
  return nthMon(1, 3) || nthMon(2, 3) || (wd === 1 && m === 5 && d + 7 > 31) || obs(6, 19) || obs(7, 4) || nthMon(9, 1) || (wd === 4 && m === 11 && Math.floor((d - 1) / 7) + 1 === 4);
}
function getInstrumentUtcSession(sym, atype) {
  if (atype === 'Crypto') return 'REGULAR';
  const cfg = getMarketScheduleCfg(sym, atype);
  const isUsEq = cfg.kind === 'US' || cfg.kind === 'US_IDX' || cfg.kind === 'US_RATE';
  if (isBankHolidayUtc(isUsEq)) return 'HOLIDAY';
  const now = new Date();
  const wd = now.getUTCDay();
  const mins = now.getUTCHours() * 60 + now.getUTCMinutes();
  if (cfg.kind === 'FX') {
    if (wd === 6 || (wd === 5 && mins >= 1320) || (wd === 0 && mins < 1320)) return 'CLOSED';
    return 'REGULAR';
  }
  if (wd === 0) return 'CLOSED';
  if (isUsEq) {
    if (wd === 6) return mins < 60 ? 'POST' : 'CLOSED';
    if (mins >= 540 && mins < 870) return 'PRE';
    if (mins >= 870 && mins < 1260) return 'REGULAR';
    if (mins >= 1260 || mins < 60) return 'POST';
    return 'CLOSED';
  }
  if (wd === 6) return 'CLOSED';
  return (mins >= cfg.startMin && mins < cfg.endMin) ? 'REGULAR' : 'CLOSED';
}
async function loadDelegatedAdmins() {
  const el = document.getElementById('owner-admins-list');
  if (!el) return;
  const r = await fetch('/portfolio/api/admin/admins');
  if (!r.ok) { el.textContent = 'No delegated admins.'; return; }
  const rows = (await r.json()) || [];
  if (!rows.length) { el.textContent = 'No additional administrators assigned yet.'; return; }
  el.innerHTML = rows.map(u => '<div class="acct-row-box" style="margin-bottom:0.4rem;padding:0.45rem 0.65rem"><div><strong style="font-size:0.82rem">' + escH(u.name || u.email) + '</strong> <span class="acct-sub" style="font-size:0.76rem">(' + escH(u.email) + ' · ' + escH(u.provider) + ')</span></div><button type="button" onclick="revokeDelegatedAdmin(' + Number(u.id) + ', this)" style="width:auto;padding:0.32rem 0.65rem;background:rgba(239,68,68,0.15);color:#f87171;border:1px solid rgba(239,68,68,0.4);font-size:0.75rem;font-weight:700">Revoke Admin</button></div>').join('');
}
async function revokeDelegatedAdmin(id, btn) {
  if (btn) { btn.disabled = true; btn.textContent = 'Revoking...'; }
  const r = await fetch('/portfolio/api/admin/admins/' + Number(id), { method: 'DELETE' });
  if (r.ok) await loadDelegatedAdmins();
  else if (btn) { btn.disabled = false; btn.textContent = 'Revoke Admin'; }
}
function copyAdminInviteUrl(btn) { navigator.clipboard?.writeText(btn.previousElementSibling.value); btn.textContent = 'Copied ✓'; }
async function createAdminInviteLink() { const box = document.getElementById('admin-invite-box'); const r = await fetch('/portfolio/api/admin/claim-link', { method: 'POST' }); if (!r.ok || !box) return; const d = await r.json(); const fullUrl = window.location.origin + d.url; box.style.display = 'block'; box.innerHTML = '<div style="font-weight:700;color:#38bdf8;margin-bottom:0.25rem">One-Time Admin Invite Link (valid 15 min):</div><div style="display:flex;gap:0.45rem;align-items:center"><input readonly value="' + escH(fullUrl) + '" style="flex:1;margin:0;padding:0.35rem 0.5rem;font-size:0.74rem"><button type="button" class="acct-btn-sec" onclick="copyAdminInviteUrl(this)" style="width:auto;padding:0.35rem 0.65rem;font-size:0.74rem">Copy</button></div>'; }
if (new URLSearchParams(window.location.search).get('admin_claim') === '1') { sessionStorage.setItem('onboarding_pending', '1'); localStorage.removeItem('demo_portfolio_name'); setTimeout(() => { const rt = document.getElementById('tab-reg'); if (rt) rt.click(); const el = document.getElementById('auth-err'); if (el) { el.style.display = 'block'; el.style.background = 'rgba(2,132,199,0.14)'; el.style.border = '1px solid rgba(2,132,199,0.45)'; el.style.color = '#38bdf8'; el.textContent = 'One-time Administrator link verified — create your account (or sign in) to claim Admin access.'; } try { history.replaceState(null, '', '/portfolio'); } catch (_) {} }, 60); }
window.onerror = function(msg, src, line) {
  const b = document.getElementById('boot-screen');
  if (b) { b.style.display = 'block'; b.style.color = '#ef4444'; b.textContent = 'JS Error (line ' + line + '): ' + msg; }
};
function applyUiTheme(t) {
  const isLight = t === 'light';
  document.documentElement.classList.toggle('light-theme', isLight);
  document.querySelectorAll('.tv-theme-lbl').forEach(el => { el.textContent = isLight ? 'Light' : 'Dark'; });
}
function toggleUiTheme() {
  setTimeout(() => { if (typeof syncHideDemoUi === 'function') syncHideDemoUi(); }, 10);
  const next = document.documentElement.classList.contains('light-theme') ? 'dark' : 'light';
  localStorage.setItem('ui_theme', next);
  applyUiTheme(next);
}
window.GlobalCurrency = {
  getMode() {
    const m = document.getElementById('base-ccy');
    const isDemo = typeof isDemoUser === 'function' && isDemoUser();
    const saved = isDemo ? sessionStorage.getItem('demo_display_ccy') : localStorage.getItem('global_display_ccy');
    const v = (m && m.value) || saved || (isDemo ? 'USD' : 'NATIVE');
    return (v === 'USD' || v === 'EUR' || v === 'NATIVE') ? v : (isDemo ? 'USD' : 'NATIVE');
  },
  getTarget() {
    const mode = this.getMode();
    if (mode === 'EUR') return 'EUR';
    if (mode === 'USD') return 'USD';
    return 'USD';
  },
  getRates() {
    const data = window.lastPortfolioData || {};
    const eurUsd = Number(data.eur_usd_rate || 0) > 0.5 ? Number(data.eur_usd_rate) : 1.08;
    const jpyRate = Number(Object.values(window.holdingsMap || {}).find(x => x.symbol === 'USDJPY')?.current_price || 159.5) || 159.5;
    const gbpUsd = Number(Object.values(window.holdingsMap || {}).find(x => x.symbol === 'GBPUSD')?.current_price || 1.27) || 1.27;
    return { eurUsd, jpyRate, gbpUsd };
  },
  convert(amount, fromCcy, toCcy) {
    const val = Number(amount || 0);
    if (!Number.isFinite(val) || val === 0) return 0;
    const src = String(fromCcy || 'USD').trim().toUpperCase();
    const dst = String(toCcy || this.getTarget()).trim().toUpperCase();
    if (src === dst) return val;
    const { eurUsd, jpyRate, gbpUsd } = this.getRates();
    let usdVal = val;
    if (src === 'EUR') usdVal = val * eurUsd;
    else if (src === 'JPY') usdVal = val / jpyRate;
    else if (src === 'GBP') usdVal = val * gbpUsd;
    if (dst === 'USD') return usdVal;
    if (dst === 'EUR') return usdVal / eurUsd;
    if (dst === 'JPY') return usdVal * jpyRate;
    if (dst === 'GBP') return usdVal / gbpUsd;
    return usdVal;
  },
  set(val) {
    const norm = (val === 'USD' || val === 'EUR' || val === 'NATIVE') ? val : 'NATIVE';
    const isDemo = typeof isDemoUser === 'function' && isDemoUser();
    try {
      if (isDemo) sessionStorage.setItem('demo_display_ccy', norm);
      else localStorage.setItem('global_display_ccy', norm);
    } catch (_) {}
    const m = document.getElementById('base-ccy');
    const d = document.getElementById('desk-base-ccy');
    if (m && m.value !== norm) { m.value = norm; m.dispatchEvent(new Event('change')); }
    if (d && d.value !== norm) d.value = norm;
    window._proIntelCache = {};
  }
};
function getGlobalDisplayCcy() { return window.GlobalCurrency.getTarget(); }
function convertGlobalCcy(amount, fromCcy, toCcy) { return window.GlobalCurrency.convert(amount, fromCcy, toCcy); }
function setDisplayCcy(val) { window.GlobalCurrency.set(val); }
document.addEventListener('DOMContentLoaded', () => {
  applyUiTheme(localStorage.getItem('ui_theme') || 'light');
  const savedCcy = localStorage.getItem('global_display_ccy');
  const m = document.getElementById('base-ccy');
  const d = document.getElementById('desk-base-ccy');
  if (m && savedCcy && (savedCcy === 'USD' || savedCcy === 'EUR' || savedCcy === 'NATIVE')) {
    m.value = savedCcy;
  }
  if (m && d) {
    d.value = m.value;
    m.addEventListener('change', () => {
      try { localStorage.setItem('global_display_ccy', m.value); } catch (_) {}
      d.value = m.value;
      window._proIntelCache = {};
      const proCard = document.getElementById('an-pro-risk-card');
      if (proCard && typeof renderProPortfolioIntelCard === 'function') {
        renderProPortfolioIntelCard(proCard, getGlobalDisplayCcy(), true);
      }
    });
  }
});
const mktTag = (s, t) => t === 'Forex' ? 'FX' : t === 'Crypto' ? '24/7' : t === 'Index' ? 'IDX' : (s.includes('.') ? s.split('.').pop() : 'US');
const ccySym = c => ({ USD: '$', EUR: '€', GBP: '£', JPY: '¥', CHF: 'CHF ' }[c] || (c + ' '));
const hCcy = h => (h.asset_type === 'Forex' && h.symbol.length === 6 ? h.symbol.slice(3) : (h.currency || 'USD')).toUpperCase();
const ccyBadge = c => '<span style="font-size:0.74em;font-weight:700;letter-spacing:0.03em;opacity:0.88">' + String(c || 'USD').toUpperCase() + '</span>';
const fmtCcy = (valStr, c) => '<span style="white-space:nowrap">' + valStr + ' ' + ccyBadge(c) + '</span>';
const cleanDec = v => { const s = String(v || '').trim().replace(/\s+/g, ''); return /^\d{1,3}(,\d{3})+(\.\d+)?$/.test(s) ? s.replace(/,/g, '') : s.replace(/,/g, '.'); };
const fmt = n => Number(n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const fmtPnl = v => Math.abs(Number(v) || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const symIn = document.getElementById('symbol'), buyIn = document.getElementById('avg_buy_price'), acList = document.getElementById('ac-list'), baseSel = document.getElementById('base-ccy');
baseSel.value = localStorage.getItem('base_ccy') || 'USD';

baseSel.onchange = () => {
  const isD = typeof isDemoUser === 'function' && isDemoUser();
  try {
    if (isD) sessionStorage.setItem('demo_base_ccy', baseSel.value);
    else localStorage.setItem('base_ccy', baseSel.value);
  } catch (_) {}
  const d = document.getElementById('desk-base-ccy'); if (d) d.value = baseSel.value;
  const a = document.getElementById('acct-ccy-sel'); if (a) a.value = baseSel.value;
  if (window.currentUserObj && !isD) fetch('/portfolio/api/account/profile', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: window.currentUserObj.name || window.currentUserObj.email || 'Trader', display_currency: baseSel.value }) }).catch(() => {});
  load();
};
document.getElementById('asset_type').onchange = e => { document.getElementById('quantity').placeholder = e.target.value === 'Forex' ? 'Volume' : 'Quantity'; };
let acTimer = null;
function applyPick(it) {
  symIn.value = it.symbol; document.getElementById('asset_type').value = it.asset_type; document.getElementById('quantity').placeholder = it.asset_type === 'Forex' ? 'Volume' : 'Quantity';
  window.pickedCurrency = it.currency || '';
  window._pickedUnitPrice = it.price != null ? Number(cleanDec(String(it.price))) : 0;
  if (it.price != null) buyIn.value = it.price;
  updateAddOrderPreview();
  renderMktNotice('add-mkt-notice', it);
  acList.style.display = 'none';
}
symIn.oninput = () => {
  renderMktNotice('add-mkt-notice', null);
  clearTimeout(acTimer); const q = symIn.value.trim();
  if (q.length < 2) { acList.style.display = 'none'; return; }
  acTimer = setTimeout(async () => {
    const res = await fetch('/portfolio/api/search?q=' + encodeURIComponent(q)); if (!res.ok) return;
    const items = await res.json(); if (!items.length) { acList.style.display = 'none'; return; }
    window.lastSearchQuery = q;
    window.lastSearchItems = items;
    const vis = items.slice(0, 5);
    const rowsHtml = vis.map((it, i) => {
      const [mkt, title] = it.name.includes('|') ? it.name.split('|', 2) : ['', it.name];
      const px = it.price != null ? '<strong>' + fmtCcy(it.price, it.currency) + '</strong>' : '';
      const tag = (mkt && mkt !== 'INTL' && mkt !== 'GLOBAL') ? mkt : it.asset_type;
      const upT = title.toUpperCase();
      const baseS = String(it.symbol || '').replace(/^[^A-Z0-9]+/i, '').toUpperCase().split('.').at(0); const isPref = /\b(?:PREFERRED|DEPOSITARY|CONVERTIBLE)\b/.test(upT); const clsM = isPref ? null : (upT.match(/\b(?:CLASS|CL)\s+([A-Z0-9]+)\b/) || baseS.match(/-([ABC])$/)); const clsTag = isPref ? '<span class="pill" style="color:#f59e0b;border-color:rgba(245,158,11,.45)">PREFERRED</span>' : (clsM ? '<span class="pill" style="color:#0284c7;border-color:rgba(2,132,199,.45)">CLASS ' + clsM.at(1) + '</span>' : ''); const levM = upT.match(/(-?\d+(?:\.\d+)?X)/);
      const isSh = /\b(SHORT|BEAR|INVERSE)\b/.test(upT) || (levM && levM[1].startsWith('-'));
      const isLg = !isSh && (/\b(LONG|BULL|ULTRA)\b/.test(upT) || Boolean(levM));
      const dirTag = (levM || isSh || isLg)
        ? '<span class="pill" style="color:' + (isSh ? '#f87171;border-color:rgba(248,113,113,.45)' : '#4ade80;border-color:rgba(74,222,128,.45)') + '">' + (levM ? levM[1].replace('-', '') + ' ' : '') + (isSh ? 'SHORT' : 'LONG') + '</span>'
        : '';
      return '<div class="ac-item" data-i="' + i + '"><div class="ac-left"><span style="display:inline-flex;align-items:center;gap:0.35rem"><strong>' + String(it.symbol || '').replace(/^[^A-Z0-9]+/i, '') + '</strong>' + clsTag + dirTag + '</span><span class="ac-name">' + title + '</span></div><div class="ac-right"><span class="pill">' + tag + '</span>' + px + '</div></div>';
    }).join('');
    const moreHtml = items.length > 5
      ? '<div id="ac-more-btn" style="padding:0.58rem 0.8rem;text-align:center;font-size:0.82rem;font-weight:700;color:#0284c7;background:#1e293b;cursor:pointer;border-top:1px solid #334155">View all ' + items.length + ' results →</div>'
      : '';
    acList.innerHTML = rowsHtml + moreHtml;
    acList.style.display = 'block';
    acList.querySelectorAll('.ac-item').forEach(el => el.onclick = () => applyPick(items[el.dataset.i]));
    const mb = document.getElementById('ac-more-btn');
    if (mb) mb.onclick = e => { e.stopPropagation(); acList.style.display = 'none'; openSearchAllModal(); };
  }, 220);
};
symIn.onblur = () => setTimeout(async () => {
  if (buyIn.value || symIn.value.trim().length < 2) return;
  const res = await fetch('/portfolio/api/search?q=' + encodeURIComponent(symIn.value.trim())); if (!res.ok) return;
  const items = await res.json();
  const exact = items.find(x => x.symbol === symIn.value.trim().toUpperCase()) || items;
  if (exact && exact.price != null) applyPick(exact);
}, 200);
document.addEventListener('click', e => { if (!e.target.closest('.sym-wrap')) acList.style.display = 'none'; });
let chartMode = localStorage.getItem('chartMode') || 'candles';

let sentimentOverlayOn = localStorage.getItem('sentimentOverlayOn') === '1';
window.sentimentHistCache = window.sentimentHistCache || {};
function syncSentimentOverlayBtn() {
  const btn = document.getElementById('sent-ov-btn'), bdg = document.getElementById('sent-ov-badge');
  if (!btn) return;
  const pro = typeof isProEnabled === 'function' && isProEnabled();
  if (!pro) {
    btn.style.display = 'none';
    if (sentimentOverlayOn) { sentimentOverlayOn = false; localStorage.setItem('sentimentOverlayOn', '0'); }
    return;
  }
  btn.style.display = 'inline-flex';
  const active = Boolean(sentimentOverlayOn);
  btn.classList.toggle('is-active', active);
  if (bdg) bdg.textContent = active ? 'ON' : 'PRO';
}
(function initSentimentOverlayBtn() {
  const btn = document.getElementById('sent-ov-btn');
  if (!btn) return;
  syncSentimentOverlayBtn();
  btn.onclick = () => {
    const pro = typeof isProEnabled === 'function' && isProEnabled();
    if (!pro) {
      if (typeof openProUpgradeModal === 'function') openProUpgradeModal('Historical Sentiment Chart Overlay');
      else alert('Historical Sentiment Chart Overlay is a PRO feature. Upgrade to PRO in Settings to unlock.');
      return;
    }
    sentimentOverlayOn = !sentimentOverlayOn;
    localStorage.setItem('sentimentOverlayOn', sentimentOverlayOn ? '1' : '0');
    syncSentimentOverlayBtn();
    if (typeof loadHistory === 'function') loadHistory();
  };
})();
function buildSentimentOverlaySvg(h, viewPts, plotL, plotR, plotT, plotB, candleW) {
  const legEl = document.getElementById('d-sent-ov-legend');
  const pro = typeof isProEnabled === 'function' && isProEnabled();
  syncSentimentOverlayBtn();
  if (!pro || !sentimentOverlayOn || !viewPts || viewPts.length < 2) { if (legEl) legEl.style.display = 'none'; return ''; }
  const cacheKey = (h.symbol || '') + '|' + (h.asset_type || '');
  const entry = window.sentimentHistCache[cacheKey];
  if (!entry && !window._sentOvFetching) {
    window._sentOvFetching = cacheKey;
    fetch('/portfolio/api/sentiment?symbol=' + encodeURIComponent(h.symbol || '') + '&asset_type=' + encodeURIComponent(h.asset_type || '') + '&name=' + encodeURIComponent(h.name || ''))
      .then(r => r.ok ? r.json() : null)
      .then(sd => { window._sentOvFetching = null; if (sd) { window.sentimentHistCache[cacheKey] = sd; if (sentimentOverlayOn && activeHolding && activeHolding.symbol === h.symbol) loadHistory(); } })
      .catch(() => { window._sentOvFetching = null; });
    if (legEl) { legEl.style.display = 'flex'; legEl.innerHTML = '<span>Loading historical Fear &amp; Greed + COT regime overlay…</span>'; }
    return '';
  }
  const hist = (entry && Array.isArray(entry.history)) ? entry.history : [];
  const step = candleW / viewPts.length;
  const findMacroSent = ts => {
    let best = null, bd = Infinity;
    for (let k = 0; k < hist.length; k++) {
      const df = Math.abs(hist[k].ts - ts);
      if (df < bd) { bd = df; best = hist[k]; }
    }
    return (best && bd <= 5 * 86400) ? best : null;
  };
  const barTechScore = idx => {
    const win = Math.min(14, idx);
    if (win < 3) return null;
    let gains = 0, losses = 0;
    for (let j = idx - win + 1; j <= idx; j++) {
      const diff = viewPts[j].close - viewPts[j - 1].close;
      if (diff >= 0) gains += diff; else losses -= diff;
    }
    const rs = losses === 0 ? 100 : (100 - (100 / (1 + gains / losses)));
    const baseIdx = Math.max(0, idx - 15);
    const basePx = viewPts[baseIdx].close || viewPts[idx].close;
    const momPct = basePx > 0 ? ((viewPts[idx].close - basePx) / basePx) * 100 : 0;
    const momSc = Math.max(5, Math.min(95, 50 + momPct * 4.2));
    return Math.round((rs * 0.6 + momSc * 0.4) * 10) / 10;
  };
  let bands = '', markers = '', fearCnt = 0, greedCnt = 0, lastZone = '';
  const sparkPts = [];
  for (let i = 0; i < viewPts.length; i++) {
    const p = viewPts[i];
    const mSent = findMacroSent(p.ts);
    const tSc = barTechScore(i);
    let score = null, srcTxt = '', lblTxt = '';
    if (h.asset_type === 'Crypto' && mSent) {
      score = tSc != null ? Math.round((mSent.score * 0.65 + tSc * 0.35) * 10) / 10 : mSent.score;
      srcTxt = mSent.source + (tSc != null ? ' + RSI-14' : '');
    } else if (mSent && tSc != null) {
      score = Math.round((tSc * 0.58 + mSent.score * 0.42) * 10) / 10;
      srcTxt = (h.symbol || 'Ticker') + ' RSI/Mom + ' + mSent.source;
    } else if (mSent) {
      score = mSent.score;
      srcTxt = mSent.source;
    } else if (tSc != null) {
      score = tSc;
      srcTxt = (h.symbol || 'Ticker') + ' RSI-14 + Momentum';
    }
    if (score == null) continue;
    lblTxt = score <= 25 ? 'Extreme Fear' : (score <= 34 ? 'Fear' : (score < 66 ? 'Neutral' : (score < 76 ? 'Greed' : 'Extreme Greed')));
    const x = plotL + i * step + step / 2;
    const sy = plotB - ((Math.max(0, Math.min(100, score)) / 100) * (plotB - plotT));
    sparkPts.push(x.toFixed(1) + ',' + sy.toFixed(1));
    const zone = score <= 32 ? 'FEAR' : (score >= 68 ? 'GREED' : 'NEUT');
    const isL = document.documentElement.classList.contains('light-theme');
    if (zone === 'FEAR') { fearCnt++; bands += '<rect x="' + (x - step / 2).toFixed(1) + '" y="' + plotT + '" width="' + (step + 0.5).toFixed(1) + '" height="' + (plotB - plotT) + '" fill="#22c55e" fill-opacity="' + (isL ? '0.10' : '0.14') + '"/>'; }
    else if (zone === 'GREED') { greedCnt++; bands += '<rect x="' + (x - step / 2).toFixed(1) + '" y="' + plotT + '" width="' + (step + 0.5).toFixed(1) + '" height="' + (plotB - plotT) + '" fill="#ef4444" fill-opacity="' + (isL ? '0.10' : '0.14') + '"/>'; }
    if (zone !== 'NEUT' && zone !== lastZone) {
      const dtStr = new Date(p.ts * 1000).toLocaleDateString([], { day: '2-digit', month: 'short', year: '2-digit' });
      const isF = zone === 'FEAR';
      const mCol = isF ? '#16a34a' : '#dc2626';
      const pBg = isF ? '#dcfce7' : '#fee2e2';
      const pTx = isF ? '#14532d' : '#7f1d1d';
      const my = isF ? (plotB - 12) : (plotT + 14), tag = 'F&G ' + Math.round(score);
      const bx = Math.max(plotL + 28, Math.min(plotR - 30, x));
      markers += '<g style="cursor:help"><title>' + dtStr + ' · ' + srcTxt + ': ' + Math.round(score) + ' (' + lblTxt + ')</title>'
        + '<circle cx="' + x.toFixed(1) + '" cy="' + sy.toFixed(1) + '" r="3.8" fill="' + (isF ? '#22c55e' : '#ef4444') + '" stroke="' + (isL ? '#ffffff' : '#0f172a') + '" stroke-width="1.3"/>'
        + '<rect x="' + (bx - 25).toFixed(1) + '" y="' + (my - 9).toFixed(1) + '" width="50" height="16" rx="4" fill="' + pBg + '" fill-opacity="1" stroke="' + mCol + '" stroke-width="1.15"/>'
        + '<text x="' + bx.toFixed(1) + '" y="' + (my + 2).toFixed(1) + '" text-anchor="middle" fill="' + pTx + '" style="fill:' + pTx + '!important" font-size="9.5" font-weight="700">' + tag + '</text></g>';
    }
    lastZone = zone;
  }
  const sparkCol = document.documentElement.classList.contains('light-theme') ? '#0284c7' : '#38bdf8';
  const spark = sparkPts.length > 1 ? '<polyline fill="none" stroke="' + sparkCol + '" stroke-width="2" stroke-opacity="0.85" stroke-dasharray="4,2" points="' + sparkPts.join(' ') + '"/>' : '';
  if (legEl) {
    const cotNote = (entry && entry.cot_breakdown && entry.cot_breakdown.length) ? (' · COT: ' + entry.cot_breakdown.slice(0, 2).map(c => c[0].replace('CFTC COT · ', '') + ' ' + c[1] + '% Bull').join(' | ')) : '';
    legEl.style.display = 'flex';
    legEl.innerHTML = '<div style="display:flex;align-items:center;gap:0.65rem;flex-wrap:wrap">'
      + '<span class="sov-curve">● Sentiment Curve (0–100)</span>'
      + '<span class="sov-fear">▮ Fear (≤32 · ' + fearCnt + ' bars)</span>'
      + '<span class="sov-greed">▮ Greed (≥68 · ' + greedCnt + ' bars)</span>'
      + '<span class="sov-src">' + ((entry && entry.source_label) || 'RSI-14 + Macro F&G') + cotNote + '</span></div>'
      + '<span class="sov-hint">Hover regime tags for details</span>';
  }
  return bands + spark + markers;
}

const sheetBg = document.getElementById('sheet-bg'), sheetBox = document.getElementById('sheet-box');
const closeSheet = () => sheetBg.classList.remove('open');
document.getElementById('tf-btn').onclick = () => {
  const tfs = new Array(new Array('1m','1M'),new Array('5m','5M'),new Array('15m','15M'),new Array('1h','1H'),new Array('4h','4H'),new Array('1d','1D'),new Array('1w','1W'),new Array('1mo','1MO'),new Array('6mo','6MO'),new Array('1y','1Y'));
  sheetBox.innerHTML = '<div style="display:flex;justify-content:space-between;align-items:center"><strong>Timeframe</strong><button type="button" class="del" style="background:#334155" onclick="closeSheet()">✕</button></div><div class="tf-grid">' +
    tfs.map(([v, l]) => '<button type="button" class="tf-opt' + (activeRange === v ? ' active' : '') + '" data-r="' + v + '">' + l + '</button>').join('') + '</div>';
  sheetBox.querySelectorAll('.tf-opt').forEach(b => b.onclick = e => {
    e.preventDefault(); e.stopPropagation();
    window._sheetClosedTs = Date.now();
    activeRange = b.dataset.r; document.getElementById('tf-lbl').textContent = b.textContent; closeSheet(); loadHistory();
  });
  sheetBg.classList.add('open');
};
document.getElementById('dots-btn').onclick = () => {
  const modes = [['candles','Candlesticks'],['line','Line Chart']];
  sheetBox.innerHTML = '<div style="display:flex;justify-content:space-between;align-items:center"><strong>Chart Style</strong><button type="button" class="del" style="background:#334155" onclick="closeSheet()">✕</button></div>' +
    modes.map(([m, l]) => '<button type="button" class="mode-opt' + (chartMode === m ? ' active' : '') + '" data-m="' + m + '"><span>' + l + '</span><span>' + (chartMode === m ? '✓' : '') + '</span></button>').join('');
  sheetBox.querySelectorAll('.mode-opt').forEach(b => b.onclick = () => {
    chartMode = b.dataset.m; localStorage.setItem('chartMode', chartMode); closeSheet(); loadHistory();
  });
  sheetBg.classList.add('open');
};
let activeHolding = null, activeRange = '1d', dcaMode = false;
const holdingsMap = {};
let _editSnap = null;
function getEditStateSnap() {
  return ["edit-side", "edit-qty", "edit-px", "edit-sl", "edit-tp"].map(id => {
    const v = (document.getElementById(id)?.value ?? "").trim();
    return v !== "" && !Number.isNaN(Number(v)) ? String(Number(v)) : v;
  }).join("|");
}
function syncEditSaveDirty() {
  const btn = document.getElementById("edit-save");
  if (!btn) return;
  const dirty = _editSnap !== null && getEditStateSnap() !== _editSnap;
  btn.disabled = !dirty;
  btn.style.opacity = dirty ? "1" : "0.48";
  btn.style.cursor = dirty ? "pointer" : "not-allowed";
}
function nudgeNumericField(id, dir) {
  const el = document.getElementById(id);
  if (!el || el.disabled) return;
  syncSmartStep(el);
  const stepStr = el.dataset.step || el.getAttribute('step') || '0.01';
  const step = Number(stepStr) || 0.01;
  const dp = (stepStr.split('.')[1] || '').length;
  const cur = Number(cleanDec(el.value || '0')) || 0;
  const next = Math.max(0, +(cur + dir * step).toFixed(dp));
  el.value = dp > 0 ? next.toFixed(dp) : String(next);
  el.dispatchEvent(new Event('input', { bubbles: true }));
}
function initSideSteppers() {
  ["edit-qty", "edit-px", "edit-sl", "edit-tp"].forEach(id => {
    const el = document.getElementById(id);
    if (!el || el.parentElement?.classList.contains("step-wrap")) return;
    const wrap = document.createElement("div");
    wrap.className = "step-wrap";
    if (el.style.maxWidth) { wrap.style.maxWidth = el.style.maxWidth; el.style.maxWidth = ""; }
    el.parentNode.insertBefore(wrap, el);
    const minus = document.createElement("button");
    minus.type = "button"; minus.className = "step-btn"; minus.textContent = "−"; minus.tabIndex = -1;
    minus.onclick = () => nudgeNumericField(id, -1);
    const plus = document.createElement("button");
    plus.type = "button"; plus.className = "step-btn"; plus.textContent = "+"; plus.tabIndex = -1;
    plus.onclick = () => nudgeNumericField(id, 1);
    wrap.append(minus, el, plus);
  });
}
if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", initSideSteppers);
else initSideSteppers();
function syncSmartStep(el) {
  if (!el || (el.type !== 'number' && el.inputMode !== 'decimal')) return;
  const setSt = v => { el.dataset.step = v; try { el.step = v; } catch (_) {} };
  const isQty = el.id === 'quantity' || el.id === 'edit-qty';
  const atype = el.id.startsWith('edit-') ? (activeHolding?.asset_type || 'Stock') : (document.getElementById('asset_type')?.value || 'Stock');
  if (isQty) { setSt(atype === 'Crypto' ? '0.0001' : '0.01'); return; }
  const raw = String(el.value || '').trim().replace(/0+$/, '');
  const dec = raw.includes('.') ? raw.split('.')[1].length : 0;
  if (dec >= 5) setSt('0.00001');
  else if (dec === 4) setSt('0.0001');
  else if (dec === 3) setSt('0.001');
  else el.step = atype === 'Forex' ? '0.001' : '0.01';
}
document.addEventListener('focusin', e => { if (e.target && e.target.type === 'number') syncSmartStep(e.target); });
document.addEventListener('input', e => { if (e.target && e.target.type === 'number') syncSmartStep(e.target); });
function captureEditSnapshot() {
  _editSnap = getEditStateSnap();
  syncEditSaveDirty();
}
function hasRealInstrumentPosition(h) {
  if (!h) return false;
  if (!String(h.id || '').startsWith('__') && Number(h.quantity || 0) > 0 && String(h.status || '').toUpperCase() !== 'WATCH') return true;
  const norm = String(h.symbol || '').trim().replace(/^[^A-Za-z0-9]+/, '').toUpperCase();
  return Object.values(holdingsMap || {}).some(x =>
    x && !String(x.id || '').startsWith('__') && Number(x.quantity || 0) > 0
    && String(x.status || '').toUpperCase() !== 'WATCH'
    && String(x.symbol || '').trim().replace(/^[^A-Za-z0-9]+/, '').toUpperCase() === norm
  );
}
function setEditFields(h) {
  dcaMode = false;
  const hasPos = hasRealInstrumentPosition(h);
  const actBar = document.getElementById('d-act-bar');
  const drwBtn = document.getElementById('drawer-btn');
  const clsBtn = document.getElementById('close-pos-btn');
  const npBtn = document.getElementById('new-pos-btn');
  if (actBar) actBar.style.gridTemplateColumns = hasPos ? '1fr 1fr' : '1fr';
  if (drwBtn) drwBtn.style.display = hasPos ? '' : 'none';
  if (clsBtn) clsBtn.style.display = hasPos ? '' : 'none';
  if (npBtn) { npBtn.style.display = hasPos ? 'none' : ''; npBtn.classList.toggle('solo-cta', !hasPos); }
  const isOpen = (h.status || 'OPEN') === 'OPEN';
  document.getElementById('edit-title').textContent = isOpen ? 'Edit SL / TP' : 'Modify Pending Order';
  document.getElementById('dca-toggle').textContent = '+ New Position';
  const sw = document.getElementById('edit-side-wrap'); if (sw) sw.style.display = 'none';
  const qEl = document.getElementById('edit-qty'), pEl = document.getElementById('edit-px');
  const qLbl = document.getElementById('edit-qty-lbl'); if (qLbl) qLbl.textContent = h.asset_type === 'Forex' ? 'Volume' : 'Quantity';
  const dSub = document.getElementById('drawer-sub'); if (dSub) dSub.textContent = 'Order & Risk Parameters';
  const npb = document.getElementById('new-pos-btn'); if (npb) { npb.classList.remove('cancel-mode'); npb.textContent = '+ New Position'; }
  const svBtn = document.getElementById('edit-save'); if (svBtn) svBtn.textContent = 'Save Changes';
  const isFxEd = h.asset_type === 'Forex';
  qEl.value = h.quantity;
  pEl.value = isFxEd && h.avg_buy_price != null ? Number(h.avg_buy_price).toFixed(4) : h.avg_buy_price;
  qEl.disabled = isOpen; pEl.disabled = isOpen;
  qEl.style.opacity = isOpen ? '0.6' : '1'; pEl.style.opacity = isOpen ? '0.6' : '1';
  document.getElementById('edit-sl').value = h.stop_loss != null ? (isFxEd ? Number(h.stop_loss).toFixed(3) : h.stop_loss) : '';
  document.getElementById('edit-tp').value = h.take_profit != null ? (isFxEd ? Number(h.take_profit).toFixed(3) : h.take_profit) : '';
  document.getElementById('close-pos-btn').textContent = isOpen ? 'Close Position' : 'Cancel Pending Order';
  document.getElementById('edit-msg').textContent = '';
  updateOrderCalcPreview();
  captureEditSnapshot();
  if (typeof renderDetailStats === 'function' && window.lastHistData) renderDetailStats(h, window.lastHistData);
}
function updateOrderCalcPreview() {
  const box = document.getElementById('edit-calc-box');
  if (!box || !activeHolding) return;
  const realLot = String(activeHolding.id).startsWith('__') ? (Object.values(holdingsMap).find(x => x.symbol === activeHolding.symbol && !String(x.id).startsWith('__')) || activeHolding) : activeHolding;
  const side = (dcaMode ? (document.getElementById('edit-side')?.value || 'LONG') : (realLot.side || 'LONG')).toUpperCase();
  const isShort = side === 'SHORT';
  const qty = Number(cleanDec(document.getElementById('edit-qty')?.value || ''));
  const px = Number(cleanDec(document.getElementById('edit-px')?.value || ''));
  const sl = Number(cleanDec(document.getElementById('edit-sl')?.value || ''));
  const tp = Number(cleanDec(document.getElementById('edit-tp')?.value || ''));
  const isFx = activeHolding.asset_type === 'Forex';
  const mult = isFx ? 100000 : 1;
  const rFx = Number(window.lastEurUsdRate || 1) || 1;
  const targetCcy = baseSel.value === 'NATIVE' ? (window.activePortfolioCurrency || 'EUR') : baseSel.value;
  const isOpenPos = activeHolding && String(activeHolding.status || '').toUpperCase() === 'OPEN';
  const liveRef = (isOpenPos && Number(activeHolding.current_price) > 0) ? Number(activeHolding.current_price) : px;
  const fxConvPx = liveRef > 0 ? liveRef : px;
  const toAcctCalc = qAmt => {
    let usdAmt = qAmt;
    if (isFx && activeHolding.symbol.length === 6) {
      const bC = activeHolding.symbol.slice(0, 3), qC = activeHolding.symbol.slice(3);
      usdAmt = qC === 'USD' ? qAmt : (bC === 'USD' && fxConvPx > 0 ? qAmt / fxConvPx : (bC === 'EUR' && fxConvPx > 0 ? (qAmt / fxConvPx) * rFx : qAmt));
    } else {
      usdAmt = activeHolding.currency === 'EUR' ? qAmt * rFx : qAmt;
    }
    return targetCcy === 'EUR' ? usdAmt / rFx : usdAmt;
  };
  const rawFreeBp = typeof getLiveBuyingPower === 'function' ? Number(getLiveBuyingPower() || 0) : 0;
  const isPendEdit = !dcaMode && activeHolding && String(activeHolding.status || '').toUpperCase() === 'PENDING';
  const curReserved = (isPendEdit && typeof calcOrderMarginAcct === 'function')
    ? Number(calcOrderMarginAcct(activeHolding.asset_type || 'Stock', activeHolding.symbol || '', activeHolding.currency || 'USD', Number(activeHolding.quantity || 0), Number(activeHolding.avg_buy_price || 0)) || 0)
    : 0;
  const freeBp = rawFreeBp + curReserved;
  if (!(qty > 0) || !(px > 0)) {
    box.innerHTML = '<div style="display:flex;justify-content:space-between;align-items:center;gap:0.5rem;flex-wrap:wrap"><span>Enter <strong>' + (isFx ? 'Volume (lots)' : 'Quantity') + '</strong> and <strong>Price</strong> to preview margin &amp; risk.</span><span class="' + (freeBp > 0 ? 'pos' : 'neg') + '" style="font-size:0.78rem;font-weight:700">Buying Power: ' + fmtCcy(freeBp.toFixed(2), targetCcy) + '</span></div>';
    return;
  }
  const notional = toAcctCalc(qty * px * mult);
  const reqMargin = typeof calcOrderMarginAcct === 'function' ? Number(calcOrderMarginAcct(activeHolding.asset_type || 'Stock', activeHolding.symbol || '', activeHolding.currency || 'USD', qty, px) || 0) : notional;
  const checkBp = dcaMode || isPendEdit;
  const hasEnoughBp = !checkBp || reqMargin <= freeBp + 0.01;
  const pipSzCalc = isFx && activeHolding.symbol.endsWith('JPY') ? 0.01 : 0.0001;
  const pipValAcct = isFx ? toAcctCalc(pipSzCalc * qty * mult) : 0;
  const sw = window.fxSwapCache && window.fxSwapCache[activeHolding.symbol];
  const swPct = sw ? (isShort ? sw.shortPct : sw.longPct) : 0;
  const dailySwap = swPct ? (notional * (swPct / 100)) : 0;
  const slValid = (sl > 0) && (isShort ? (sl > liveRef) : (sl < liveRef));
  const tpValid = (tp > 0) && (isShort ? (tp < liveRef) : (tp > liveRef));
  const risk = slValid ? toAcctCalc((isShort ? (sl - px) : (px - sl)) * qty * mult) : null;
  const reward = tpValid ? toAcctCalc((isShort ? (px - tp) : (tp - px)) * qty * mult) : null;
  const rr = (risk != null && risk > 0 && reward != null && reward > 0) ? ('1 : ' + (reward / risk).toFixed(2)) : '—';
  const slLbl = (risk != null && risk <= 0) ? 'Locked Profit (SL)' : 'Max Loss (SL)';
  const riskTxt = (sl > 0) ? (slValid ? (risk <= 0 ? '<span class="pos">+' + fmtCcy(Math.abs(risk).toFixed(2), targetCcy) + '</span>' : '<span class="neg">-' + fmtCcy(risk.toFixed(2), targetCcy) + '</span>') : '<span style="color:#d97706">Invalid SL</span>') : '—';
  const rewTxt = (tp > 0) ? (tpValid ? '<span class="pos">+' + fmtCcy(reward.toFixed(2), targetCcy) + '</span>' : '<span style="color:#d97706">Invalid TP</span>') : '—';
  const swTxt = dailySwap !== 0 ? ((dailySwap >= 0 ? '<span class="pos">+' : '<span class="neg">-') + fmtCcy(Math.abs(dailySwap).toFixed(2), targetCcy) + '/night</span>') : 'None';
  const topLeftLbl = isFx ? ('Pip Value · ' + Math.round(qty * mult).toLocaleString('en-US') + ' units') : 'Contract Notional';
  const topLeftVal = isFx ? (fmtCcy(pipValAcct.toFixed(2), targetCcy) + ' / pip') : fmtCcy(notional.toFixed(2), targetCcy);
  const marginLbl = dcaMode ? 'Required Margin' : 'Position Margin';
  const mCls = checkBp ? (hasEnoughBp ? 'pos' : 'neg') : '';
  const bpRow = '<div class="calc-row"><span style="opacity:0.82">' + marginLbl + '</span><strong class="' + mCls + '">' + fmtCcy(reqMargin.toFixed(2), targetCcy) + '</strong></div><div class="calc-row"><span style="opacity:0.82">Buying Power (Avail.)</span><strong class="' + (freeBp > 0 ? 'pos' : 'neg') + '">' + fmtCcy(freeBp.toFixed(2), targetCcy) + '</strong></div>';
  box.innerHTML = '<div class="calc-grid">' + bpRow + '<div class="calc-row"><span style="opacity:0.82">' + topLeftLbl + '</span><strong>' + topLeftVal + '</strong></div><div class="calc-row"><span style="opacity:0.82">Risk : Reward</span><strong class="calc-rr-val">' + rr + '</strong></div><div class="calc-row"><span style="opacity:0.82">' + slLbl + '</span><strong>' + riskTxt + '</strong></div><div class="calc-row"><span style="opacity:0.82">Target Profit (TP)</span><strong>' + rewTxt + '</strong></div><div class="calc-row calc-full"><span style="opacity:0.82">Est. Overnight Swap</span><strong>' + swTxt + '</strong></div></div>';
}
['edit-side', 'edit-qty', 'edit-px', 'edit-sl', 'edit-tp'].forEach(id => {
  const el = document.getElementById(id);
  if (el) el.addEventListener(id === 'edit-side' ? 'change' : 'input', () => { updateOrderCalcPreview(); syncEditSaveDirty(); });
});
function enterNewPosMode() {
  if (!activeHolding) return;
  dcaMode = true;
  const qEl = document.getElementById('edit-qty'), pEl = document.getElementById('edit-px');
  const qLbl = document.getElementById('edit-qty-lbl'); if (qLbl) qLbl.textContent = activeHolding.asset_type === 'Forex' ? 'Volume' : 'Quantity';
  document.getElementById('edit-title').textContent = 'New Position (' + String(activeHolding.symbol || '').replace(/^[^A-Z0-9]+/i, '') + ')';
  const dSub = document.getElementById('drawer-sub'); if (dSub) {
    const bpHdr = typeof getLiveBuyingPower === 'function' ? Number(getLiveBuyingPower() || 0) : 0;
    const ccyHdr = baseSel.value === 'NATIVE' ? (window.activePortfolioCurrency || 'EUR') : baseSel.value;
    dSub.innerHTML = 'New Order on ' + escH(String(activeHolding.symbol || '').replace(/^[^A-Z0-9]+/i, '')) + ' <span class="bp-hdr-pill ' + (bpHdr > 0 ? 'pos' : 'neg') + '" style="margin-left:0.5rem;padding:0.14rem 0.5rem;border-radius:999px;font-size:0.74rem;font-weight:700">Buying Power: ' + fmtCcy(bpHdr.toFixed(2), ccyHdr) + '</span>';
  }
  const dcaTog = document.getElementById('dca-toggle');
  if (dcaTog) dcaTog.style.display = 'none';
  const actBar = document.getElementById('d-act-bar');
  const drwBtn = document.getElementById('drawer-btn');
  const clsBtn = document.getElementById('close-pos-btn');
  const npb = document.getElementById('new-pos-btn');
  if (actBar) actBar.style.gridTemplateColumns = '1fr';
  if (drwBtn) drwBtn.style.display = 'none';
  if (clsBtn) clsBtn.style.display = 'none';
  if (npb) { npb.style.display = ''; npb.classList.add('cancel-mode'); npb.textContent = '✕ Cancel New Order'; }
  const svBtn = document.getElementById('edit-save'); if (svBtn) svBtn.textContent = 'Place Order';
  const sw = document.getElementById('edit-side-wrap'); if (sw) { sw.style.display = 'block'; document.getElementById('edit-side').value = activeHolding.side || 'LONG'; }
  qEl.disabled = false; pEl.disabled = false; qEl.style.opacity = '1'; pEl.style.opacity = '1';
  qEl.value = ''; pEl.value = activeHolding.current_price ?? activeHolding.avg_buy_price;
  document.getElementById('edit-sl').value = ''; document.getElementById('edit-tp').value = '';
  document.getElementById('edit-msg').textContent = '';
  updateOrderCalcPreview();
  toggleEditDrawer(true);
}
document.getElementById('new-pos-btn').onclick = () => {
  if (!activeHolding) return;
  if (dcaMode && document.getElementById('edit-drawer').style.display !== 'none') { setEditFields(activeHolding); toggleEditDrawer(false); }
  else { enterNewPosMode(); }
};
document.getElementById('dca-toggle').onclick = () => {
  if (!activeHolding) return;
  if (!dcaMode) enterNewPosMode();
  else setEditFields(activeHolding);
};
function checkSlTpDir(side, refPx, slStr, tpStr) {
  const isShort = (side || 'LONG').toUpperCase() === 'SHORT';
  const sl = slStr ? Number(slStr) : 0, tp = tpStr ? Number(tpStr) : 0;
  if (sl > 0 && refPx > 0) {
    if (!isShort && sl >= refPx) return 'For LONG positions, Stop Loss must be below entry price.';
    if (isShort && sl <= refPx) return 'For SHORT positions, Stop Loss must be above entry price.';
  }
  if (tp > 0 && refPx > 0) {
    if (!isShort && tp <= refPx) return 'For LONG positions, Take Profit must be above entry price.';
    if (isShort && tp >= refPx) return 'For SHORT positions, Take Profit must be below entry price.';
  }
  return '';
}
document.getElementById('edit-save').onclick = async () => {
  if (!activeHolding) return;
  const msgEl = document.getElementById('edit-msg'); msgEl.classList.remove('ok-banner'); msgEl.style.removeProperty('color'); msgEl.textContent = '';
  ['edit-qty', 'edit-px', 'edit-sl', 'edit-tp'].forEach(id => document.getElementById(id)?.classList.remove('field-err'));
  const qRaw = cleanDec(document.getElementById('edit-qty').value), pRaw = cleanDec(document.getElementById('edit-px').value);
  const qIn = Number(qRaw), pIn = Number(pRaw);
  const badQty = !(qIn > 0), badPx = !(pIn > 0);
  if (badQty || badPx) {
    if (badQty) document.getElementById('edit-qty')?.classList.add('field-err');
    if (badPx) document.getElementById('edit-px')?.classList.add('field-err');
    msgEl.style.color = '#ef4444';
    msgEl.textContent = 'Please fill in the highlighted mandatory fields (' + [badQty ? 'Quantity' : '', badPx ? 'Entry / Trigger Price' : ''].filter(Boolean).join(' & ') + ') with positive numbers.';
    return;
  }
  const slVal = cleanDec(document.getElementById('edit-sl').value) || null, tpVal = cleanDec(document.getElementById('edit-tp').value) || null;
  const realLot = String(activeHolding.id).startsWith('__') ? (Object.values(holdingsMap).find(x => x.symbol === activeHolding.symbol && !String(x.id).startsWith('__')) || activeHolding) : activeHolding;
  const isOpenPos = !dcaMode && realLot.status === 'OPEN';
  const sendQty = isOpenPos ? String(realLot.quantity) : qRaw;
  const sendPx = isOpenPos ? String(realLot.avg_buy_price) : pRaw;
  const chkSide = dcaMode ? (document.getElementById('edit-side').value || 'LONG') : (realLot.side || 'LONG');
  const chkPx = isOpenPos ? Number(activeHolding.current_price ?? activeHolding.avg_buy_price) : pIn;
  const dirErr = checkSlTpDir(chkSide, chkPx, slVal, tpVal);
  if (dirErr) {
    if (dirErr.includes('Stop Loss')) document.getElementById('edit-sl')?.classList.add('field-err');
    if (dirErr.includes('Take Profit')) document.getElementById('edit-tp')?.classList.add('field-err');
    msgEl.style.color = '#ef4444'; msgEl.textContent = dirErr; return;
  }
  const res = dcaMode
    ? await fetch('/portfolio/api/holdings', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ symbol: activeHolding.symbol, asset_type: activeHolding.asset_type, side: document.getElementById('edit-side').value || 'LONG', quantity: qIn.toString(), avg_buy_price: pIn.toString(), stop_loss: slVal, take_profit: tpVal, currency: activeHolding.currency, portfolio_id: window.activePortfolioId }) })
    : await fetch('/portfolio/api/holdings/' + realLot.id, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ side: chkSide, quantity: sendQty, avg_buy_price: sendPx, stop_loss: slVal, take_profit: tpVal }) });
  if (!res.ok) { msgEl.style.color = '#ef4444'; msgEl.textContent = await res.text(); return; }
  const wasDca = dcaMode, curSym = activeHolding.symbol;
  await load();
  if (wasDca) {
    const syms = Object.values(holdingsMap).filter(x => x.symbol === curSym);
    if (syms.length) activeHolding = syms.reduce((a, b) => (b.id > a.id ? b : a), syms[0]);
  }
  if (holdingsMap[activeHolding.id]) {
    activeHolding = holdingsMap[activeHolding.id];
    if (wasDca) {
      await openDetail(activeHolding.id);
      return;
    }
    setEditFields(activeHolding);
    if (typeof renderDetailStats === 'function') renderDetailStats(activeHolding, window.lastHistData || {});
    await loadHistory();
    const saveBtn = document.getElementById('edit-save');
    if (saveBtn) {
      saveBtn.textContent = wasDca ? '✓ Position Added' : '✓ Updated';
      saveBtn.style.setProperty('background', '#16a34a', 'important');
      saveBtn.style.setProperty('color', '#ffffff', 'important');
    }
    msgEl.classList.add('ok-banner'); msgEl.style.removeProperty('color'); msgEl.textContent = wasDca ? '✓ Position added' : '✓ Updated';
    setTimeout(() => {
      toggleEditDrawer(false);
      msgEl.classList.remove('ok-banner');
      msgEl.textContent = '';
      if (saveBtn) {
        saveBtn.textContent = 'Save Changes';
        saveBtn.style.removeProperty('background');
        saveBtn.style.removeProperty('color');
      }
    }, 650);
  }
};
setInterval(() => { const ae = document.activeElement; const typing = ae && /^(INPUT|SELECT|TEXTAREA)$/.test(ae.tagName); if (!document.hidden && activeHolding && !typing) loadHistory(); }, 60000);
let confirmCloseTimer = null;
document.getElementById('close-pos-btn').onclick = async function() {
  if (!activeHolding) return;
  const targetLot = String(activeHolding.id).startsWith('__')
    ? Object.values(holdingsMap).find(p => p.symbol === activeHolding.symbol && !String(p.id).startsWith('__'))
    : activeHolding;
  if (!targetLot) return;
  const isPend = targetLot.status === 'PENDING';
  if (this.dataset.armed !== '1') {
    this.dataset.armed = '1';
    this.textContent = isPend ? 'Confirm Cancel Order?' : 'Confirm Close Position?';
    this.style.removeProperty('background');
    clearTimeout(confirmCloseTimer);
    confirmCloseTimer = setTimeout(() => {
      this.dataset.armed = '';
      this.textContent = isPend ? 'Cancel Pending Order' : 'Close Position';
      this.style.removeProperty('background');
    }, 4000);
    return;
  }
  this.dataset.armed = '';
  clearTimeout(confirmCloseTimer);
  const res = await fetch('/portfolio/api/holdings/' + targetLot.id + '/close', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({}) });
  if (!res.ok) { document.getElementById('edit-msg').textContent = await res.text(); return; }
  this.textContent = isPend ? '✓ Order Cancelled' : '✓ Position Closed';
  this.style.setProperty('background', '#16a34a', 'important');
  this.style.setProperty('color', '#ffffff', 'important');
  this.style.setProperty('border-color', '#15803d', 'important');
  setTimeout(async () => {
    this.style.removeProperty('background');
    this.style.removeProperty('color');
    this.style.removeProperty('border-color');
    closeDetail();
    await load();
  }, 650);
};
function closeDetail() { try { sessionStorage.removeItem('ui_detail'); } catch (_) {} window.calShownMap = {}; window.calShowPassedMap = {};
  const bg0 = document.getElementById('detail-bg'), btn0 = document.getElementById('d-full-btn');
  document.documentElement.style.overflow = ''; document.body.style.overflow = '';
  if (bg0) bg0.classList.remove('full-view');
  if (btn0) { btn0.classList.remove('active'); btn0.style.background = '#1e293b'; btn0.style.borderColor = '#334155'; btn0.style.color = '#cbd5e1'; btn0.innerHTML = '<span class="d-f-ico" style="font-size:1.02em;line-height:1">⛶</span><span class="d-lbl">Full View</span>'; } document.getElementById('detail-bg').classList.remove('open'); document.body.style.overflow = ''; activeHolding = null; }
function toggleEditDrawer(force) {
  const d = document.getElementById('edit-drawer'), a = document.getElementById('drawer-arr');
  const show = force !== undefined ? force : d.style.display === 'none';
  d.style.display = show ? 'block' : 'none';
  if (a) a.textContent = show ? '▴' : '▾';
  if (show && activeHolding && !dcaMode) setEditFields(activeHolding);
}
function favStorageKeys() {
  if (typeof isDemoUser === 'function' && isDemoUser()) return { syms: 'fav_symbols', meta: 'fav_meta' };
  const pid = window.activePortfolioId || Number(localStorage.getItem('active_portfolio_id') || 0) || 0;
  return { syms: 'fav_symbols_' + pid, meta: 'fav_meta_' + pid };
}
function getFavSyms() {
  try { return new Set(JSON.parse(localStorage.getItem(favStorageKeys().syms) || '[]')); } catch (_) { return new Set(); }
}
function getFavMeta() {
  try { return JSON.parse(localStorage.getItem(favStorageKeys().meta) || '{}') || {}; } catch (_) { return {}; }
}
function saveFavMeta(sym, h) {
  if (!sym || !h) return;
  const key = String(sym).replace(/^[^A-Z0-9]+/i, '').toUpperCase();
  const m = getFavMeta();
  m[key] = {
    symbol: h.symbol || key,
    name: h.name || key,
    asset_type: h.asset_type || 'Stock',
    currency: h.currency || 'USD',
    price: h.current_price != null ? h.current_price : (h.price != null ? h.price : (m[key]?.price ?? null))
  };
  localStorage.setItem(favStorageKeys().meta, JSON.stringify(m));
}
async function syncFavoritesFromServer() {
  if (typeof isDemoUser === 'function' && isDemoUser()) return;
  try {
    const pid = window.activePortfolioId || Number(localStorage.getItem('active_portfolio_id') || 0) || null;
    if (!pid) return;
    const r = await fetch('/portfolio/api/favorites?portfolio_id=' + encodeURIComponent(pid));
    if (!r.ok) return;
    const srvItems = await r.json();
    const localMeta = getFavMeta();
    const srvMap = new Map(srvItems.map(it => [String(it.symbol || '').toUpperCase(), it]));
    const mergedSyms = Array.from(srvMap.keys());
    const mergedMeta = {};
    srvMap.forEach((v, k) => {
      mergedMeta[k] = {
        symbol: k,
        name: v.name || localMeta[k]?.name || k,
        asset_type: v.asset_type || localMeta[k]?.asset_type || 'Stock',
        currency: v.currency || localMeta[k]?.currency || 'USD',
        price: v.price != null ? v.price : (localMeta[k]?.price ?? null)
      };
    });
    const keys = favStorageKeys();
    localStorage.setItem(keys.syms, JSON.stringify(mergedSyms));
    localStorage.setItem(keys.meta, JSON.stringify(mergedMeta));
    syncDetailFavBtn();
    applyPosFilter();
  if (typeof bindTruncTip === 'function' && tbody) { tbody.querySelectorAll('[data-full-name]').forEach(el => { delete el.dataset.tipBound; }); bindTruncTip(tbody); }
  } catch (_) {}
}
function pushFavToServer(sym, info, remove) {
  if (typeof isDemoUser === 'function' && isDemoUser()) return;
  const pid = window.activePortfolioId || Number(localStorage.getItem('active_portfolio_id') || 0) || null;
  if (!pid) return;
  fetch('/portfolio/api/favorites', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      portfolio_id: pid,
      symbol: sym,
      name: info?.name || sym,
      asset_type: info?.asset_type || 'Stock',
      currency: info?.currency || 'USD',
      price: info?.price != null ? Number(info.price) : null,
      remove: Boolean(remove)
    })
  }).catch(() => {});
}
function removeFavSym(sym) {
  const key = String(sym || '').replace(/^[^A-Z0-9]+/i, '').toUpperCase();
  const keys = favStorageKeys();
  const s = getFavSyms();
  s.delete(key);
  localStorage.setItem(keys.syms, JSON.stringify(Array.from(s)));
  const m = getFavMeta();
  delete m[key];
  localStorage.setItem(keys.meta, JSON.stringify(m));
  pushFavToServer(key, null, true);
  syncDetailFavBtn();
  document.querySelectorAll('#rows tr[data-sym]:not(.fav-watch-row)').forEach(tr => {
    const h = holdingsMap[tr.dataset.id];
    if (h && String(h.symbol || '').replace(/^[^A-Z0-9]+/i, '').toUpperCase() === key) patchRow(tr, h);
  });
  applyPosFilter();
}
function quickAddFavSym(sym) {
  const key = String(sym || '').replace(/^[^A-Z0-9]+/i, '').toUpperCase();
  const info = getFavMeta()[key] || { symbol: key, name: key, asset_type: 'Stock', currency: 'USD', price: null };
  const formEl = document.getElementById('add-form');
  const mobBtn = document.getElementById('mob-add-btn');
  if (formEl && formEl.classList.contains('mob-hidden')) {
    formEl.classList.remove('mob-hidden');
    if (mobBtn) mobBtn.textContent = '✕ Close';
  }
  if (typeof applyPick === 'function') applyPick({ ...info, price: null });
  if (typeof buyIn !== 'undefined' && buyIn) buyIn.value = '';
  const sideSel = document.getElementById('side');
  if (sideSel) sideSel.value = 'LONG';
  const symInp = document.getElementById('symbol');
  if (symInp) {
    (formEl || symInp).scrollIntoView({ behavior: 'smooth', block: 'center' });
    setTimeout(() => {
      symInp.focus({ preventScroll: true });
      const prevBd = symInp.style.borderColor, prevSh = symInp.style.boxShadow;
      symInp.style.borderColor = '#0284c7';
      symInp.style.boxShadow = '0 0 0 3px rgba(2,132,199,0.45)';
      setTimeout(() => { symInp.style.borderColor = prevBd; symInp.style.boxShadow = prevSh; }, 1800);
    }, 120);
  }
}
function isFavSym(sym) {
  return getFavSyms().has(String(sym || '').replace(/^[^A-Z0-9]+/i, '').toUpperCase());
}
function syncDetailFavBtn() {
  const btn = document.getElementById('d-fav-btn');
  if (!btn || !activeHolding) return;
  const fav = isFavSym(activeHolding.symbol);
  btn.classList.toggle('active', fav);
  btn.style.background = '#1e293b';
  btn.style.borderColor = '#334155';
  btn.style.color = fav ? '#f59e0b' : '#cbd5e1';
  btn.innerHTML = fav
    ? '<span class="d-star" style="font-size:1.05em;line-height:1">★</span><span class="d-lbl">Favorited</span>'
    : '<span class="d-star" style="color:#94a3b8;font-size:1.05em;line-height:1">☆</span><span class="d-lbl">Favorite</span>';
}
function toggleDetailFav() {
  if (!activeHolding) return;
  const sym = String(activeHolding.symbol || '').replace(/^[^A-Z0-9]+/i, '').toUpperCase();
  const s = getFavSyms();
  if (s.has(sym)) {
    s.delete(sym);
    const m = getFavMeta();
    delete m[sym];
    localStorage.setItem(favStorageKeys().meta, JSON.stringify(m));
    pushFavToServer(sym, null, true);
  } else {
    s.add(sym);
    saveFavMeta(sym, activeHolding);
    pushFavToServer(sym, getFavMeta()[sym], false);
  }
  localStorage.setItem(favStorageKeys().syms, JSON.stringify(Array.from(s)));
  syncDetailFavBtn();
  document.querySelectorAll('#rows tr[data-sym]:not(.fav-watch-row)').forEach(tr => {
    const h = holdingsMap[tr.dataset.id];
    if (h && String(h.symbol || '').replace(/^[^A-Z0-9]+/i, '').toUpperCase() === sym) patchRow(tr, h);
  });
  applyPosFilter();
}
function toggleDetailFullView() {
  const bg = document.getElementById('detail-bg'), btn = document.getElementById('d-full-btn');
  if (!bg || !btn) return;
  const full = bg.classList.toggle('full-view');
  btn.classList.toggle('active', full);
  btn.style.background = full ? 'rgba(2,132,199,0.18)' : '#1e293b';
  btn.style.borderColor = full ? '#0284c7' : '#334155';
  btn.style.color = full ? '#38bdf8' : '#cbd5e1';
  btn.innerHTML = full ? '<span class="d-f-ico" style="font-size:1.02em;line-height:1">↙</span><span class="d-lbl">Exit Full</span>' : '<span class="d-f-ico" style="font-size:1.02em;line-height:1">⛶</span><span class="d-lbl">Full View</span>';
  if (activeHolding) { loadHistory(); setTimeout(() => { if (activeHolding) loadHistory(); }, 60); }
}
async function openRelatedListings() {
  if (!activeHolding) return;
  const h = activeHolding;
  const cleanSym = String(h.symbol || '').replace(/^[^A-Z0-9]+/i, '').toUpperCase();
  const baseTicker = cleanSym.split('.')[0].split('-')[0];
  let rawTitle = (window.lastHistData && (window.lastHistData.long_name || window.lastHistData.short_name || window.lastHistData.name)) || '';
  if (!rawTitle && h.asset_type === 'Stock') {
    const seedRes = await fetch('/portfolio/api/search?q=' + encodeURIComponent(baseTicker)).then(r => r.ok ? r.json() : []).catch(() => []);
    const exactSeed = seedRes.find(it => String(it.symbol || '').toUpperCase() === cleanSym) || seedRes.find(it => String(it.symbol || '').toUpperCase().split('.')[0] === baseTicker);
    if (exactSeed && exactSeed.name) {
      rawTitle = exactSeed.name.includes('|') ? exactSeed.name.split('|', 2)[1] : exactSeed.name;
    }
  }
  const levRe = /\b(2X|3X|4X|5X|-1X|-2X|-3X|SHORT|BEAR|BULL|ULTRA|INVERSE|LEVERAGED|DAILY|WISDOMTREE|GRANITESHARES|DIREXION|PROSHARES|LEVERAGE\s+SHARES|ETP|ETN|TRACKER|CERTIFICATE|WARRANT|TURBO)\b/i;
  const isCurEtp = levRe.test(rawTitle) || /^[0-9]+L?[A-Z]{2,4}\./.test(cleanSym);
  const etpUnderlying = rawTitle
    .replace(/\b(WISDOMTREE|GRANITESHARES|DIREXION|PROSHARES|LEVERAGE\s+SHARES|DAILY|LONG|SHORT|BEAR|BULL|ULTRA|INVERSE|LEVERAGED|ETP|ETN|TRACKER|2X|3X|4X|5X|-1X|-2X|-3X|PLC|INC|CORP|CORPORATION|LIMITED|LTD)\b[.,]*/gi, '')
    .trim().split(/\s+/).filter(w => w.length >= 3).slice(0, 2).join(' ');
  const corpWord = (isCurEtp ? etpUnderlying : rawTitle)
    .replace(/\b(CORPORATION|CORP|INC|INCORPORATED|PLC|LIMITED|LTD|SE|SA|NV|AG|HOLDINGS|GROUP|CO|COMPANY|CLASS\s+[A-Z]|COMMON\s+STOCK)\b[.,]*/gi, '')
    .trim().split(/\s+/).slice(0, 2).join(' ');
  let queries = [baseTicker];
  if (h.asset_type === 'Stock') {
    if (isCurEtp && corpWord.length >= 3) {
      const und = corpWord.toUpperCase() === 'SPCX' ? 'SpaceX' : corpWord;
      queries = ['Leverage Shares ' + und, 'GraniteShares ' + und, 'WisdomTree ' + und, 'Direxion ' + und, 'T-REX ' + und, 'Defiance ' + und, und + ' 3x', und + ' 2x', und, corpWord, baseTicker];
    }
    else if (corpWord.length >= 3 && corpWord.toUpperCase() !== baseTicker) queries = [corpWord, baseTicker];
  }
  if (h.asset_type === 'Forex' && cleanSym.length === 6) {
    const b3 = cleanSym.slice(0, 3);
    const ccys = ['USD', 'EUR', 'GBP', 'JPY', 'CHF', 'CAD', 'AUD', 'NZD', 'BGN', 'PLN', 'SEK'].filter(c => c !== b3);
    queries = [b3, ...ccys.map(c => b3 + c), ...ccys.map(c => c + b3)];
  }
  if (h.asset_type === 'Crypto') queries = [baseTicker + '-USD', baseTicker + '-EUR', baseTicker + '-GBP', baseTicker + '-JPY', baseTicker + '-CHF', baseTicker + '-AUD', baseTicker + '-CAD', baseTicker];
  const idxFamilies = [
    { re: /\b(GSPC|SPX|US500|SP500|S&P\s*500)\b/i, syms: ['US500', 'SPY', 'VOO', 'IVV', 'CSPX.L', 'SXR8.DE'] },
    { re: /\b(NDX|IXIC|NAS100|US100|NASDAQ)\b/i, syms: ['NAS100', 'QQQ', 'QQQM', 'EQQQ.L', 'SXRV.DE'] },
    { re: /\b(DJI|US30|DJ30|DOW)\b/i, syms: ['US30', 'DIA', 'CIND.L'] },
    { re: /\b(GDAXI|DE40|GER40|DAX)\b/i, syms: ['DE40', 'EXS1.DE', 'DBXD.DE'] },
    { re: /\b(FTSE|UK100|FTSE\s*100)\b/i, syms: ['UK100', 'ISF.L', 'VUKE.L'] },
    { re: /\b(FCHI|FRA40|CAC)\b/i, syms: ['FRA40', 'CAC.PA'] },
    { re: /\b(STOXX50E|EU50|ESTX50)\b/i, syms: ['EU50', 'EXW1.DE', 'SX5E.PA'] },
    { re: /\b(N225|JP225|NIKKEI)\b/i, syms: ['JP225', 'EWJ'] },
    { re: /\b(HSI|HK50|HANG\s*SENG)\b/i, syms: ['HK50', '2800.HK'] },
  ];
  const matchedIdxFam = h.asset_type === 'Index' ? idxFamilies.find(f => f.re.test(cleanSym) || f.re.test(rawTitle)) : null;
  if (h.asset_type === 'Index') queries = matchedIdxFam ? matchedIdxFam.syms : [cleanSym];

  sheetBox.innerHTML = '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:0.55rem"><strong>' + (isCurEtp ? 'Related ETPs | ' : 'Official Listings | ') + cleanSym + '</strong><button type="button" class="del" style="background:#334155" onclick="closeSheet()">✕</button></div><div class="rel-spin" aria-label="Loading"></div>';
  sheetBg.classList.add('open');

  const seen = new Set(), all = [];
  const results = await Promise.all(queries.map(q => fetch('/portfolio/api/search?q=' + encodeURIComponent(q)).then(r => r.ok ? r.json() : []).catch(() => [])));
  results.forEach(arr => arr.forEach(it => { if (!seen.has(it.symbol)) { seen.add(it.symbol); all.push(it); } }));

  const filtered = all.filter(it => {
    if (h.asset_type === 'Crypto') {
      const uS = String(it.symbol || '').toUpperCase();
      return (it.asset_type === 'Crypto' || uS.startsWith(baseTicker + '-')) && uS.split('-')[0] === baseTicker;
    }
    const upSym = String(it.symbol || '').toUpperCase();
    if (/^[A-Z]{2}[0-9A-Z]{9}[0-9](\.|$)/.test(upSym)) return false;
    if (h.asset_type === 'Index') {
      const [mkt, title] = it.name.includes('|') ? it.name.split('|', 2) : ['', it.name];
      const upTitle = (title || '').toUpperCase();
      if (levRe.test(upTitle)) return false;
      if (matchedIdxFam) return matchedIdxFam.syms.includes(upSym) || upSym === cleanSym;
      return it.asset_type === 'Index' && (upSym === cleanSym || upSym.startsWith(baseTicker));
    }

    if (it.asset_type !== h.asset_type) return false;
    const [mkt, title] = it.name.includes('|') ? it.name.split('|', 2) : ['', it.name];
    const upTitle = (title || '').toUpperCase();
    const itemIsEtp = levRe.test(upTitle) || /^[0-9]+L?[A-Z]{2,4}\./.test(upSym);
    if (isCurEtp) {
      if (!itemIsEtp) return false;
      return corpWord.length >= 3 ? (upTitle.includes(corpWord.toUpperCase()) || upSym.includes(baseTicker)) : upSym.startsWith(baseTicker);
    }
    if (itemIsEtp) return false;
    if (h.asset_type === 'Stock') {
      if (corpWord.length >= 3) return upTitle.includes(corpWord.toUpperCase()) || upSym.startsWith(baseTicker);
      return upSym.split('.')[0] === baseTicker;
    }
    if (h.asset_type === 'Forex') return upSym.includes(cleanSym.slice(0, 3)) && upSym.length === 6;
    return true;
  });

  filtered.sort((a, b) => {
    const sA = String(a.symbol || '').toUpperCase();
    const sB = String(b.symbol || '').toUpperCase();
    if (sA === cleanSym) return -1;
    if (sB === cleanSym) return 1;
    if (h.asset_type === 'Forex') {
      const b3 = cleanSym.slice(0, 3);
      const pA = sA.startsWith(b3) ? 0 : 1;
      const pB = sB.startsWith(b3) ? 0 : 1;
      if (pA !== pB) return pA - pB;
    }
    return 0;
  });
  window.lastRelatedItems = filtered;
  const rowsHtml = filtered.length ? filtered.map((it, idx) => {
    const [mkt, title] = it.name.includes('|') ? it.name.split('|', 2) : ['', it.name];
    const tag = (mkt && mkt !== 'INTL' && mkt !== 'GLOBAL' && mkt !== 'Stock') ? mkt : '';
    const upT = String(title || '').toUpperCase();
    const multM = upT.match(/(?:^|[^0-9A-Z])([1-5]X)(?:[^0-9A-Z]|$)/);
    const mult = multM ? multM[1] + ' ' : '';
    const isShortEtp = /\b(SHORT|BEAR|INVERSE)\b|-1X|-2X|-3X/.test(upT);
    const isLongEtp = !isShortEtp && /\b(LONG|BULL|ULTRA)\b|\b[2-5]X\b/.test(upT);
    const levBadge = isShortEtp
      ? '<span class="pill short" style="margin:0;background:rgba(239,68,68,0.14);color:#f87171;border-color:rgba(239,68,68,0.45)">' + mult + fmtSideLbl('SHORT') + '</span>'
      : (isLongEtp ? '<span class="pill long" style="margin:0;background:rgba(34,197,94,0.14);color:#4ade80;border-color:rgba(34,197,94,0.45)">' + mult + fmtSideLbl('LONG') + '</span>' : '');
    const px = it.price != null ? fmtCcy(it.price, it.currency) : '—';
    const isCur = String(it.symbol || '').toUpperCase() === cleanSym;
    const isLt = document.documentElement.classList.contains('light-theme');
    const cardBg = isLt ? (isCur ? '#fffbeb' : '#f8fafc') : '#0f172a';
    const cardBd = isCur ? '#f59e0b' : (isLt ? '#cbd5e1' : '#334155');
    const symCol = isLt ? '#0f172a' : '#f8fafc';
    const subCol = isLt ? '#475569' : '#94a3b8';
    return '<div class="rel-item" onclick="pickRelatedItem(' + idx + ')" style="display:flex;justify-content:space-between;align-items:center;gap:0.75rem;padding:0.65rem 0.78rem;background:' + cardBg + ';border:1px solid ' + cardBd + ';border-radius:0.6rem;cursor:pointer">' +
      '<div style="min-width:0;flex:1">' +
        '<div style="display:flex;align-items:center;gap:0.35rem;flex-wrap:wrap"><strong style="font-size:0.9rem;color:' + symCol + '">' + String(it.symbol || '').replace(/^[^A-Z0-9]+/i, '') + '</strong>' + (tag ? '<span class="pill mkt" style="margin:0;background:rgba(2,132,199,0.15);color:#38bdf8;border-color:rgba(2,132,199,0.4)">' + tag + '</span>' : '') + levBadge + (isCur ? '<span class="pill cnt" style="margin:0;background:rgba(245,158,11,0.15);color:#fbbf24;border-color:rgba(217,119,6,0.45)">CURRENT</span>' : '') + '</div>' +
        '<div style="font-size:0.78rem;color:' + subCol + ';margin-top:0.18rem;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' + (title || String(it.symbol || '').replace(/^[^A-Z0-9]+/i, '')) + '</div>' +
      '</div>' +
      '<div style="text-align:right;flex-shrink:0"><strong style="font-size:0.88rem;color:' + symCol + '">' + px + '</strong><div style="font-size:0.68rem;color:#0284c7;font-weight:600;margin-top:0.1rem">+ Add to portfolio</div></div>' +
    '</div>';
  }).join('') : '<div style="color:#94a3b8;font-size:0.84rem;padding:0.75rem 0">No other official listings found for ' + cleanSym + '.</div>';

  sheetBox.innerHTML = '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:0.55rem"><strong>' + (isCurEtp ? 'Related ETPs | ' : 'Official Listings | ') + (corpWord || cleanSym) + '</strong><button type="button" class="del" style="background:#334155" onclick="closeSheet()">✕</button></div><div style="display:flex;flex-direction:column;gap:0.45rem;max-height:62vh;overflow-y:auto">' + rowsHtml + '</div>';
}
function pickRelatedItem(idx) {
  const it = window.lastRelatedItems && window.lastRelatedItems[idx];
  if (!it) return;
  closeSheet();
  closeDetail();
  applyPick(it);
  const af = document.getElementById('add-form');
  if (af) af.classList.remove('mob-hidden');
  const qEl = document.getElementById('quantity');
  if (qEl) { qEl.focus(); qEl.scrollIntoView({ behavior: 'smooth', block: 'center' }); }
}
window.addEventListener('orientationchange', () => setTimeout(() => { if (activeHolding) loadHistory(); }, 180));
function closeHowToGuide() {
  const bg = document.getElementById('howto-bg');
  if (bg) bg.style.display = 'none';
}
const DOCS_SECTIONS = [
  {cat:'howto',badge:'HOW-TO · ORDERS',title:'1. Placing Market & Pending Orders',body:'<ol style="margin:0.35rem 0 0;padding-left:1.15rem;line-height:1.5;font-size:0.82rem"><li><strong>Search:</strong> Type ticker/name in Trade (Stocks, ETFs, Forex, CFD Indices, Crypto).</li><li><strong>Size &amp; Side:</strong> Pick Long/Short and Shares or Forex Lots (1.00 lot = 100,000 units).</li><li><strong>Market vs Pending:</strong> Keep live price during open hours, or set a target Limit price 24/7.</li><li><strong>SL / TP:</strong> Attach directional Stop Loss and Take Profit levels.</li></ol>'},
  {cat:'howto',badge:'HOW-TO · LEDGER',title:'2. Multi-Portfolio & Cash Transfers',body:'<ul style="margin:0.35rem 0 0;padding-left:1.15rem;line-height:1.5;font-size:0.82rem"><li><strong>Isolated Sub-Accounts:</strong> Separate cash ledger, positions, trade archive, and alerts per portfolio.</li><li><strong>$50,000 Deposit Cap:</strong> Cumulative live deposits are capped at $50,000.00 USD (or EUR equivalent).</li><li><strong>Atomic FX Transfers:</strong> Move USD/EUR between portfolios with isolated Sent/Received notifications.</li></ul>'},
  {cat:'rules',badge:'TRADING RULES · HOURS',title:'3. Trading Hours (UTC & EET) & Bank Holidays',body:'<div class="ht-sched"><div class="ht-sched-row"><div><strong>Crypto</strong> <span style="opacity:0.75">(BTC, ETH, SOL)</span></div><div class="ht-sched-times"><span class="ht-tbadge">UTC: 24/7/365</span><span class="ht-tbadge eet">EET: Always Open</span></div></div><div class="ht-sched-row"><div><strong>Forex &amp; CFD Indices</strong></div><div class="ht-sched-times"><span class="ht-tbadge">UTC: Sun 22:00 – Fri 22:00</span><span class="ht-tbadge eet">EET: Mon 00:00 – Sat 00:00</span></div></div><div class="ht-sched-row"><div><strong>US Stocks (Regular)</strong></div><div class="ht-sched-times"><span class="ht-tbadge">UTC: Mon–Fri 14:30 – 21:00</span><span class="ht-tbadge eet">EET: Mon–Fri 16:30 – 23:00</span></div></div><div class="ht-sched-row"><div><strong>US Pre / After-Hours</strong></div><div class="ht-sched-times"><span class="ht-tbadge">UTC: 09:00–14:30 / 21:00–01:00</span><span class="ht-tbadge eet">EET: 11:00–16:30 / 23:00–03:00</span></div></div></div><p style="margin-top:0.65rem"><strong>Closed Markets &amp; Bank Holidays:</strong> During weekends, Pre/After-Hours, and US bank holidays, immediate market orders and closing positions are disabled; Pending Limit orders can still be queued 24/7.</p>'},
  {cat:'risk',badge:'RISK ENGINE · MARGIN',title:'4. Margin Level %, Margin Call & Stop-Out',body:'<ul style="margin:0.35rem 0 0;padding-left:1.15rem;line-height:1.5;font-size:0.82rem"><li><strong>Leverage:</strong> Forex 1:30 (3.33%), Indices 1:20 (5%), Stocks/Crypto 1:1.</li><li><strong>Formula:</strong> <code>Margin Level (%) = (Equity ÷ Used Margin) × 100</code>.</li><li><strong>Margin Call (≤ 100%):</strong> Amber warning badge + server alert.</li><li><strong>24/7 Auto Stop-Out (≤ 50%):</strong> Server tick engine closes positions until Margin Level &gt; 50% via your <strong>Account &amp; Settings</strong> rule (Largest Loss First, FIFO, or Largest Margin First).</li></ul>'},
  {cat:'risk',badge:'FINANCING · SWAPS',title:'5. Overnight Swaps, Dividends & FX',body:'<ul style="margin:0.35rem 0 0;padding-left:1.15rem;line-height:1.5;font-size:0.82rem"><li><strong>Daily Swaps:</strong> Forex/24-5 CFDs accrue daily with <strong>3× Wednesday rollover</strong>; Crypto CFDs accrue 1× all 7 nights.</li><li><strong>USD-Quoted FX:</strong> Pairs like <code>USDJPY</code> convert unrealized P&amp;L to USD via <code>(Diff × Units) ÷ Price</code>.</li></ul>'},
  {cat:'howto',badge:'HOW-TO · RISK & ALERTS',title:'6. Stop Loss, Take Profit, Price Alerts & Trade History',body:'<ul style="margin:0.35rem 0 0;padding-left:1.15rem;line-height:1.55;font-size:0.83rem"><li><strong>Directional SL/TP Guards:</strong> For <strong>Long</strong> positions, Stop Loss must sit below entry and Take Profit above entry; for <strong>Short</strong> positions, Stop Loss sits above entry and Take Profit below entry.</li><li><strong>Custom Price Alerts:</strong> Set target price triggers (Above/Below) in the instrument detail drawer to receive instant bell alerts without opening a trade.</li><li><strong>Closed Trades &amp; Statistics:</strong> Closing an active position records realized P&amp;L, hold duration, win rate, and profit factor in <strong>History &amp; Statistics</strong>; cancelling an unfilled Pending order never penalizes your win rate.</li></ul>'}
];
window._docsCat = 'all'; window._htTab = 'all';
function renderDocsCenter() {
  const g = document.getElementById('docs-grid'); if (!g) return;
  const q = ((document.getElementById('docs-search-inp') || {}).value || '').trim().toLowerCase();
  const c = window._docsCat || 'all';
  const items = DOCS_SECTIONS.filter(s => (c === 'all' || s.cat === c) && (!q || (s.title + ' ' + s.badge + ' ' + s.body).toLowerCase().includes(q)));
  g.innerHTML = items.length ? items.map(s => '<div class="card ht-sec" style="margin:0;padding:1.05rem 1.15rem;border-radius:0.85rem"><div style="font-size:0.67rem;font-weight:800;color:#0284c7;letter-spacing:0.05em">' + s.badge + '</div><h3 style="margin:0.15rem 0 0.35rem;font-size:0.98rem">' + s.title + '</h3>' + s.body + '</div>').join('') : '<div class="card" style="padding:1.2rem;color:#64748b">No matching trading guides found.</div>';
}
function setDocsCategory(c, btn) { window._docsCat = c; document.querySelectorAll('#docs-cat-bar .v-tab').forEach(b => b.classList.toggle('active', b === btn)); renderDocsCenter(); }
function openDocsSection(c) {
  trackPageView('Docs' + (c && c !== 'all' ? (' · ' + c) : ''));
  resetAllTopViews(); const tb = document.getElementById('app-top-bar'); if (tb) tb.style.display = 'flex';
  sessionStorage.setItem('ui_view', 'docs'); ['nav-hub-tab','nav-trk-tab','nav-mkt-tab','nav-doc-tab'].forEach(i=>{const e=document.getElementById(i);if(e)e.classList.toggle('active',i==='nav-doc-tab');});
  const dv = document.getElementById('docs-view'); const appScr = document.getElementById('app-screen'); if (appScr && dv && dv.parentElement !== appScr) appScr.appendChild(dv); if (dv) dv.style.display = 'block'; if (typeof updatePsToggleBtn === 'function') updatePsToggleBtn('docs');
  if (c) { window._docsCat = c; document.querySelectorAll('#docs-cat-bar .v-tab').forEach(b => b.classList.toggle('active', b.getAttribute('data-doc-cat') === c)); }
  renderDocsCenter(); window.scrollTo({ top: 0, behavior: 'smooth' });
}
function setHowToPopupTab(t) { window._htTab = t; openHowToGuide(); }
function openHowToGuide(tab) { if (tab) window._htTab = tab;
  const ud = document.getElementById('user-dd'); if (ud) ud.style.display = 'none';
  const bg = document.getElementById('howto-bg'), body = document.getElementById('howto-body'); if (!bg || !body) return;
  const t = window._htTab || 'all'; tabs = [['all','All Rules'],['howto','How-To'],['rules','Hours & Holidays'],['risk','Margin & Swaps']];
  body.innerHTML = '<div style="display:flex;gap:0.4rem;flex-wrap:wrap;margin-bottom:0.8rem;padding-bottom:0.55rem;border-bottom:1px solid rgba(148,163,184,0.2)">' +
    tabs.map(([k, l]) => '<button type="button" onclick="setHowToPopupTab(\'' + k + '\')" style="padding:0.32rem 0.68rem;border-radius:999px;font-size:0.75rem;font-weight:700;cursor:pointer;border:1px solid ' + (t === k ? '#0284c7;background:#0284c7;color:#fff' : 'rgba(148,163,184,0.3);background:transparent;color:inherit') + '">' + l + '</button>').join('') +
    '</div>' + DOCS_SECTIONS.filter(s => t === 'all' || s.cat === t).map(s => '<div class="ht-sec"><h4>' + s.title + '</h4>' + s.body + '</div>').join('');
  bg.style.display = 'flex';
}
async function openDetail(id) {
  if (!window._skipNextChartFetch) trackPageView('Instrument Chart');
  if (window._sheetClosedTs && (Date.now() - window._sheetClosedTs) < 280) return;
  const h = holdingsMap[id]; if (!h) return;
  const dbg = document.getElementById('detail-bg');
  const prevTop = dbg ? dbg.scrollTop : 0;
  const sameTickerOpen = Boolean(dbg && dbg.classList.contains('open') && activeHolding && activeHolding.symbol === h.symbol);
  activeHolding = h; window.activePrevClose = 0;
  try { sessionStorage.setItem('ui_detail', JSON.stringify({ id: h.id, symbol: h.symbol, name: h.name || '', asset_type: h.asset_type || 'Stock', currency: h.currency || 'USD', current_price: h.current_price ?? null })); } catch (_) {}
  setEditFields(h); toggleEditDrawer(false);
  document.getElementById('detail-bg').classList.add('open'); document.documentElement.style.overflow = 'hidden'; document.body.style.overflow = 'hidden';
  document.getElementById('d-sym').textContent = fmtInstrumentLabel(h.symbol, h.name); if (typeof syncSentimentOverlayBtn === 'function') syncSentimentOverlayBtn(); syncDetailFavBtn(); if (typeof syncFavoritesFromServer === 'function') syncFavoritesFromServer().then(syncDetailFavBtn); const cpBtn = document.getElementById('close-pos-btn'); if (cpBtn) { const norm = String(h.symbol || '').trim().replace(/^[^A-Za-z0-9]+/, '').toUpperCase(); const symLot = hasRealInstrumentPosition(h) ? ((!String(h.id || '').startsWith('__') && Number(h.quantity || 0) > 0) ? h : Object.values(holdingsMap || {}).find(x => x && !String(x.id || '').startsWith('__') && Number(x.quantity || 0) > 0 && String(x.symbol || '').trim().replace(/^[^A-Za-z0-9]+/, '').toUpperCase() === norm)) : null; cpBtn.style.display = symLot ? '' : 'none'; if (symLot) cpBtn.textContent = symLot.status === 'PENDING' ? 'Cancel Order' : 'Close Position'; }
  const cs = ccySym(h.asset_type === 'Forex' && h.symbol.length === 6 ? h.symbol.slice(3) : h.currency);
  const dpH = h.asset_type === 'Forex' ? 3 : 2;
  document.getElementById('d-px').innerHTML = h.current_price != null ? fmtCcy(fmtExactPx(h.current_price, dpH), hCcy(h)) : 'N/A';
  const fn = document.getElementById('d-feed-note');
  if (fn) {
    const isRt = h.asset_type === 'Crypto' || h.asset_type === 'Forex';
    if (window.activePortfolioReadOnly && h.market_state === 'CLOSED') {
      fn.textContent = 'Market Closed · Broker Sync';
      fn.style.color = '#94a3b8';
    } else if (window.activePortfolioReadOnly) {
      fn.textContent = 'Live Broker Feed · Market Open';
      fn.style.color = '#10b981';
    } else {
      fn.textContent = isRt ? 'Real-time stream' : 'Delayed market data (~15m)';
      fn.style.color = isRt ? '#15803d' : '';
    }
  }
  renderMktNotice('detail-mkt-notice', h);
  window.instSpecCache = window.instSpecCache || {};
  if (!window.instSpecCache[h.symbol]) {
    Promise.all([
      fetch('/portfolio/api/instrument?symbol=' + encodeURIComponent(h.symbol) + '&asset_type=' + encodeURIComponent(h.asset_type || '') + '&currency=' + encodeURIComponent(h.currency || '') + '&name=' + encodeURIComponent(h.name || document.getElementById('d-sym')?.textContent || '')).then(r => r.ok ? r.json() : null),
      fetch('/portfolio/api/swap-override?symbol=' + encodeURIComponent(h.symbol)).then(r => r.ok ? r.json() : null)
    ]).then(([spec, ov]) => {
      if (spec) {
        if (ov && ov.long_daily_pct != null && ov.short_daily_pct != null) {
          const row = (spec.essentials || []).find(x => String(x.label || '').toLowerCase().includes('daily swap'));
          const valStr = 'Long: ' + (ov.long_daily_pct >= 0 ? '+' : '') + Number(ov.long_daily_pct).toFixed(6) + '%  |  Short: ' + (ov.short_daily_pct >= 0 ? '+' : '') + Number(ov.short_daily_pct).toFixed(6) + '% (Broker)';
          if (row) row.value = valStr;
          else (spec.essentials = spec.essentials || []).push({ label: 'Daily swap (%)', value: valStr });
        }
        window.instSpecCache[h.symbol] = spec;
        if (spec.price != null && activeHolding && activeHolding.id === id && activeHolding.current_price == null) {
          activeHolding.current_price = Number(spec.price);
          if (spec.currency) activeHolding.currency = spec.currency;
          const dPxEl = document.getElementById('d-px');
          if (dPxEl) dPxEl.innerHTML = fmtCcy(fmtExactPx(activeHolding.current_price, dpH), hCcy(activeHolding));
        }
        const swRow = (spec.essentials || []).find(x => String(x.label || '').toLowerCase().includes('daily swap'));
        if (swRow && swRow.value) {
          const lm = String(swRow.value).match(/Long:\s*([+-]?\d+(?:\.\d+)?)%/i);
          const sm = String(swRow.value).match(/Short:\s*([+-]?\d+(?:\.\d+)?)%/i);
          if (lm && sm) {
            window.fxSwapCache = window.fxSwapCache || {};
            window.fxSwapCache[h.symbol] = { longPct: parseFloat(lm[1]), shortPct: parseFloat(sm[1]) };
          }
        }
        if (activeHolding && activeHolding.id === id) {
          updateOrderCalcPreview();
          loadHistory();
        }
      }
    }).catch(() => {});
  }
  if (!sameTickerOpen) {
    await loadHistory();
  } else {
    if (typeof renderDetailStats === 'function') renderDetailStats(h, window.lastHistData || {});
    document.querySelectorAll('#d-pos-list [data-pid]').forEach(el => {
      el.classList.toggle('pos-act', String(el.dataset.pid) === String(h.id));
    });
    if (dbg) {
      dbg.scrollTop = prevTop;
      requestAnimationFrame(() => { dbg.scrollTop = prevTop; });
    }
  }
}

const yrPerfCache = {};
function quickTradeFromChart(side) {
  if (!activeHolding) return;
  if (!dcaMode) enterNewPosMode();
  const sSel = document.getElementById('edit-side');
  if (sSel) sSel.value = side;
  updateOrderCalcPreview();
  const qInp = document.getElementById('edit-qty');
  if (qInp) setTimeout(() => qInp.focus(), 60);
}
async function fetchYearPerf(sym, at) {
  const k = sym + '|' + at;
  if (yrPerfCache[k]) return yrPerfCache[k];
  const u = '/portfolio/api/history?symbol=' + encodeURIComponent(sym) + '&asset_type=' + encodeURIComponent(at) + '&range=1y';
  const r = await fetch(u).then(x => x.ok ? x.json() : null).catch(() => null);
  if (!r || !r.points || r.points.length < 2) return null;
  const pts = r.points, last = pts[pts.length - 1].close;
  const pickAgo = days => {
    const idx = Math.max(0, pts.length - 1 - days);
    const ref = pts[idx]?.close || 0;
    return ref > 0 ? ((last - ref) / ref) * 100 : null;
  };
  const res = {
    d1: pickAgo(1),
    w1: pickAgo(5),
    m1: pickAgo(21),
    y1: ((last - pts[0].close) / (pts[0].close || 1)) * 100,
    hi52: r.high_52w || Math.max(...pts.map(p => p.high)),
    lo52: r.low_52w || Math.min(...pts.map(p => p.low)),
    divRate: Number(r.dividend_rate || 0),
    divYield: Number(r.dividend_yield || 0),
    atrPips: Number(r.atr_14d_pips || 0)
  };
  yrPerfCache[k] = res;
  return res;
}
function isT212Port() { return window.activePortfolioBroker === 'trading212' || document.body.classList.contains('hide-ml-t212'); }
function fmtSideLbl(side) { const s = String(side || 'LONG').toUpperCase(); return !isT212Port() ? (s === 'SHORT' ? 'SHORT' : 'LONG') : (s === 'SHORT' ? 'SELL' : 'BUY'); }
function isEtpInstrument(h, d) {
  const sym = String(h?.symbol || '').toUpperCase();
  const domTitle = document.getElementById('d-sym')?.textContent || '';
  const spec = (window.instSpecCache || {})[sym] || {};
  const hay = [h?.asset_type, h?.name, domTitle, spec.title, spec.name, d?.name, d?.quote_type].filter(Boolean).join(' ').toUpperCase();
  return /\b(ETP|ETC|ETN|LEVERAGED|INVERSE|WISDOMTREE|GRANITESHARES|LEVERAGE\s+SHARES|DIREXION|PROSHARES|2X|3X|4X|5X|-1X|-2X|-3X)\b/.test(hay);
}
async function renderDetailIntel(h, d) {
  const box = document.getElementById('d-tv-intel');
  if (!box || !h) return;
  const px = Number(h.current_price || 0), isFx = h.asset_type === 'Forex';
  const dp = isFx ? (h.symbol.endsWith('JPY') ? 3 : 5) : 2;
  const qCode = isFx && h.symbol.length === 6 ? h.symbol.slice(3) : (h.currency || 'USD');
  const halfSpd = isFx ? (h.symbol.endsWith('JPY') ? 0.008 : 0.00008) : (px * 0.0004);
  const bid = px > 0 ? (px - halfSpd).toFixed(dp) : '—', ask = px > 0 ? (px + halfSpd).toFixed(dp) : '—';
  const spdLbl = isFx ? '1.6 pips' : (px > 0 ? fmtCcy((halfSpd * 2).toFixed(dp), qCode) : '—');
  const yp = await fetchYearPerf(h.symbol, h.asset_type);
  const fmtRet = v => v == null ? '<span style="color:#94a3b8">—</span>' : '<span class="' + (v >= 0 ? 'pos' : 'neg') + '" style="font-weight:700">' + (v >= 0 ? '+' : '') + v.toFixed(2) + '%</span>';
  const lo = yp?.lo52 || Number(d?.low_52w || 0), hi = yp?.hi52 || Number(d?.high_52w || 0);
  const pct52 = (hi > lo && px >= lo) ? Math.min(100, Math.max(0, ((px - lo) / (hi - lo)) * 100)) : 50;
    if (!document.getElementById('tv-intel-std-style')) {
      const st = document.createElement('style');
      st.id = 'tv-intel-std-style';
      st.textContent =
        '.tv-card-hdr{display:flex;justify-content:space-between;align-items:center;gap:0.5rem}' +
        '.tv-card-ttl{font-size:0.84rem;font-weight:700}' +
        '.tv-sub-lbl{font-size:0.78rem;font-weight:600;color:#cbd5e1}' +
        'html.light-theme .tv-sub-lbl{color:#334155}' +
        '.tv-cell-lbl{font-size:0.76rem;font-weight:600;color:#cbd5e1;margin-bottom:0.18rem}' +
        'html.light-theme .tv-cell-lbl{color:#334155}' +
        '.tv-green-pill{font-size:0.73rem;font-weight:700;padding:0.18rem 0.55rem;border-radius:999px;background:rgba(34,197,94,0.16);color:#4ade80;border:1px solid rgba(74,222,128,0.4)}' +
        'html.light-theme .tv-green-pill{background:#bbf7d0;color:#15803d;border-color:rgba(21,128,61,0.35)}' +
        '.tv-red-pill{font-size:0.73rem;font-weight:700;padding:0.18rem 0.55rem;border-radius:999px;background:rgba(239,68,68,0.16);color:#f87171;border:1px solid rgba(248,113,113,0.4)}' +
        'html.light-theme .tv-red-pill{background:#fee2e2;color:#dc2626;border-color:rgba(220,38,38,0.35)}' +
        '.tv-sent-track{height:7px;border-radius:999px;background:#f87171;overflow:hidden;display:flex}' +
        'html.light-theme .tv-sent-track{background:#dc2626}' +
        '.tv-sent-fill{height:100%;background:#4ade80}' +
        'html.light-theme .tv-sent-fill{background:#15803d}' +
        '.tv-metric-chip{font-size:0.75rem;padding:0.2rem 0.52rem;border-radius:6px;border:1px solid var(--border,rgba(148,163,184,0.32));background:rgba(148,163,184,0.08);color:inherit}';
      document.head.appendChild(st);
    }
  const hideEtpCards = isT212Port() && isEtpInstrument(h, d);
  let extraCard = '';
  if (h.asset_type === 'Stock' && !hideEtpCards) {
    const units = Number(h.quantity || 0), yrDiv = (yp?.divRate || Number(d?.dividend_rate || 0)) * units, yld = yp?.divYield || Number(d?.dividend_yield || 0);
    extraCard = '<div class="tv-intel-card"><div class="tv-card-hdr"><strong class="tv-card-ttl">Projected Dividends (' + units + ' sh)</strong><span class="tv-green-pill">Yield ' + yld.toFixed(2) + '%</span></div><div class="tv-perf-grid" style="grid-template-columns:repeat(3,1fr)"><div class="tv-perf-cell"><div class="tv-cell-lbl">This Month</div><strong style="font-size:0.88rem">' + fmtCcy((yrDiv / 12).toFixed(2), qCode) + '</strong></div><div class="tv-perf-cell"><div class="tv-cell-lbl">3 Months</div><strong style="font-size:0.88rem">' + fmtCcy((yrDiv / 4).toFixed(2), qCode) + '</strong></div><div class="tv-perf-cell"><div class="tv-cell-lbl">1 Year</div><strong class="pos" style="font-size:0.88rem">' + fmtCcy(yrDiv.toFixed(2), qCode) + '</strong></div></div></div>';
  } else if (isFx) {
    const atr = yp?.atrPips || Number(d?.atr_14d_pips || 0), hr = new Date().getUTCHours();
    const sess = (hr >= 7 && hr < 16) ? 'London Active' : ((hr >= 12 && hr < 21) ? 'New York Active' : 'Tokyo / Sydney');
    extraCard = '<div class="tv-intel-card"><div style="display:flex;justify-content:space-between;align-items:center"><strong style="font-size:0.78rem">FX Session &amp; Volatility</strong><span class="pill" style="margin:0;color:#0284c7;border-color:rgba(2,132,199,0.4)">' + sess + ' | 14D ATR ' + atr.toFixed(1) + 'p</span></div></div>';
  }
  const sentBoxId = 'd-inst-sent-' + String(h.id);
  const calBoxId = 'd-inst-cal-' + String(h.id);
  const tradeBar = isT212Port() ? '' : '<div class="tv-trade-bar"><button type="button" class="tv-sell-btn" onclick="quickTradeFromChart(\'SHORT\')"><span style="font-size:0.76rem;font-weight:700">SELL | BID</span><strong style="font-size:1.02rem">' + bid + '</strong></button><div class="tv-spread-pill"><span>SPREAD</span><strong>' + spdLbl + '</strong></div><button type="button" class="tv-buy-btn" onclick="quickTradeFromChart(\'LONG\')"><span style="font-size:0.76rem;font-weight:700">BUY | ASK</span><strong style="font-size:1.02rem">' + ask + '</strong></button></div>';
  const _sp = (window.instSpecCache || {})[h.symbol];
  const rMap = new Map(((_sp && Array.isArray(_sp.returns)) ? _sp.returns : []).map(r => [r.label, r.pct]));
  const g = (lbl, fb) => rMap.has(lbl) && rMap.get(lbl) != null ? Number(rMap.get(lbl)) : fb;
  const perfCard = hideEtpCards ? '' : '<div class="tv-intel-card"><div class="tv-card-hdr"><strong class="tv-card-ttl">Performance &amp; 52W Range</strong><span class="tv-sub-lbl" style="font-variant-numeric:tabular-nums">' + (lo > 0 ? lo.toFixed(dp) + ' – ' + hi.toFixed(dp) : '') + '</span></div><div class="tv-rng-track"><div class="tv-rng-dot" style="left:' + pct52.toFixed(1) + '%"></div></div><div class="tv-perf-grid"><div class="tv-perf-cell"><div class="tv-cell-lbl">1D</div>' + fmtRet(g('1D', yp?.d1)) + '</div><div class="tv-perf-cell"><div class="tv-cell-lbl">1W</div>' + fmtRet(g('1W', yp?.w1)) + '</div><div class="tv-perf-cell"><div class="tv-cell-lbl">1M</div>' + fmtRet(g('1M', yp?.m1)) + '</div><div class="tv-perf-cell"><div class="tv-cell-lbl">1Y</div>' + fmtRet(g('1Y', yp?.y1)) + '</div></div></div>';
  box.innerHTML = tradeBar + extraCard + perfCard + '<div class="tv-intel-card" id="' + sentBoxId + '"><div style="font-size:0.75rem;color:#94a3b8">Loading sentiment &amp; risk profile...</div></div>'; /* Catalysts card disabled on Instrument page */
  (async () => {
    try {
      window.instSentCache = window.instSentCache || {};
      const sKey = String(h.symbol || '').toUpperCase() + '|' + String(h.asset_type || '');
      let sData = window.instSentCache[sKey]?.data;
      if (!sData || (Date.now() - window.instSentCache[sKey].ts) > 300000) {
        const sr = await fetch('/portfolio/api/sentiment?symbol=' + encodeURIComponent(h.symbol) + '&asset_type=' + encodeURIComponent(h.asset_type) + '&name=' + encodeURIComponent(h.name || ''));
        if (sr.ok) { sData = await sr.json(); window.instSentCache[sKey] = { ts: Date.now(), data: sData }; }
      }
      const sEl = document.getElementById(sentBoxId);
      if (!sEl || !sData) return;
      const badgeCls = (sData.risk_level === 'High' || sData.risk_level === 'Extreme') ? 'tv-red-pill' : 'tv-green-pill';
      sEl.innerHTML =
        '<div class="tv-card-hdr" style="margin-bottom:0.5rem">' +
          '<div><strong class="tv-card-ttl">Sentiment &amp; Risk · ' + escH(String(sData.symbol || h.symbol || '').replace(/^[^A-Z0-9]+/i, '')) + '</strong><div class="tv-sub-lbl" style="margin-top:0.15rem">' + escH(sData.source_label || '') + '</div></div>' +
          '<span class="' + badgeCls + '">' + escH(sData.risk_level) + ' Risk · ' + sData.risk_score + '/100</span>' +
        '</div>' +
        '<div style="display:flex;justify-content:space-between;align-items:center;font-size:0.78rem;font-weight:700;margin-bottom:0.3rem">' +
          '<span class="pos">Bullish ' + sData.bullish_pct + '%</span>' +
          '<span class="tv-sub-lbl">' + escH(sData.sentiment_label) + '</span>' +
          '<span class="neg">Bearish ' + sData.bearish_pct + '%</span>' +
        '</div>' +
        '<div class="tv-sent-track">' +
          '<div class="tv-sent-fill" style="width:' + sData.bullish_pct + '%"></div>' +
        '</div>' +
        '<div style="display:flex;flex-wrap:wrap;gap:0.4rem;margin-top:0.5rem">' +
          (sData.atr_14_pct != null ? '<span class="tv-metric-chip">14D ATR <strong>' + Number(sData.atr_14_pct).toFixed(2) + '%</strong></span>' : '') +
          (sData.ann_vol_pct != null ? '<span class="tv-metric-chip">Ann Vol <strong>' + Number(sData.ann_vol_pct).toFixed(1) + '%</strong></span>' : '') +
          (sData.beta_spx != null ? '<span class="tv-metric-chip">Beta (S&amp;P) <strong>' + Number(sData.beta_spx).toFixed(2) + '</strong></span>' : '') +
          (sData.max_dd_pct != null ? '<span class="tv-metric-chip">90D Max DD <strong>-' + Number(sData.max_dd_pct).toFixed(1) + '%</strong></span>' : '') +
        '</div>';
    } catch (_) {}
  })();
  /* Disabled on Instrument Detail (kept for Investor Hub):
  if (false) { // Catalysts & Schedule disabled on Instrument page (kept for Investor Hub)
  const cKey = String(h.symbol || '').toUpperCase();
  (async () => {
    const cached = window.instCalCache[cKey];
    if (cached && (Date.now() - cached.ts) < 300000) return cached.data;
    const r = await fetch('/portfolio/api/market-intel?symbols=' + encodeURIComponent(h.symbol));
    const data = r.ok ? await r.json() : null;
    if (data) window.instCalCache[cKey] = { ts: Date.now(), data };
    return data;
  })().then(md => {
    const cEl = document.getElementById(calBoxId);
    if (!cEl || !md) return;
    const evs = (md.macro_events || []).slice(0, 80);
    window.lastCatalystEvents = evs;
    window.calExpandedMap = window.calExpandedMap || {};
    if (!evs.length) { cEl.remove(); return; }
    window.calRawEvsMap = window.calRawEvsMap || {};
    window.calRawEvsMap[cKey] = { evs, sym: String(h.symbol || '').replace(/^[^A-Z0-9]+/i, '') };
    renderInstrumentCatalystCard(cKey);
  }).catch(() => {});
  }
  */
}
window.toggleCatalystPassed = function(ck) {
  window.calShowPassedMap = window.calShowPassedMap || {};
  window.calShowPassedMap[ck] = !window.calShowPassedMap[ck];
  window.calShownMap = window.calShownMap || {};
  window.calShownMap[ck] = 0;
  renderInstrumentCatalystCard(ck);
};
function renderInstrumentCatalystCard(cKey) {
  const rec = (window.calRawEvsMap || {})[cKey];
  if (!rec) return;
  const cEl = document.querySelector('#d-tv-intel .tv-intel-card[data-ckey="' + cKey + '"]');
  if (!cEl) return;
  cEl.dataset.ckey = cKey;
  cEl.dataset.loaded = '1';
  const allEvs = rec.evs || [];
  const step = window.innerWidth <= 640 ? 3 : 4;
  window.calShownMap = window.calShownMap || {};
  window.calShowPassedMap = window.calShowPassedMap || {};
  const showPassed = Boolean(window.calShowPassedMap[cKey]);
  const decorated = allEvs.map((e, origIdx) => ({ e, origIdx, dt: fmtCatalystDateTime(e.date, e.time_eet) }));
  const passedCount = decorated.filter(x => x.dt.passed).length;
  const filtered = showPassed ? decorated : decorated.filter(x => !x.dt.passed);
  const shownCount = Math.min(filtered.length, Math.max(step, window.calShownMap[cKey] || step));
  const isExpanded = shownCount > step;
  const hasMore = shownCount < filtered.length;

  const rowsHtml = filtered.length ? filtered.map(({ e, origIdx, dt }, idx) => {
    const statusBadge = dt.isToday
      ? (dt.passed
          ? '<span style="font-size:0.65rem;padding:0.1rem 0.42rem;border-radius:4px;background:rgba(16,185,129,0.14);color:#059669;font-weight:700">✓ PASSED</span>'
          : '<span style="font-size:0.65rem;padding:0.1rem 0.42rem;border-radius:4px;background:rgba(245,158,11,0.16);color:#d97706;font-weight:700">LATER TODAY</span>')
      : '';
    const est = typeof e.eps_est === 'number'
      ? ('EPS Est $' + e.eps_est.toFixed(2))
      : [e.consensus, e.previous].filter(Boolean).join(' · ');
    const showRow = idx < shownCount;
    return '<div class="tv-perf-cell cal-extra-row" data-cidx="' + origIdx + '" onclick="openCatalystSummary(' + origIdx + ')" style="display:' + (showRow ? 'flex' : 'none') + ';cursor:pointer;justify-content:space-between;align-items:center;gap:0.75rem;text-align:left;opacity:' + (dt.passed ? '0.72' : '1') + '">' +
      '<div style="min-width:0;flex:1">' +
        '<div style="display:flex;align-items:center;gap:0.42rem;flex-wrap:wrap">' +
          ccyPillHtml(e.ccy || e.instrument, e.impact) +
          '<span style="font-size:0.8rem;font-weight:600">' + escH(e.title || '') + '</span>' +
          statusBadge +
        '</div>' +
        '<div style="font-size:0.72rem;opacity:0.75;margin-top:0.2rem">' + escH(dt.label) + '</div>' +
      '</div>' +
      '<div style="font-size:0.75rem;font-weight:700;white-space:nowrap;text-align:right;font-variant-numeric:tabular-nums">' + escH(est) + '</div>' +
    '</div>';
  }).join('') : '<div style="font-size:0.78rem;opacity:0.75;padding:0.4rem 0">All events for today have already passed.</div>';

  const footerCtrl = hasMore
    ? '<div class="cal-foot-wrap" style="display:flex;justify-content:center;margin-top:0.65rem"><button type="button" class="acct-btn-sec" data-ckey="' + escH(cKey) + '" data-step="' + step + '" data-mode="more" onclick="toggleCatalystMore(this)" style="width:auto;min-width:160px;padding:0.52rem 1.45rem;font-size:0.84rem;font-weight:700">See more <span style="font-size:1.18em;line-height:1;margin-left:0.25rem">▾</span></button></div>'
    : (isExpanded
        ? '<div class="cal-foot-wrap" style="display:flex;justify-content:center;margin-top:0.65rem"><button type="button" class="acct-btn-sec" data-ckey="' + escH(cKey) + '" data-step="' + step + '" data-mode="less" onclick="toggleCatalystMore(this)" style="width:auto;min-width:160px;padding:0.52rem 1.45rem;font-size:0.84rem;font-weight:700">Show less <span style="font-size:1.18em;line-height:1;margin-left:0.25rem">▴</span></button></div>'
        : '');

  const passedLink = passedCount > 0
    ? '<a href="javascript:void(0)" data-ckey="' + escH(cKey) + '" onclick="event.preventDefault();toggleCatalystPassed(this.dataset.ckey)" style="color:#38bdf8;opacity:0.95;text-decoration:underline;text-underline-offset:3px;text-decoration-thickness:1px;font-size:0.78rem;font-weight:600;line-height:1.3;white-space:nowrap">' + (showPassed ? 'Hide passed ▴' : ('Passed (' + passedCount + ') ▾')) + '</a>'
    : '<span style="font-size:0.75rem;opacity:0.58;line-height:1.3;white-space:nowrap">Passed (0)</span>';
  const listMaxH = isExpanded ? 'max-height:290px;overflow-y:auto;padding-right:0.15rem;' : '';

  cEl.innerHTML =
    '<div style="display:flex;justify-content:space-between;align-items:flex-start;flex-wrap:wrap;gap:0.35rem 0.65rem;padding:0 0.15rem;margin-bottom:0.65rem">' +
      '<div style="min-width:0">' +
        '<strong style="display:block;font-size:0.88rem;line-height:1.25;letter-spacing:-0.01em">Catalysts &amp; Schedule · ' + escH(rec.sym) + '</strong>' +
        '<div style="margin-top:0.25rem">' + passedLink + '</div>' +
      '</div>' +
      '<span style="font-size:0.72rem;opacity:0.74;white-space:nowrap;flex-shrink:0;margin-top:0.1rem">Local Time (EET)</span>' +
    '</div>' +
    '<div class="cal-rows-box" style="display:flex;flex-direction:column;gap:0.5rem;' + listMaxH + '">' + rowsHtml + '</div>' + footerCtrl;
}
window.toggleCatalystMore = function(btn) {
  const ck = btn.dataset.ckey || '';
  const step = parseInt(btn.dataset.step || '4', 10);
  const mode = btn.dataset.mode || 'more';
  window.calShownMap = window.calShownMap || {};
  if (mode === 'less') {
    window.calShownMap[ck] = step;
    renderInstrumentCatalystCard(ck);
    return;
  }
  const cur = window.calShownMap[ck] || step;
  window.calShownMap[ck] = cur + step;
  renderInstrumentCatalystCard(ck);
  const card = document.querySelector('.tv-intel-card[data-ckey="' + ck + '"]');
  const rBox = card ? card.querySelector('.cal-rows-box') : null;
  if (rBox) {
    rBox.scrollTo({ top: rBox.scrollHeight, behavior: 'smooth' });
  }
};

window.promptBrokerSwap = async function(sym) {
  const cur = (window.fxSwapCache || {})[sym] || {};
  const lIn = prompt('Enter your broker Daily Swap % for ' + sym + ' LONG (e.g. -0.008317), or leave blank to reset to live market rate:', cur.longPct != null ? cur.longPct : '');
  if (lIn === null) return;
  if (lIn.trim() === '') {
    await fetch('/portfolio/api/swap-override', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ portfolio_id: window.activePortfolioId || null, symbol: sym, long_daily_pct: null, short_daily_pct: null }) });
    delete (window.instSpecCache || {})[sym]; delete (window.fxSwapCache || {})[sym];
    if (activeHolding) openDetail(activeHolding.id);
    return;
  }
  const sIn = prompt('Enter your broker Daily Swap % for ' + sym + ' SHORT (e.g. -0.000014):', cur.shortPct != null ? cur.shortPct : '');
  if (sIn === null) return;
  const lVal = parseFloat(lIn), sVal = parseFloat(sIn);
  if (!Number.isFinite(lVal) || !Number.isFinite(sVal)) { alert('Please enter valid numeric percentages (e.g. -0.008317).'); return; }
  await fetch('/portfolio/api/swap-override', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ symbol: sym, long_daily_pct: lVal, short_daily_pct: sVal }) });
  delete (window.instSpecCache || {})[sym];
  if (activeHolding) openDetail(activeHolding.id);
};

function friendlyError(raw, status) {
  const s = String(raw || '').trim();
  if (status === 401 || /unauthorized|login|session/i.test(s)) return 'Your session expired — please sign in again.';
  if (status === 404 || /not found|unknown symbol/i.test(s)) return 'Instrument not found — verify the ticker symbol and try again.';
  if (/failed to fetch|networkerror|timeout|econnrefused/i.test(s)) return 'Connection issue — please check your network and retry.';
  if (/quantity|volume|positive/i.test(s)) return 'Please enter a valid positive volume or quantity.';
  if (/market is closed|pending order|holiday|weekend/i.test(s)) return s;
  if (/invalid.*(price|entry)|valid.*price/i.test(s)) return 'Please enter a valid entry or limit price.';
  if (/stop.?loss|take.?profit/i.test(s)) return 'Check your Stop Loss / Take Profit levels against the entry direction.';
  if (status >= 500) return 'Server hiccup while processing your request — please try again in a moment.';
  return s.replace(/^Error:\s*/i, '') || 'Something went wrong — please check your inputs and try again.';
}

window.fxSwapCache = window.fxSwapCache || {};
function fmtOrderSwapSub(x, livePx) {
  if (!x || x.asset_type !== 'Forex') return '';
  const rates = window.fxSwapCache[x.symbol];
  if (!rates) return '';
  const isShort = (x.side || 'LONG') === 'SHORT';
  const dailyPct = isShort ? rates.shortPct : rates.longPct;
  const qNum = Number(x.quantity) || 0;
  if (qNum <= 0) return '';
  const units = qNum * 100000;
  const curP = Number(livePx || x.current_price || x.avg_buy_price || 0);
  const bC = x.symbol.length === 6 ? x.symbol.slice(0, 3) : '';
  const rFx = Number(window.lastEurUsdRate || 1) || 1;
  const notionalUsd = units * (bC === 'USD' ? 1 : (bC === 'EUR' ? rFx : curP));
  const rawUsd = notionalUsd * (dailyPct / 100);
  const swapCcy = baseSel.value === 'NATIVE' ? (window.activePortfolioCurrency || 'EUR') : baseSel.value;
  const eff = swapCcy === 'EUR' ? rawUsd / rFx : rawUsd;
  const wed = Number(eff.toFixed(2)) * 3;
  const sgn = eff >= 0 ? '+' : '-';
  const cls = eff >= 0 ? 'pos' : 'neg';
  const wedPart = window.innerWidth > 680 ? (' · Wed ' + sgn + fmtCcy(Math.abs(wed).toFixed(2), swapCcy)) : '';
  return '<div style="font-size:0.69rem;font-weight:600;margin-top:0.14rem;opacity:0.92">Swap <span class="' + cls + '">' + sgn + fmtCcy(Math.abs(eff).toFixed(2), swapCcy) + '/d</span>' + wedPart + '</div>';
}

function fmtPosRowRight(x, livePx) {
  const isShortX = (x.side || 'LONG') === 'SHORT';
  const isFxP = x.asset_type === 'Forex', pSzP = x.symbol.endsWith('JPY') ? 0.01 : 0.0001;
  const curP = Number(livePx || x.current_price || 0), epP = Number(x.avg_buy_price) || 0;
  const qNum = Number(x.quantity) || 0, uNum = isFxP ? qNum * 100000 : qNum;
  const signedDiff = curP && epP ? (isShortX ? (epP - curP) : (curP - epP)) : 0;
  const dStrP = curP && epP ? (isFxP ? (Math.abs(curP - epP) / pSzP).toFixed(1) + 'p' : ((Math.abs(curP - epP) / epP) * 100).toFixed(2) + '%') : '';
  const swapSub = fmtOrderSwapSub(x, curP);
  if (x.status === 'PENDING') {
    return '<span style="color:#facc15">PENDING' + (dStrP ? ' | ' + dStrP + ' to trigger' : '') + '</span>' + swapSub;
  }
  let rawPnl = signedDiff * uNum;
  const rFxP = Number(window.lastEurUsdRate || 1) || 1;
  const dispCode = baseSel.value === 'NATIVE' ? (isFxP ? 'USD' : hCcy(x)) : baseSel.value;
  if (isFxP && x.symbol.length === 6) {
    const bC = x.symbol.slice(0, 3), qC = x.symbol.slice(3);
    const usdPnl = qC === 'USD' ? rawPnl : (bC === 'USD' && curP > 0 ? rawPnl / curP : (bC === 'EUR' && curP > 0 ? (rawPnl / curP) * rFxP : rawPnl));
    rawPnl = dispCode === 'EUR' ? usdPnl / rFxP : usdPnl;
  } else if (baseSel.value !== 'NATIVE') {
    const usdPnl = x.currency === 'EUR' ? rawPnl * rFxP : rawPnl;
    rawPnl = dispCode === 'EUR' ? usdPnl / rFxP : usdPnl;
  }
  let finalDstr = dStrP;
  const _isRoFmt = !!(window.activePortfolioReadOnly || (document.getElementById('broker-ro-banner')?.style.display === 'flex'));
  if (_isRoFmt && x.valuation && baseSel.value !== 'NATIVE') {
    rawPnl = Number(x.valuation.unrealized_pnl);
    finalDstr = Math.abs(Number(x.valuation.pnl_percent)).toFixed(2) + '%';
  }
  return '<span class="' + (rawPnl >= 0 ? 'pos' : 'neg') + '">' + (finalDstr ? (rawPnl >= 0 ? '+' : '-') + finalDstr + ' | ' : '') + fmtCcy((rawPnl >= 0 ? '+' : '-') + fmtPnl(rawPnl), dispCode) + '</span>' + swapSub;
}
async function loadHistory() {
  if (!activeHolding) return;
  const h = activeHolding;
  const instTitle = h.name || (window.instSpecCache && window.instSpecCache[h.symbol]?.title) || (document.getElementById('d-sym')?.textContent || '').trim();
  const res = await fetch('/portfolio/api/history?symbol=' + encodeURIComponent(h.symbol) + '&asset_type=' + encodeURIComponent(h.asset_type) + '&range=' + activeRange + '&name=' + encodeURIComponent(instTitle) + '&currency=' + encodeURIComponent(h.currency || ''));
  const d = res.ok ? await res.json().catch(() => ({})) : {}; window.lastHistData = d;
  const dbgScroll = document.getElementById('detail-bg');
  const savedScroll = dbgScroll ? dbgScroll.scrollTop : 0;
  renderDetailIntel(h, d);
  if (dbgScroll && savedScroll > 0) requestAnimationFrame(() => { dbgScroll.scrollTop = savedScroll; });
  const cs = ccySym(h.asset_type === 'Forex' && h.symbol.length === 6 ? h.symbol.slice(3) : h.currency);
    document.getElementById('d-meta').textContent = ((window.instSpecCache && window.instSpecCache[h.symbol]?.exchange) || d.exchange || mktTag(h.symbol, h.asset_type)) + ' | ' + h.asset_type;
  const pts = d.points || [];
  const histPx = d.price != null ? Number(d.price) : (pts.length ? Number(pts[pts.length - 1].close) : null);
  if (histPx != null && Number.isFinite(histPx) && histPx > 0 && h.current_price == null) {
    h.current_price = histPx;
    if (d.currency) h.currency = d.currency;
    window.instSpecCache = window.instSpecCache || {};
    window.instSpecCache[h.symbol] = Object.assign({}, window.instSpecCache[h.symbol] || {}, { price: histPx, currency: h.currency });
    const dPxEl = document.getElementById('d-px');
    if (dPxEl) dPxEl.innerHTML = fmtCcy(fmtExactPx(histPx, h.asset_type === 'Forex' ? 3 : 2), hCcy(h));
  }
  const svg = document.getElementById('d-chart');

  try {
  if (pts.length > 1) {
    const dp = h.asset_type === 'Forex' ? 3 : 4;
    const isMob = window.innerWidth <= 680;
    const sampleMax = Math.max(...pts.map(p => p.high), h.current_price != null ? Number(h.current_price) : 0);
    const isBigPx = sampleMax.toFixed(dp).length >= 8;
    const isFull = document.getElementById('detail-bg')?.classList.contains('full-view');
    const yPad = isMob ? 56 : 74;
    const leftGap = 0;
    const rightGap = isMob ? 14 : 22;
    const rectW = Math.round(svg.clientWidth || svg.getBoundingClientRect().width || 0);
    const rectH = Math.round(svg.clientHeight || svg.getBoundingClientRect().height || 0);
    const W = Math.max(340, rectW || (isFull ? Math.max(360, window.innerWidth - 24) : (isMob ? 390 : 960)));
    const H = Math.max(240, rectH || (isFull ? Math.max(260, window.innerHeight - 115) : (isMob ? 360 : 460)));
    const hasTopTags = (h.stop_loss != null && Number(h.stop_loss) > 0) || (h.take_profit != null && Number(h.take_profit) > 0);
    const plotT = 36;
    const plotL = 8 + leftGap;
    const plotR = W - yPad, plotW = plotR - plotL - rightGap, plotB = H - 34, plotH = plotB - plotT;
    svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
    svg.setAttribute('preserveAspectRatio', 'none');
    const maxBars = activeRange === '4h' ? (isMob ? 15 : 24) : (activeRange === '1mo' ? 32 : (['6mo','1y'].includes(activeRange) ? 160 : (isMob ? 45 : 80)));
    const viewPts = pts.length > maxBars ? pts.slice(-maxBars) : pts;
    const sameSymAll = Object.values(holdingsMap).filter(x => x.symbol === h.symbol);
    let rMin = Math.min(...viewPts.map(p => p.low)), rMax = Math.max(...viewPts.map(p => p.high)); const lPx0 = h.current_price != null ? Number(h.current_price) : 0, ePx0 = Number(h.avg_buy_price) || 0; if (lPx0 > 0) { rMin = Math.min(rMin, lPx0); rMax = Math.max(rMax, lPx0); } const pSp = ((rMax - rMin) || 1) * 0.04, min = rMin - pSp, max = rMax + pSp, span = (max - min) || 1; window.activeChartBounds = { sym: h.symbol, min, max };
    const yOf = v => plotB - ((v - min) / span) * plotH;
    const livePx = h.current_price != null ? Number(h.current_price) : viewPts[viewPts.length - 1].close;
    if (activeRange === '1d' && d.prev_close != null && Number(d.prev_close) > 0) {
      window.activePrevClose = Number(d.prev_close);
    } else if (!window.activePrevClose) {
      window.activePrevClose = (d.prev_close != null && Number(d.prev_close) > 0) ? Number(d.prev_close) : viewPts[0].open;
      fetch('/portfolio/api/history?symbol=' + encodeURIComponent(h.symbol) + '&asset_type=' + encodeURIComponent(h.asset_type) + '&range=1d')
        .then(r => r.ok ? r.json() : null).then(d1 => {
          if (d1 && d1.prev_close > 0 && activeHolding && activeHolding.symbol === h.symbol) {
            window.activePrevClose = Number(d1.prev_close);
            if (mktOpen) { const p1 = (((livePx - window.activePrevClose) / window.activePrevClose) * 100).toFixed(2); chgEl.textContent = 'Today ' + (livePx >= window.activePrevClose ? '+' : '') + p1 + '%'; chgEl.className = livePx >= window.activePrevClose ? 'pos' : 'neg'; }
          }
        }).catch(() => {});
    }
    const baseDaily = window.activePrevClose;
    const mktOpen = ['LIVE', 'REGULAR', '24/7'].includes(h.market_state || '');
    const up = livePx >= baseDaily, col = up ? '#22C55E' : '#EF243C';
    const pct = mktOpen ? (((livePx - baseDaily) / baseDaily) * 100).toFixed(2) : '0.00';
    const chgEl = document.getElementById('d-chg');
    chgEl.textContent = 'Today ' + (mktOpen ? ((up ? '+' : '') + pct + '%') : '0.00%');
    chgEl.className = mktOpen ? (up ? 'pos' : 'neg') : '';
    chgEl.style.color = mktOpen ? '' : '#94a3b8';
    const fmtTs = ts => {
      const dt = new Date(ts * 1000);
      const tm = dt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false });
      const dd = dt.toLocaleDateString([], { day: '2-digit', month: 'short' });
      if (['1m','5m','15m','1h','1d'].includes(activeRange)) return tm;
      if (['4h','1w','5d'].includes(activeRange)) { const dB = '<tspan font-weight="700" fill="#e2e8f0">' + dd + '</tspan>'; return isMob ? dB : (dB + ' ' + tm); }
      return dd;
    };
    const yTicks = Array.from({ length: 7 }, (_, k) => max - (span * k) / 6);
    const fmtAxisY = v => (isBigPx && v >= 10000) ? Math.round(v).toString() : v.toFixed(dp);
    const grid = yTicks.map(v => '<line x1="6" y1="' + yOf(v).toFixed(1) + '" x2="' + plotR + '" y2="' + yOf(v).toFixed(1) + '" stroke="#1e293b" stroke-width="1"/><text x="' + (plotR + 4) + '" y="' + (yOf(v) + 3.5).toFixed(1) + '" fill="#94a3b8" font-size="11.5">' + fmtAxisY(v) + '</text>').join('');
    const lastC = viewPts[viewPts.length - 1].close, curY = yOf(lastC).toFixed(1);
    const dispC = (h.current_price != null ? Number(h.current_price) : lastC), dispY = yOf(Math.max(min, Math.min(max, dispC))).toFixed(1);
    const badgeW = yPad - 4;
    const usedRightY = [Number(dispY)];
    const usedLeftY = [];
    const freeY = (arr, targetY) => {
      let y = targetY;
      for (let k = 0; k < 10; k++) {
        const hit = arr.find(py => Math.abs(py - y) < 20);
        if (hit === undefined) break;
        y = y >= hit ? hit + 20 : hit - 20;
        y = Math.max(12, Math.min(plotB - 10, y));
      }
      arr.push(y);
      return y;
    };
    const halfSpr = h.asset_type === 'Forex' ? (h.symbol.endsWith('JPY') ? 0.008 : 0.00008) : (dispC * (h.asset_type === 'Crypto' ? 0.0003 : 0.00015));
    const bidPx = Math.max(0, dispC - halfSpr);
    const askPx = dispC + halfSpr;
    if (window.activeChartBounds) { window.activeChartBounds.plotT = plotT; window.activeChartBounds.plotB = plotB; }
    const rawAskY = Number(yOf(Math.max(min, Math.min(max, askPx))).toFixed(1));
    const rawBidY = Number(yOf(Math.max(min, Math.min(max, bidPx))).toFixed(1));
    const minGapY = 24;
    const askY = (rawBidY - rawAskY) < minGapY ? Math.max(plotT + 12, rawAskY - (minGapY - (rawBidY - rawAskY)) / 2) : rawAskY;
    const bidY = (rawBidY - rawAskY) < minGapY ? Math.min(plotB - 12, rawBidY + (minGapY - (rawBidY - rawAskY)) / 2) : rawBidY;
    const curLineY = Number(yOf(Math.max(min, Math.min(max, dispC))).toFixed(1));
    const fixedEntryPx = (Number(h.quantity) > 0 ? Number(h.avg_buy_price) : 0) || 0;
    const fixedEntryY = (fixedEntryPx >= min && fixedEntryPx <= max && fixedEntryPx > 0) ? Number(yOf(fixedEntryPx).toFixed(1)) : null;
    window.activeEntryY = fixedEntryY;
    if (isT212Port()) {
      usedRightY.length = 0;
      if (fixedEntryY != null) usedRightY.push(fixedEntryY);
    } else {
      usedRightY[0] = askY;
      usedRightY.push(bidY);
    }
    let chartLinesLayer = '', chartBadgesLayer = '';
    const addQuoteLayer = (pxVal, yCoord, strokeCol, tintFill, txtCol, sideLbl, idPfx, solidLine, badgeYOpt) => {
      const bY = badgeYOpt != null ? badgeYOpt : yCoord;
      const fullTxt = sideLbl ? (sideLbl + '  ' + pxVal.toFixed(dp)) : pxVal.toFixed(dp);
      const fSz = isMob ? 11 : 12.8, bH = isMob ? 22 : 25;
      const pillW = Math.max(isMob ? 88 : 106, fullTxt.length * (isMob ? 6.6 : 7.6) + 20);
      const pillX = Math.max(10, W - pillW - 6), rY = bY - bH / 2;
      if (Math.abs(bY - yCoord) > 1.5) {
        chartLinesLayer += '<polyline id="' + idPfx + '-line" fill="none" points="6,' + yCoord.toFixed(1) + ' ' + (pillX - 6).toFixed(1) + ',' + yCoord.toFixed(1) + ' ' + pillX.toFixed(1) + ',' + bY.toFixed(1) + '" stroke="' + strokeCol + '" stroke-opacity="0.85" stroke-width="1.3"' + (solidLine ? '' : ' stroke-dasharray="3,3"') + '/>';
      } else {
        chartLinesLayer += '<line id="' + idPfx + '-line" x1="6" y1="' + yCoord.toFixed(1) + '" x2="' + pillX.toFixed(1) + '" y2="' + yCoord.toFixed(1) + '" stroke="' + strokeCol + '" stroke-opacity="0.85" stroke-width="1.3"' + (solidLine ? '' : ' stroke-dasharray="3,3"') + '/>';
      }
      chartBadgesLayer += '<rect id="' + idPfx + '-rect" x="' + pillX.toFixed(1) + '" y="' + rY.toFixed(1) + '" width="' + pillW.toFixed(1) + '" height="' + bH + '" rx="5" fill="' + tintFill + '" fill-opacity="1" stroke="' + strokeCol + '" stroke-opacity="0.88" stroke-width="1.2" style="filter:drop-shadow(0 1px 2px rgba(15,23,42,0.14))"/>'
        + '<text id="' + idPfx + '-txt" x="' + (pillX + 10).toFixed(1) + '" y="' + bY.toFixed(1) + '" dominant-baseline="central" fill="' + txtCol + '" font-size="' + fSz + '" font-weight="700" style="fill:' + txtCol + '!important;font-variant-numeric:tabular-nums">' + fullTxt + '</text>';
    };
    if (isT212Port()) {
      const curBadgeY = freeY(usedRightY, curLineY);
      addQuoteLayer(dispC, curLineY, '#1d4ed8', '#dbeafe', '#1e3a8a', '', 'd-cur', true, curBadgeY);
    } else {
      addQuoteLayer(askPx, askY, '#16a34a', '#dcfce7', '#14532d', 'BUY', 'd-ask', false);
      addQuoteLayer(bidPx, bidY, '#dc2626', '#fee2e2', '#7f1d1d', 'SELL', 'd-bid', false);
    }
    const xFracs = isMob ? new Array(0, 0.2, 0.4, 0.6, 0.8, 1) : new Array(0, 0.167, 0.333, 0.5, 0.667, 0.833, 1);
    const xAxis = xFracs.map((f, idx) => {
      const i = Math.min(viewPts.length - 1, Math.round(f * (viewPts.length - 1)));
      const x = idx === 0 ? plotL : (idx === xFracs.length - 1 ? plotR : (plotL + f * plotW));
      const anc = idx === 0 ? 'start' : (idx === xFracs.length - 1 ? 'end' : 'middle');
      return '<line x1="' + x.toFixed(1) + '" y1="' + plotT + '" x2="' + x.toFixed(1) + '" y2="' + plotB + '" stroke="#1e293b" stroke-width="0.8"/><text x="' + x.toFixed(1) + '" y="' + (H - 8) + '" fill="#94a3b8" font-size="' + (isMob ? 11.5 : 13) + '" text-anchor="' + anc + '">' + fmtTs(viewPts[i].ts) + '</text>';
    }).join('');
    const candleW = Math.max(120, plotW - (isMob ? 64 : 88));
    let body = '';
    if (chartMode === 'line') {
      const poly = viewPts.map((p, i) => ((i / Math.max(1, viewPts.length - 1)) * candleW + plotL).toFixed(1) + ',' + yOf(p.close).toFixed(1)).join(' ');
      body = '<polyline fill="none" stroke="' + col + '" stroke-width="2.8" points="' + poly + '"/>';
    } else {
      const step = candleW / viewPts.length, bw = Math.max(1.5, Math.min(18, step * 0.66));
      const maxGap = activeRange === '1m' ? 180 : (activeRange === '5m' ? 600 : (activeRange === '15m' ? 1800 : 5400));
      body = viewPts.map((p, i) => {
        const contig = i > 0 && (p.ts - viewPts[i - 1].ts) <= maxGap;
        const op = (p.open === p.close && p.high === p.low && contig) ? viewPts[i - 1].close : p.open;
        const hi = Math.max(p.high, op, p.close), lo = Math.min(p.low, op, p.close);
        const x = plotL + i * step + step / 2, c = p.close >= op ? '#22C55E' : '#EF243C';
        const y1 = yOf(Math.max(op, p.close)), y2 = yOf(Math.min(op, p.close));
        return '<line x1="' + x.toFixed(1) + '" y1="' + yOf(hi).toFixed(1) + '" x2="' + x.toFixed(1) + '" y2="' + yOf(lo).toFixed(1) + '" stroke="' + c + '" stroke-width="1.45" stroke-linecap="round"/><rect x="' + (x - bw / 2).toFixed(1) + '" y="' + y1.toFixed(1) + '" width="' + bw.toFixed(1) + '" height="' + Math.max(2.2, y2 - y1).toFixed(1) + '" fill="' + c + '" rx="1.6"/>';
      }).join('');
    }
    const fmtDist = (a, b) => !a || !b ? '' : (h.asset_type === 'Forex' ? ' (' + (Math.abs(a - b) / (h.symbol.endsWith('JPY') ? 0.01 : 0.0001)).toFixed(1) + 'p)' : ' (' + ((Math.abs(a - b) / b) * 100).toFixed(2) + '%)');
    const qtyNum2 = Number(h.quantity) || 0, epNum2 = Number(h.avg_buy_price) || 0, curNum2 = Number(h.current_price) || epNum2;
    const isFx2 = h.asset_type === 'Forex', units2 = isFx2 ? qtyNum2 * 100000 : qtyNum2;
    const rFx2 = Number(window.lastEurUsdRate || 1) || 1;
    const acctSym2 = baseSel.value === 'NATIVE' ? cs : ccySym(baseSel.value);
    const toAcct2 = qAmt => {
      let usdAmt = qAmt;
      if (isFx2 && h.symbol.length === 6) {
        const bC = h.symbol.slice(0, 3), qC = h.symbol.slice(3);
        usdAmt = qC === 'USD' ? qAmt : (bC === 'USD' && curNum2 > 0 ? qAmt / curNum2 : (bC === 'EUR' && curNum2 > 0 ? (qAmt / curNum2) * rFx2 : qAmt));
      } else {
        if (baseSel.value === 'NATIVE') return qAmt;
        usdAmt = h.currency === 'EUR' ? qAmt * rFx2 : qAmt;
      }
      return baseSel.value === 'EUR' ? usdAmt / rFx2 : usdAmt;
    };
    const fmtFlagCash = v => { const a = Math.abs(v); return a >= 10000 ? (Math.floor(a / 100) / 10).toFixed(1) + 'k' : (a >= 1000 ? (Math.floor(a / 10) / 100).toFixed(2) + 'k' : (Math.floor(a * 100) / 100).toFixed(2)); };
    let topEdgeX = 10, botEdgeX = 10;
    const drawTagLine = (val, colH, dash, badgeTxt, op) => {
      if (!val || !(val > 0)) return '';
      const alpha = op || 1;
      const pal = colH === '#EF243C'
        ? { st: '#dc2626', bg: '#fee2e2', tx: '#7f1d1d' }
        : (colH === '#22C55E'
          ? { st: '#16a34a', bg: '#dcfce7', tx: '#14532d' }
          : (colH === '#f59e0b' || colH === '#fbbf24' || colH === '#d97706'
            ? { st: '#d97706', bg: '#fef3c7', tx: '#78350f' }
            : { st: '#475569', bg: '#e2e8f0', tx: '#0f172a' }));
      const tFsz = isMob ? 11 : 12.8;
      const tBh = isMob ? 22 : 25;
      const tCpw = isMob ? 6.6 : 7.6;
      const tShd = ' style="filter:drop-shadow(0 1px 2px rgba(15,23,42,0.14))"';
      if (val > max || val < min) {
        if (!badgeTxt || alpha < 0.9) return '';
        const isAbove = val > max;
        const lbl = (isAbove ? '▲ ' : '▼ ') + badgeTxt + '  ' + val.toFixed(dp);
        const ew = Math.max(isMob ? 74 : 92, lbl.length * tCpw + 18);
        const ex = isAbove ? topEdgeX : botEdgeX;
        if (ex + ew > plotR - 4) return '';
        if (isAbove) topEdgeX += ew + 8; else botEdgeX += ew + 8;
        const ey = isAbove ? 6 : (plotB - tBh - 3);
        return '<rect x="' + ex.toFixed(1) + '" y="' + ey.toFixed(1) + '" width="' + ew.toFixed(1) + '" height="' + tBh + '" rx="5" fill="' + pal.bg + '" fill-opacity="1" stroke="' + pal.st + '" stroke-opacity="0.78" stroke-width="1.15"' + tShd + '/><text x="' + (ex + 9).toFixed(1) + '" y="' + (ey + tBh / 2).toFixed(1) + '" dominant-baseline="central" fill="' + pal.tx + '" font-size="' + tFsz + '" font-weight="700" style="fill:' + pal.tx + '!important;font-variant-numeric:tabular-nums">' + lbl + '</text>';
      }
      const y = yOf(val);
      const ry = (isT212Port() && fixedEntryY != null && Math.abs(y - fixedEntryY) < 0.5) ? y : freeY(usedRightY, y);
      const vStr = val.toFixed(dp);
      const pW = Math.max(isMob ? 68 : 84, vStr.length * (tCpw + 0.4) + 18);
      const pX = Math.max(10, W - pW - 6);
      const pY = ry - tBh / 2;
      const rPill = '<rect x="' + pX.toFixed(1) + '" y="' + pY.toFixed(1) + '" width="' + pW.toFixed(1) + '" height="' + tBh + '" rx="5" fill="' + pal.bg + '" fill-opacity="' + alpha.toFixed(2) + '" stroke="' + pal.st + '" stroke-opacity="' + (0.78 * alpha).toFixed(2) + '" stroke-width="1.15"' + tShd + '/><text x="' + (pX + 10).toFixed(1) + '" y="' + ry.toFixed(1) + '" dominant-baseline="central" fill="' + pal.tx + '" font-size="' + tFsz + '" font-weight="700" style="fill:' + pal.tx + '!important;font-variant-numeric:tabular-nums">' + vStr + '</text>';
      const bw = badgeTxt ? Math.max(isMob ? 60 : 74, badgeTxt.length * tCpw + 20) : 0;
      const ly = (isT212Port() && fixedEntryY != null && Math.abs(y - fixedEntryY) < 0.5) ? y : (badgeTxt ? freeY(usedLeftY, y) : y);
      const lFlag = badgeTxt ? '<rect x="16" y="' + (ly - tBh / 2).toFixed(1) + '" width="' + bw.toFixed(1) + '" height="' + tBh + '" rx="5" fill="' + pal.bg + '" fill-opacity="' + alpha.toFixed(2) + '" stroke="' + pal.st + '" stroke-opacity="' + (0.78 * alpha).toFixed(2) + '" stroke-width="1.15"' + tShd + '/><text x="26" y="' + ly.toFixed(1) + '" dominant-baseline="central" fill="' + pal.tx + '" font-size="' + tFsz + '" font-weight="700" style="fill:' + pal.tx + '!important;font-variant-numeric:tabular-nums">' + badgeTxt + '</text>' : '';
      const connSeg = (badgeTxt && Math.abs(ly - y) > 1.5) ? ('<polyline fill="none" points="' + (16 + bw).toFixed(1) + ',' + ly.toFixed(1) + ' ' + (16 + bw + 8).toFixed(1) + ',' + y.toFixed(1) + ' ' + pX.toFixed(1) + ',' + y.toFixed(1) + '" stroke="' + pal.st + '" stroke-width="1.25" stroke-opacity="' + (0.72 * alpha).toFixed(2) + '"' + (dash ? ' stroke-dasharray="' + dash + '"' : '') + '/>') : ('<line x1="' + (badgeTxt ? (16 + bw).toFixed(1) : '6') + '" y1="' + y.toFixed(1) + '" x2="' + pX.toFixed(1) + '" y2="' + y.toFixed(1) + '" stroke="' + pal.st + '" stroke-width="1.25" stroke-opacity="' + (0.72 * alpha).toFixed(2) + '"' + (dash ? ' stroke-dasharray="' + dash + '"' : '') + '/>');
      chartLinesLayer += connSeg; chartBadgesLayer += lFlag + rPill; return '';
    };
    const flagCode = baseSel.value === 'NATIVE' ? (isFx2 ? 'USD' : hCcy(h)) : baseSel.value;
    const entryPx = Number(h.avg_buy_price), sw = (h.side || 'LONG') === 'SHORT' ? 'SELL' : 'BUY';
    const rawDiff = (h.side || 'LONG') === 'SHORT' ? (entryPx - curNum2) : (curNum2 - entryPx);
    const liveOrdPnl = toAcct2(rawDiff * units2);
    const unitTag = isFx2 ? '' : (h.asset_type === 'Crypto' ? (' ' + String(h.symbol || '').split('-')[0]) : (h.asset_type === 'Index' ? ' units' : ''));
    const ordNotional = toAcct2(entryPx * units2);
    const ordCashExact = Math.abs(ordNotional).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    const ordPnlTag = h.status === 'PENDING'
      ? (' · ' + ordCashExact + ' ' + flagCode)
      : (curNum2 > 0 ? (' | ' + (liveOrdPnl >= 0 ? '+' : '-') + fmtFlagCash(liveOrdPnl) + ' ' + flagCode) : '');
    const entryLbl = (h.status === 'PENDING' ? 'PENDING ' : '') + sw + ' ' + h.quantity + unitTag + ordPnlTag;
    const hasOrder = units2 > 0 && entryPx > 0;
    const entryLine = !hasOrder ? '' : (h.status === 'PENDING' ? drawTagLine(entryPx, '#f59e0b', '5,3', entryLbl, 1) : drawTagLine(entryPx, '#2dd4bf', '5,4', entryLbl, 1));
    const sibLines = '';
    const slVal = h.stop_loss != null ? Number(h.stop_loss) : 0;
    const tpVal = h.take_profit != null ? Number(h.take_profit) : 0;
    const slCashLbl = slVal > 0 ? 'SL -' + fmtFlagCash(toAcct2(Math.abs(epNum2 - slVal) * units2)) + ' ' + flagCode : '';
    const tpCashLbl = tpVal > 0 ? 'TP +' + fmtFlagCash(toAcct2(Math.abs(tpVal - epNum2) * units2)) + ' ' + flagCode : '';
    const slLine = slVal > 0 ? drawTagLine(slVal, '#EF243C', '4,3', slCashLbl, 1) : '';
    const tpLine = tpVal > 0 ? drawTagLine(tpVal, '#22C55E', '4,3', tpCashLbl, 1) : '';
    const clipDef = '<defs><clipPath id="pclip"><rect x="6" y="' + (plotT - 2) + '" width="' + (plotR - 6) + '" height="' + (plotB - plotT + 4) + '"/></clipPath></defs>'; const sentOvLayer = buildSentimentOverlaySvg(h, viewPts, plotL, plotR, plotT, plotB, candleW); svg.innerHTML = clipDef + grid + xAxis + '<g clip-path="url(#pclip)">' + sentOvLayer + body + '</g>' + chartLinesLayer + chartBadgesLayer + '<g id="d-xhair" visibility="hidden"><line id="d-xv" x1="0" y1="16" x2="0" y2="' + (plotB + 6) + '" stroke="#94a3b8" stroke-width="1" stroke-dasharray="3,2"/><line id="d-yh" x1="6" y1="0" x2="' + plotR + '" y2="0" stroke="#94a3b8" stroke-width="1" stroke-dasharray="3,2"/><circle id="d-xdot" cx="0" cy="0" r="3.5" fill="#f59e0b" stroke="#0f172a" stroke-width="1.2"/><rect id="d-ytag" x="' + (plotR + 3) + '" y="0" width="70" height="18" rx="3" fill="#0284c7"/><text id="d-ytxt" x="' + (W - 6) + '" y="0" fill="#ffffff" style="fill:#ffffff!important" font-size="11" font-weight="bold" text-anchor="end"></text><rect id="d-xtag" x="0" y="' + (plotB + 4) + '" width="76" height="18" rx="3" fill="#0284c7"/><text id="d-xtxt" x="0" y="' + (plotB + 16) + '" fill="#ffffff" style="fill:#ffffff!important" font-size="10.5" font-weight="bold" text-anchor="middle"></text></g>';
    svg.onpointerleave = () => { const xh = document.getElementById('d-xhair'); if (xh) xh.setAttribute('visibility', 'hidden'); };
    svg.onpointermove = e => {
      const ptObj = svg.createSVGPoint(); ptObj.x = e.clientX; ptObj.y = e.clientY;
      const ctm = svg.getScreenCTM(); if (!ctm) return;
      const loc = ptObj.matrixTransform(ctm.inverse()), step = candleW / viewPts.length;
      const idx = Math.max(0, Math.min(viewPts.length - 1, Math.floor((loc.x - plotL) / step)));
      const pt = viewPts[idx], cx = plotL + idx * step + step / 2, cy = yOf(pt.close);
      const xh = document.getElementById('d-xhair');
      if (xh) {
        document.getElementById('d-xv').setAttribute('x1', cx.toFixed(1)); document.getElementById('d-xv').setAttribute('x2', cx.toFixed(1));
        document.getElementById('d-yh').setAttribute('y1', cy.toFixed(1)); document.getElementById('d-yh').setAttribute('y2', cy.toFixed(1));
        document.getElementById('d-xdot').setAttribute('cx', cx.toFixed(1)); document.getElementById('d-xdot').setAttribute('cy', cy.toFixed(1));
        document.getElementById('d-ytag').setAttribute('y', (cy - 9).toFixed(1));
        const yt = document.getElementById('d-ytxt'); yt.setAttribute('y', (cy + 4).toFixed(1)); yt.textContent = pt.close.toFixed(dp);
        const tx = Math.max(40, Math.min(plotR - 40, cx));
        document.getElementById('d-xtag').setAttribute('x', (tx - 38).toFixed(1));
        const xt = document.getElementById('d-xtxt'); xt.setAttribute('x', tx.toFixed(1)); xt.textContent = fmtTs(pt.ts).replace(/<[^>]+>/g, '');
        xh.setAttribute('visibility', 'visible');
      }
    };
  } else if (h.current_price != null && Number(h.current_price) > 0) {
    const cur = Number(h.current_price);
    const ent = Number(h.avg_buy_price || cur) || cur;
    const isUp = cur >= ent;
    const col = isUp ? '#10b981' : '#ef4444';
    const dp = h.asset_type === 'Forex' ? 3 : 2;
    const hi = Math.max(ent, cur) * 1.015, lo = Math.min(ent, cur) * 0.985, span = Math.max(0.0001, hi - lo);
    const yEnt = 38 + ((hi - ent) / span) * 185, yCur = 38 + ((hi - cur) / span) * 185;
    svg.setAttribute('viewBox', '0 0 760 280');
    svg.setAttribute('preserveAspectRatio', 'xMidYMid meet');
    svg.innerHTML = '<defs><linearGradient id="roGrad" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="' + col + '" stop-opacity="0.26"/><stop offset="100%" stop-color="' + col + '" stop-opacity="0.02"/></linearGradient></defs>' +
      '<line x1="42" y1="38" x2="670" y2="38" stroke="rgba(148,163,184,0.14)"/><text x="678" y="42" fill="#64748b" font-size="11">' + hi.toFixed(dp) + '</text>' +
      '<line x1="42" y1="130" x2="670" y2="130" stroke="rgba(148,163,184,0.14)"/><text x="678" y="134" fill="#64748b" font-size="11">' + ((hi + lo) / 2).toFixed(dp) + '</text>' +
      '<line x1="42" y1="223" x2="670" y2="223" stroke="rgba(148,163,184,0.14)"/><text x="678" y="227" fill="#64748b" font-size="11">' + lo.toFixed(dp) + '</text>' +
      '<line x1="42" y1="' + yEnt.toFixed(1) + '" x2="670" y2="' + yEnt.toFixed(1) + '" stroke="#94a3b8" stroke-dasharray="5 4" stroke-width="1.2"/>' +
      '<polygon points="42,' + yEnt.toFixed(1) + ' 670,' + yCur.toFixed(1) + ' 670,223 42,223" fill="url(#roGrad)"/>' +
      '<polyline points="42,' + yEnt.toFixed(1) + ' 670,' + yCur.toFixed(1) + '" fill="none" stroke="' + col + '" stroke-width="2.75" stroke-linecap="round"/>' +
      '<circle cx="42" cy="' + yEnt.toFixed(1) + '" r="4.5" fill="#94a3b8"/><circle cx="670" cy="' + yCur.toFixed(1) + '" r="5" fill="' + col + '"/>' +
      '<text x="48" y="' + (yEnt - 9).toFixed(1) + '" fill="#cbd5e1" font-size="12" font-weight="600">Entry ' + ent.toFixed(dp) + ' ' + escH(hCcy(h)) + '</text>' +
      '<text x="662" y="' + (isUp ? (yCur - 10) : (yCur + 18)).toFixed(1) + '" fill="' + col + '" text-anchor="end" font-size="12.5" font-weight="700">Live ' + cur.toFixed(dp) + ' ' + escH(hCcy(h)) + '</text>' +
      '<text x="356" y="256" fill="#64748b" text-anchor="middle" font-size="11.5">Broker Live Feed · Exchange intraday candles pending Yahoo Finance index</text>';
  } else {
    svg.innerHTML = '<text x="250" y="90" fill="#94a3b8" text-anchor="middle" font-size="13">No chart points for this range</text>';
  }
  } catch (_chartErr) { console.warn('Chart render notice:', _chartErr); }
  const sameSym = [];
  const plEl = document.getElementById('d-pos-list');
  if (plEl) { plEl.style.display = 'none'; plEl.innerHTML = ''; }
  if (false) {
    plEl.innerHTML = sameSym.length > 0 ? '<div style="font-size:0.82rem;font-weight:600;color:#e2e8f0;margin-bottom:0.15rem">Positions &amp; Orders on ' + String(h.symbol || '').replace(/^[^A-Z0-9]+/i, '') + ' (' + sameSym.length + ') — tap to select</div>' + sameSym.map(x => {
      const act = x.id === h.id, isShortX = (x.side || 'LONG') === 'SHORT';
      const isFxP = x.asset_type === 'Forex', pSzP = x.symbol.endsWith('JPY') ? 0.01 : 0.0001;
      const curP = Number(h.current_price || x.current_price || 0), epP = Number(x.avg_buy_price) || 0;
      const qNum = Number(x.quantity) || 0, uNum = isFxP ? qNum * 100000 : qNum;
      const signedDiff = curP && epP ? (isShortX ? (epP - curP) : (curP - epP)) : 0;
      let dStrP = curP && epP ? (isFxP ? (Math.abs(curP - epP) / pSzP).toFixed(1) + 'p' : ((Math.abs(curP - epP) / epP) * 100).toFixed(2) + '%') : '';
      let rawPnl = signedDiff * uNum;
      const rFxP = Number(window.lastEurUsdRate || 1) || 1;
      let dispCode = baseSel.value === 'NATIVE' ? (isFxP ? 'USD' : hCcy(x)) : baseSel.value;
      if (isFxP && x.symbol.length === 6) {
        const bC = x.symbol.slice(0, 3), qC = x.symbol.slice(3);
        const usdPnl = qC === 'USD' ? rawPnl : (bC === 'USD' && curP > 0 ? rawPnl / curP : (bC === 'EUR' && curP > 0 ? (rawPnl / curP) * rFxP : rawPnl));
        rawPnl = dispCode === 'EUR' ? usdPnl / rFxP : usdPnl;
      } else if (baseSel.value !== 'NATIVE') {
        const usdPnl = x.currency === 'EUR' ? rawPnl * rFxP : rawPnl;
        rawPnl = dispCode === 'EUR' ? usdPnl / rFxP : usdPnl;
      }
      const _isRoDetail = !!(window.activePortfolioReadOnly || (document.getElementById('broker-ro-banner')?.style.display === 'flex'));
      if (_isRoDetail && x.valuation && baseSel.value !== 'NATIVE' && x.status !== 'PENDING') {
        rawPnl = Number(x.valuation.unrealized_pnl);
        dStrP = Math.abs(Number(x.valuation.pnl_percent)).toFixed(2) + '%';
      }
      const swapSub = fmtOrderSwapSub(x, curP);
      const rightTxt = (x.status === 'PENDING'
        ? '<span style="color:#facc15">PENDING' + (dStrP ? ' | ' + dStrP + ' to trigger' : '') + '</span>'
        : '<span class="' + (rawPnl >= 0 ? 'pos' : 'neg') + '">' + (dStrP ? (rawPnl >= 0 ? '+' : '-') + dStrP + ' | ' : '') + fmtCcy((rawPnl >= 0 ? '+' : '-') + fmtPnl(rawPnl), dispCode) + '</span>') + swapSub;
      const epFmt = Number(x.avg_buy_price).toFixed(isFxP ? (x.symbol.endsWith('JPY') ? 3 : 5) : 2);
      const lotTxt = x.status === 'PENDING' ? 'Cancel' : 'Close';
      const lotBtn = window.activePortfolioReadOnly ? '' : '<button type="button" class="pos-lot-btn" title="' + (x.status === 'PENDING' ? 'Cancel Order' : 'Close Position') + '" onclick="event.stopPropagation();closeLotFromDetail(' + x.id + ', this)"><span class="lot-lbl-desk">' + lotTxt + '</span><span class="lot-lbl-mob">✕</span></button>';
      return '<div data-pid="' + x.id + '" class="pos-lot-row' + (act ? ' pos-act' : '') + '" onclick="openDetail(' + x.id + ')"><div class="pid-left" style="font-size:0.84rem;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;flex:1"><strong>' + fmtSideLbl(x.side || 'LONG') + '</strong> | ' + x.quantity + ' @ ' + (window.innerWidth <= 680 && isFxP ? epFmt : fmtCcy(epFmt, hCcy(x))) + '</div><div class="pid-pnl" style="font-size:0.84rem;font-weight:700;white-space:nowrap;flex-shrink:0;text-align:right">' + rightTxt + '</div>' + lotBtn + '</div>';
    }).join('') : '';
  }
  const isFx = h.asset_type === 'Forex';
  const isCrypto = h.asset_type === 'Crypto';
  const isIndex = h.asset_type === 'Index';
  const pipSz = h.symbol.endsWith('JPY') ? 0.01 : 0.0001;
  const divRate = d && d.dividend_rate != null ? Number(d.dividend_rate) : 0;
  const divYld = d && d.dividend_yield != null ? Number(d.dividend_yield) : 0;
  const hasDiv = !isFx && !isCrypto && !isIndex && divRate > 0 && divYld > 0;
  const qtyNum = Number(h.quantity) || 0, epNum = Number(h.avg_buy_price) || 0, curNum = Number(h.current_price) || epNum;
  const szUnit = isFx ? ' lots' : '';
  const pnlCode = baseSel.value === 'NATIVE' ? hCcy(h) : baseSel.value;
  const rFx = Number(window.lastEurUsdRate || 1) || 1;
  let pnlVal = h.valuation ? Number(h.valuation.unrealized_pnl) : 0;
  if (curNum > 0 && epNum > 0 && h.status !== 'PENDING' && !String(h.id).startsWith('__')) {
    const sDiff1 = h.side === 'SHORT' ? (epNum - curNum) : (curNum - epNum);
    const u1 = isFx ? qtyNum * 100000 : qtyNum;
    let raw1 = sDiff1 * u1;
    if (isFx && h.symbol.length === 6) {
      const bC1 = h.symbol.slice(0, 3), qC1 = h.symbol.slice(3);
      const usd1 = qC1 === 'USD' ? raw1 : (bC1 === 'USD' ? raw1 / curNum : (bC1 === 'EUR' ? (raw1 / curNum) * rFx : raw1));
      raw1 = pnlCode === 'EUR' ? usd1 / rFx : usd1;
    } else if (baseSel.value !== 'NATIVE') {
      const usd1 = h.currency === 'EUR' ? raw1 * rFx : raw1;
      raw1 = pnlCode === 'EUR' ? usd1 / rFx : usd1;
    }
    pnlVal = raw1;
  }
  const pnlStr = fmtCcy((pnlVal >= 0 ? '+' : '-') + fmtPnl(pnlVal), pnlCode);
  const pnlPct = (window.activePortfolioReadOnly && h.valuation && h.valuation.pnl_percent != null) ? Number(h.valuation.pnl_percent) : (epNum > 0 ? (((h.side === 'SHORT' ? (epNum - curNum) : (curNum - epNum)) / epNum) * 100) : 0);
  const pnlPctStr = (!isFx && epNum > 0) ? '(' + (pnlPct >= 0 ? '+' : '') + pnlPct.toFixed(2) + '%)' : '';
  const sideBadge = h.side === 'SHORT' ? '<span class="pill short">' + fmtSideLbl('SHORT') + '</span>' : '<span class="pill long">' + fmtSideLbl('LONG') + '</span>';
  const pendBadge = h.status === 'PENDING' ? '<span class="pill pend">PENDING</span>' : '';
  const b1Lbl = (h.status === 'PENDING' ? 'Order ' : 'Position ') + sideBadge + pendBadge;
  const epFmtCard = epNum.toFixed(isFx ? (h.symbol.endsWith('JPY') ? 3 : 5) : 2);
  const ordKind = (h.side === 'SHORT') ? (epNum >= curNum ? 'Sell Limit' : 'Sell Stop') : (epNum <= curNum ? 'Buy Limit' : 'Buy Stop');
  const b1Val = '<span style="white-space:nowrap">' + h.quantity + szUnit + ' @ ' + fmtCcy(epFmtCard, hCcy(h)) + '</span>' +
    (h.status === 'PENDING'
      ? '<br><span style="font-size:0.84em;font-weight:500;color:#fbbf24">' + ordKind + ' order</span>'
      : '<span id="d-pos-pnl" class="' + (pnlVal >= 0 ? 'pos' : 'neg') + '" style="display:flex;flex-wrap:wrap;align-items:baseline;gap:0.05rem 0.35rem;max-width:100%"><span id="d-pos-pnl-amt" style="white-space:nowrap">' + pnlStr + '</span>' + (pnlPctStr ? '<span id="d-pos-pnl-pct" style="font-size:0.86em;font-weight:600;opacity:0.9;white-space:nowrap">' + pnlPctStr + '</span>' : '') + '</span>');
  const units = isFx ? qtyNum * 100000 : qtyNum;
  const acctSym = baseSel.value === 'NATIVE' ? cs : ccySym(baseSel.value);
  const toAcct = qAmt => {
    if (baseSel.value === 'NATIVE') return qAmt;
    let usdAmt = qAmt;
    if (isFx && h.symbol.length === 6) {
      const bC = h.symbol.slice(0, 3), qC = h.symbol.slice(3);
      usdAmt = qC === 'USD' ? qAmt : (bC === 'USD' && curNum > 0 ? qAmt / curNum : (bC === 'EUR' && curNum > 0 ? (qAmt / curNum) * rFx : qAmt));
    } else {
      usdAmt = h.currency === 'EUR' ? qAmt * rFx : qAmt;
    }
    return baseSel.value === 'EUR' ? usdAmt / rFx : usdAmt;
  };
  const pipVal = toAcct(units * pipSz);
  const mvVal = (h.status === 'PENDING' || !h.valuation) ? toAcct(units * epNum) : Number(h.valuation.market_value);
  const costVal = toAcct(units * epNum);
  const mvStr = fmtCcy(fmt(mvVal), pnlCode) + ((h.status === 'PENDING' || !h.valuation) ? ' ord' : '');
  const b2Lbl = isFx ? 'Pip Value | Notional' : (isIndex ? 'Exposure | 10pt Move' : 'Market Value | Cost');
  const b2Val = isFx
    ? ('<span style="white-space:nowrap">' + fmtCcy(pipVal.toFixed(2), pnlCode) + ' / pip</span><br><span style="font-size:0.84em;font-weight:500;color:#cbd5e1;white-space:nowrap">' + units.toLocaleString('en-US') + ' units</span>')
    : (isIndex
      ? ('<span style="white-space:nowrap">' + mvStr + '</span><br><span style="font-size:0.84em;font-weight:500;color:#cbd5e1;white-space:nowrap">±' + fmtCcy(toAcct(units * 10).toFixed(2), pnlCode) + ' / 10 pts</span>')
      : ('<span style="white-space:nowrap">' + mvStr + '</span><br><span style="font-size:0.84em;font-weight:500;color:#cbd5e1;white-space:nowrap">Cost ' + fmtCcy(fmt(costVal), pnlCode) + '</span>'));
  const fxBaseCcy = isFx && h.symbol.length === 6 ? h.symbol.slice(0, 3) : '';
  const fxQuoteCcy = isFx && h.symbol.length === 6 ? h.symbol.slice(3) : '';
  const spec = (window.instSpecCache || {})[h.symbol];
  const ess = Array.isArray(spec?.essentials) ? spec.essentials : [];
  const getEss = k => (ess.find(x => String(x.label || '').toLowerCase().includes(k)) || {}).value || '';
  const swapEss = getEss('daily swap') || getEss('swap');
  const divEss = getEss('dividend');
  let specDivYld = divYld, specDivRate = divRate;
  if (!hasDiv && divEss) {
    const mPct = String(divEss).match(/([0-9.]+)\s*%/);
    const mAmt = String(divEss).match(/\(([0-9.]+)\s*[A-Z]{3}/i);
    if (mPct) specDivYld = parseFloat(mPct[1]) || 0;
    if (mAmt) specDivRate = parseFloat(mAmt[1]) || (curNum * specDivYld / 100);
  }
  const hasAnyDiv = hasDiv || specDivYld > 0;
  let dailyPct = 0;
  let hasSwap = isFx;
  if (swapEss) {
    const parts = String(swapEss).split('|');
    const mLong = String(parts[0] || '').match(/([+-]?[0-9.]+)\s*%/);
    const mShort = String(parts[1] || '').match(/([+-]?[0-9.]+)\s*%/);
    const longPct = mLong ? (parseFloat(mLong[1]) || 0) : 0;
    const shortPct = mShort ? (parseFloat(mShort[1]) || 0) : 0;
    if (mLong || mShort) {
      window.fxSwapCache[h.symbol] = { longPct, shortPct };
      dailyPct = h.side === 'SHORT' ? shortPct : longPct;
      hasSwap = true;
      document.querySelectorAll('#d-pos-list [data-pid]').forEach(el => {
        const x = holdingsMap[el.dataset.pid]; if (!x) return;
        const rEl = el.querySelector('.pid-pnl');
        const nxt = fmtPosRowRight(x, h.current_price || x.current_price);
        if (rEl && rEl.innerHTML !== nxt) rEl.innerHTML = nxt;
      });
    }
  }
  const effQty = qtyNum > 0 ? qtyNum : 1;
  const swapUnits = isFx ? (effQty * 100000) : effQty; const notionalUsd = isFx ? (swapUnits * (fxBaseCcy === 'USD' ? 1 : (fxBaseCcy === 'EUR' ? rFx : curNum))) : (swapUnits * curNum * (h.currency === 'EUR' ? rFx : 1));
  const rawDailySwapUsd = hasSwap ? (notionalUsd * (dailyPct / 100)) : 0;
  const swapCcy = baseSel.value === 'NATIVE' ? (window.activePortfolioCurrency || 'EUR') : baseSel.value;
  const effDailySwap = swapCcy === 'EUR' ? rawDailySwapUsd / rFx : rawDailySwapUsd;
  const sessHi = pts.length > 0 ? Math.max(...pts.map(x => x.high)) : 0;
  const sessLo = pts.length > 0 ? Math.min(...pts.map(x => x.low)) : 0;
  const sessSwing = sessHi > 0 && sessLo > 0 ? (sessHi - sessLo) : 0;
  const sessSwingPct = sessLo > 0 ? (sessSwing / sessLo) * 100 : 0;
  const onePctMove = toAcct(units * curNum * 0.01);
  const effSign = effDailySwap >= 0 ? '+' : '-';
  const effWed = Number(effDailySwap.toFixed(2)) * 3;
  const lotTag = isFx ? (' (' + effQty + (effQty === 1 ? ' lot)' : ' lots)')) : ''; const b3Lbl = hasSwap ? ('<span onclick="event.stopPropagation();promptBrokerSwap(\'' + h.symbol + '\')" style="cursor:pointer;text-decoration:underline dotted" title="Click to set your broker exact Daily Swap %">' + (qtyNum <= 0 ? 'Est. Swap on Fill' + lotTag : 'Est. Swap ' + (h.side || 'LONG') + lotTag) + ' ✎</span>') : (hasAnyDiv ? 'Dividend Yield' : 'Sensitivity | Swing');
  const swapDp = 2;
  const swapSubTxt = isCrypto ? '7d/wk · 1× daily' : ('Wed 3× | ' + effSign + fmtCcy(Math.abs(effWed).toFixed(swapDp), swapCcy));
  const b3Val = hasSwap
    ? ('<span class="' + (effDailySwap >= 0 ? 'pos' : 'neg') + '" style="white-space:nowrap">' + effSign + fmtCcy(Math.abs(effDailySwap).toFixed(swapDp), swapCcy) + ' / day</span><br><span style="font-size:0.84em;font-weight:500;color:#cbd5e1;white-space:nowrap">' + swapSubTxt + '</span>')
    : (hasAnyDiv
      ? (() => { const isShDiv = h.side === 'SHORT'; const dCash = (specDivRate || (curNum * specDivYld / 100)) * effQty; const dSgn = isShDiv ? '-' : '+'; return '<span class="' + (isShDiv ? 'neg' : 'pos') + '" style="white-space:nowrap">' + specDivYld.toFixed(2) + '% yield</span><br><span style="font-size:0.84em;font-weight:500;color:#cbd5e1;white-space:nowrap">' + dSgn + fmtCcy(dCash.toFixed(2), hCcy(h)) + ' / yr est.</span>'; })()
      : ('<span style="white-space:nowrap">±' + fmtCcy(onePctMove.toFixed(2), pnlCode) + ' / 1%</span><br><span style="font-size:0.84em;font-weight:500;color:#cbd5e1;white-space:nowrap">' + (sessSwing > 0 ? ('Swing ' + (isIndex ? sessSwing.toFixed(1) + ' pts' : sessSwingPct.toFixed(2) + '%')) : '1% price move') + '</span>'));
  const slNum = h.stop_loss != null ? Number(h.stop_loss) : 0, tpNum = h.take_profit != null ? Number(h.take_profit) : 0;
  const fmtPips = p => p >= 10000 ? Math.round(p / 1000) + 'kp' : (p >= 1000 ? (p / 1000).toFixed(1) + 'kp' : (p >= 10 ? Math.round(p) + 'p' : p.toFixed(1) + 'p'));
  const fmtPct = p => p < 0.1 ? p.toFixed(2) + '%' : p.toFixed(1) + '%';
  const slDist = slNum > 0 && epNum > 0 ? (isFx ? fmtPips(Math.abs(epNum - slNum) / pipSz) : fmtPct((Math.abs(epNum - slNum) / epNum) * 100)) : '';
  const tpDist = tpNum > 0 && epNum > 0 ? (isFx ? fmtPips(Math.abs(tpNum - epNum) / pipSz) : fmtPct((Math.abs(tpNum - epNum) / epNum) * 100)) : '';
  const fmtBoxCash = v => { const a = Math.abs(v); return a >= 10000 ? (a / 1000).toFixed(1) + 'k' : (a >= 1000 ? (a / 1000).toFixed(2) + 'k' : a.toFixed(2)); };
  const slTpTargetCcy = baseSel.value === 'NATIVE' ? (window.activePortfolioCurrency || 'EUR') : baseSel.value;
  const toSlTpCcy = qAmt => {
    let usdAmt = qAmt;
    if (isFx && h.symbol.length === 6) {
      const bC = h.symbol.slice(0, 3), qC = h.symbol.slice(3);
      usdAmt = qC === 'USD' ? qAmt : (bC === 'USD' && curNum > 0 ? qAmt / curNum : (bC === 'EUR' && curNum > 0 ? (qAmt / curNum) * rFx : qAmt));
    } else {
      usdAmt = h.currency === 'EUR' ? qAmt * rFx : qAmt;
    }
    return slTpTargetCcy === 'EUR' ? usdAmt / rFx : usdAmt;
  };
  const isShortBox = String(h.side || '').toUpperCase() === 'SHORT';
  const slSigned = slNum > 0 ? (isShortBox ? (epNum - slNum) : (slNum - epNum)) : 0;
  const slLockedProfit = slNum > 0 && slSigned >= 0;
  const slCash = slNum > 0 ? fmtCcy((slLockedProfit ? '+' : '-') + fmtBoxCash(toSlTpCcy(Math.abs(slSigned) * units)), slTpTargetCcy) : '';
  const tpCash = tpNum > 0 ? fmtCcy('+' + fmtBoxCash(toSlTpCcy(Math.abs(tpNum - epNum) * units)), slTpTargetCcy) : '';
  const rrTxt = (slNum > 0 && !slLockedProfit && tpNum > 0 && Math.abs(epNum - slNum) > 0) ? ' | 1 : ' + (Math.abs(tpNum - epNum) / Math.abs(epNum - slNum)).toFixed(2) : '';
  const b4Lbl = window.activePortfolioReadOnly ? 'Broker Sync Mode' : ('SL / TP' + (rrTxt ? rrTxt : (slLockedProfit ? ' · Profit Locked' : ' Risk-Reward')));
  const b4Val = window.activePortfolioReadOnly
    ? '<div style="display:flex;align-items:center;justify-content:center;min-height:2.1rem;color:#38bdf8;font-weight:700">Read-Only Live</div>'
    : ((!slNum && !tpNum) ? '<div style="display:flex;align-items:center;justify-content:center;min-height:2.1rem;color:#94a3b8;font-weight:500">Not set</div>' : ((slNum ? '<div style="display:flex;align-items:center;justify-content:space-between;gap:0.35rem;line-height:1.25"><span class="pill ' + (slLockedProfit ? 'long' : 'short') + '" style="margin:0">SL</span><span class="' + (slLockedProfit ? 'pos' : 'neg') + '" style="font-size:0.88em;white-space:nowrap">' + slDist + ' | ' + slCash + '</span></div>' : '') + (tpNum ? '<div style="display:flex;align-items:center;justify-content:space-between;gap:0.35rem;line-height:1.25;margin-top:' + (slNum ? '0.28rem' : '0') + '"><span class="pill long" style="margin:0">TP</span><span class="pos" style="font-size:0.88em;white-space:nowrap">' + tpDist + ' | ' + tpCash + '</span></div>' : '')));
  const nextStatsHtml =
    '<div class="d-stat"><small>' + b1Lbl + '</small><strong>' + b1Val + '</strong></div>' +
    '<div class="d-stat"><small>' + b2Lbl + '</small><strong id="d-box2-val">' + b2Val + '</strong></div>' +
    '<div class="d-stat"><small>' + b3Lbl + '</small><strong id="d-box3-val">' + b3Val + '</strong></div>' +
    '<div class="d-stat"><small>' + b4Lbl + '</small><strong>' + b4Val + '</strong></div>';
  const stBox = document.getElementById('d-stats');
  if (stBox) { stBox.style.display = 'grid';
    if (stBox.innerHTML !== nextStatsHtml) stBox.innerHTML = nextStatsHtml;
    requestAnimationFrame(() => {
      stBox.querySelectorAll('.d-stat').forEach(box => {
        const el = box.querySelector('strong');
        if (!el) return;
        el.style.fontSize = '';
        const csB = getComputedStyle(box);
        const maxW = box.clientWidth - (parseFloat(csB.paddingLeft) || 0) - (parseFloat(csB.paddingRight) || 0);
        let needW = el.scrollWidth;
        el.querySelectorAll('div').forEach(row => {
          if (getComputedStyle(row).display === 'flex') {
            let rowW = 0;
            Array.from(row.children).forEach((c, idx) => { rowW += Math.max(c.scrollWidth, c.offsetWidth) + (idx > 0 ? 6 : 0); });
            if (rowW > needW) needW = rowW;
          }
        });
        el.querySelectorAll('span').forEach(ch => { if (ch.scrollWidth > needW) needW = ch.scrollWidth; });
        if (maxW > 0 && needW + 4 > maxW) {
          const curFs = parseFloat(getComputedStyle(el).fontSize) || 14;
          const scaled = Math.max(8.8, curFs * ((maxW - 4) / needW) * 0.95);
          el.style.fontSize = scaled.toFixed(1) + 'px';
        }
        const sm = box.querySelector('small');
        if (sm && maxW > 0) {
          sm.style.fontSize = '';
          if (sm.scrollWidth + 2 > maxW) {
            const smFs = parseFloat(getComputedStyle(sm).fontSize) || 11.5;
            sm.style.fontSize = Math.max(8.5, smFs * ((maxW - 2) / sm.scrollWidth) * 0.95).toFixed(1) + 'px';
          }
        }
      });
    });
  }
}

const lastPx = {};
function renderRowHtml(h) {
  const hc = hCcy(h);
  const lbl = fmtInstrumentLabel(h.symbol, h.name);
  const favTxt = isFavSym(h.symbol) ? 'Remove Favorite' : 'Add to Favorites';
  const delTxt = h.status === 'PENDING' ? 'Cancel Order' : 'Close / Delete';
  return '<tr data-id="' + h.id + '" data-sym-key="' + escH(String(h.symbol || '').replace(/^[^A-Z0-9]+/i, '').toUpperCase()) + '" onclick="if(!event.target.closest(\'button,.row-dots-dd\'))openDetail(' + h.id + ')">' +
    '<td class="sym-cell"><strong class="sym-title" title="' + escH(lbl) + '">' + escH(lbl) + '</strong> <span class="pill">' + mktTag(h.symbol, h.asset_type) + '</span></td>' +
    '<td>' + h.asset_type + '</td>' +
    '<td>' + h.quantity + '</td>' +
    '<td class="avg-cell">' + (String(h.avg_buy_price).includes('Orders') ? h.avg_buy_price : fmtCcy(Number(h.avg_buy_price).toFixed(h.asset_type === 'Forex' ? 4 : 2), hc)) + '</td>' +
    '<td class="px-cell"></td>' +
    '<td class="st-cell"></td>' +
    '<td class="mv-cell"></td>' +
    '<td class="pnl-cell"></td>' +
    '<td class="act-cell"><div class="row-dots-wrap"><button type="button" class="row-dots-btn" title="Actions" onclick="event.stopPropagation();toggleRowDotsMenu(event,' + h.id + ')">⋮</button><div id="row-dd-' + h.id + '" class="row-dots-dd" style="display:none"><button type="button" class="row-dd-fav" onclick="event.stopPropagation();closeRowDotsMenus();toggleRowFav(' + h.id + ')">' + favTxt + '</button><button type="button" onclick="event.stopPropagation();closeRowDotsMenus();openRowJournal(' + h.id + ')">Open in Journal</button><button type="button" class="row-dd-del" onclick="event.stopPropagation();closeRowDotsMenus();del(' + h.id + ')">' + delTxt + '</button></div></div></td></tr>';
}
function patchRow(tr, h) {
  const stTitle = tr.querySelector('.sym-title');
  if (stTitle) stTitle.textContent = fmtInstrumentLabel(h.symbol, h.name);
  const cs = ccySym(h.asset_type === "Forex" && h.symbol.length === 6 ? h.symbol.slice(3) : h.currency);
  const qCcy = cs;
  const utcSess = getInstrumentUtcSession(h.symbol, h.asset_type);
  const st = utcSess || String(h.market_state || '').toUpperCase();
  const cls = (st === 'LIVE' || st === 'REGULAR' || st === '24/7') ? 'pill live' : 'pill closed';
  const stLbl = (st === 'CLOSED' || st === 'HOLIDAY') ? 'MKT CLOSED'
    : (st === 'PRE' || st === 'PREPRE') ? 'PRE-MKT'
    : (st === 'POST' || st === 'POSTPOST') ? 'AFTER-HRS'
    : (st === 'REGULAR' ? 'OPEN' : st);
  const badge = stLbl ? '<span class="' + cls + '">' + stLbl + '</span>' : '';
  const vol = (h.volume != null && h.volume > 0) ? '<span class="sub">Vol: ' + Number(h.volume).toLocaleString('en-US') + '</span>' : '';
  const dpR = h.asset_type === 'Forex' ? 3 : 2;
  const hc = hCcy(h);
  const pxText = h.current_price != null ? fmtCcy(fmtExactPx(h.current_price, dpR), hc) : 'Waiting...';
  const avgCell = tr.querySelector('.avg-cell'); if (avgCell) { const nextAvg = String(h.avg_buy_price).includes('Orders') ? h.avg_buy_price : fmtCcy(Number(h.avg_buy_price).toFixed(h.asset_type === 'Forex' ? 4 : 2), hc); if (avgCell.innerHTML !== nextAvg) avgCell.innerHTML = nextAvg; }
  const pxCell = tr.querySelector('.px-cell');
    const sPill = h.side === 'LONG/SHORT' ? '<span class="pill" style="color:#0284c7;border-color:rgba(2,132,199,.4)">L / S</span>' : (h.side === 'SHORT' ? '<span class="pill short">' + fmtSideLbl('SHORT') + '</span>' : '<span class="pill long">' + fmtSideLbl('LONG') + '</span>');
  const pPill = h.status === 'PENDING' ? '<span class="pill pend">PENDING</span>' : '';
  const alPill = (h.near_sl ? '<span class="pill warn">NEAR SL</span>' : '') + (h.near_tp ? '<span class="pill warn">NEAR TP</span>' : '');
  const cntPill = h.pos_count > 1 ? '<span class="pill cnt">×' + h.pos_count + '</span>' : ''; const sc = tr.querySelector('.sym-cell');
  if (sc) {
    const cleanTick = String(h.symbol || '').replace(/^[^A-Z0-9]+/i, '');
    const hrn = fmtInstrumentLabel(h.symbol, h.name);
    const showSub = hrn && hrn.toUpperCase() !== cleanTick.toUpperCase();
    const fullLbl = hrn || cleanTick;
    sc.innerHTML = '<span class="cell-flex"><strong class="sym-title" data-full-name="' + escH(fullLbl) + '">' + escH(fullLbl) + '</strong>' + cntPill + sPill + pPill + alPill + '</span>' + (showSub ? '<span class="sub">' + escH(cleanTick) + '</span>' : '');
  }
  const stCell = tr.querySelector('.st-cell');
  if (pxCell && pxCell.innerHTML !== pxText) pxCell.innerHTML = pxText;
  if (stCell && stCell.innerHTML !== badge) stCell.innerHTML = badge;
  const valCode = baseSel.value === 'NATIVE' ? hc : baseSel.value;
  const mvCell = tr.querySelector('.mv-cell');
  let estMv = 0;
  if (h.status === 'PENDING' && h.current_price != null) {
    const px = Number(h.current_price), q = Number(h.quantity), rFx = Number(window.lastEurUsdRate || 1);
    if (h.asset_type === 'Forex' && h.symbol.length === 6) {
      const bCcy = h.symbol.slice(0, 3), qCode = h.symbol.slice(3);
      if (baseSel.value === 'NATIVE') {
        estMv = q * 100000 * px;
      } else {
        const usdNotional = bCcy === 'USD' ? (q * 100000) : (qCode === 'USD' ? q * 100000 * px : (bCcy === 'EUR' ? q * 100000 * rFx : q * 100000));
        estMv = baseSel.value === 'EUR' && rFx > 0 ? (usdNotional / rFx) : usdNotional;
      }
    } else {
      const rawVal = q * px;
      if (baseSel.value === 'NATIVE') estMv = rawVal;
      else if (h.currency === 'EUR' && baseSel.value === 'USD') estMv = rawVal * rFx;
      else if (h.currency === 'USD' && baseSel.value === 'EUR' && rFx > 0) estMv = rawVal / rFx;
      else estMv = rawVal;
    }
  }
  const fmtMvVal = v => valCode === 'JPY' ? Math.round(v).toLocaleString('en-US') : fmt(v);
  const nextMv = h.status === 'PENDING' ? (estMv > 0 ? fmtCcy(fmtMvVal(estMv), valCode) : 'Pending') : (h.valuation ? fmtCcy(fmtMvVal(h.valuation.market_value), valCode) : '—');
  if (mvCell.innerHTML !== nextMv) mvCell.innerHTML = nextMv;
  const pnlCell = tr.querySelector('.pnl-cell');
  const u = h.valuation ? Number(h.valuation.unrealized_pnl) : 0;
  const pct = h.valuation ? Number(h.valuation.pnl_percent).toFixed(2) : '0.00';
  const pctNum = Number(pct) || 0;
  let extraSub = '';
  if (h.status !== 'PENDING' && h.valuation) {
    const rFxR = Number(window.lastEurUsdRate || 1) || 1;
    const acctCode = window.activePortfolioCurrency || 'EUR';
    let usdEq = u;
    if (valCode === 'EUR') usdEq = u * rFxR;
    else if (valCode === 'JPY') {
      const uj = Number((window.livePrices || {})['USDJPY'] || (window.livePrices || {})['USDJPY=X'] || h.current_price || 155);
      usdEq = uj > 0 ? (u / uj) : 0;
    }
    const acctEq = acctCode === 'EUR' && rFxR > 0 ? (usdEq / rFxR) : usdEq;
    const grpItems = Object.values(holdingsMap || {}).filter(x => x.symbol === h.symbol && x.status === 'OPEN');
    let totSwapAcct = 0;
    grpItems.forEach(item => {
      if (typeof calcAccruedSwap === 'function') {
        const sw = calcAccruedSwap(item, Number(h.current_price || item.current_price || 0));
        if (sw && Number.isFinite(sw.accruedAcct)) totSwapAcct += sw.accruedAcct;
      }
    });
    const parts = [];
    if (baseSel.value === 'NATIVE' && valCode === 'JPY' && valCode !== acctCode && Number.isFinite(acctEq)) {
      parts.push('≈ ' + (acctEq >= 0 ? '+' : '-') + fmtPnl(acctEq) + ' ' + acctCode);
    }
    if (Math.abs(totSwapAcct) >= 0.01) {
      const netAcct = acctEq + totSwapAcct;
      parts.push('Swap ' + (totSwapAcct >= 0 ? '+' : '-') + Math.abs(totSwapAcct).toFixed(2) + ' · Net ' + (netAcct >= 0 ? '+' : '-') + Math.abs(netAcct).toFixed(2) + ' ' + acctCode);
    }
    if (parts.length) {
      extraSub = '<div style="font-size:0.7rem;line-height:1.22;opacity:0.78;margin-top:0.12rem;white-space:nowrap">' + parts.join(' · ') + '</div>';
    }
  }
  const nextPnl = h.status === 'PENDING'
    ? 'Pending'
    : (h.valuation ? '<div style="line-height:1.25;font-weight:600">' + fmtCcy((u >= 0 ? '+' : '-') + fmtPnl(u), valCode) + '</div><div style="font-size:0.75rem;line-height:1.2;opacity:0.88">' + (pctNum >= 0 ? '+' : '-') + Math.abs(pctNum).toFixed(2) + '%</div>' + extraSub : '—');
  pnlCell.className = 'pnl-cell' + (h.status === 'PENDING' ? '' : (u >= 0 ? ' pos' : ' neg'));
  pnlCell.style.color = h.status === 'PENDING' ? '#cbd5e1' : '';
  mvCell.style.color = h.status === 'PENDING' ? '#cbd5e1' : '';
  if (pnlCell.innerHTML !== nextPnl) pnlCell.innerHTML = nextPnl;
  const favBtn = tr.querySelector('.row-fav-btn');
  if (favBtn) {
    const isF = isFavSym(h.symbol);
    favBtn.classList.toggle('active', isF);
    favBtn.textContent = isF ? '★' : '☆';
    favBtn.title = isF ? 'Remove from Favorites' : 'Add to Favorites';
  }
}
function toggleRowFav(id) {
  const h = holdingsMap[id];
  if (!h) return;
  const sym = String(h.symbol || '').replace(/^[^A-Z0-9]+/i, '').toUpperCase();
  const keys = favStorageKeys();
  const s = getFavSyms();
  if (s.has(sym)) {
    s.delete(sym);
    const m = getFavMeta();
    delete m[sym];
    localStorage.setItem(keys.meta, JSON.stringify(m));
    pushFavToServer(sym, null, true);
  } else {
    s.add(sym);
    saveFavMeta(sym, h);
    pushFavToServer(sym, getFavMeta()[sym], false);
  }
  localStorage.setItem(keys.syms, JSON.stringify(Array.from(s)));
  syncDetailFavBtn();
  document.querySelectorAll('#rows tr[data-sym]:not(.fav-watch-row)').forEach(tr => {
    const x = holdingsMap[tr.dataset.id];
    if (x && String(x.symbol || '').replace(/^[^A-Z0-9]+/i, '').toUpperCase() === sym) patchRow(tr, x);
  });
  applyPosFilter();
}
let analyticsMode = localStorage.getItem('an_mode') || 'type';
function setAnalyticsMode(m) {
  analyticsMode = m;
  localStorage.setItem('an_mode', m);
  document.querySelectorAll('[data-an-mode]').forEach(el => el.classList.toggle('active', el.dataset.anMode === m));
  if (window.lastPortfolioData) renderPortfolioAnalytics(window.lastPortfolioData);
}
let analyticsScope = sessionStorage.getItem('an_scope') || 'auto';
window._globalAnCache = null;
window._globalAnLoading = false;
const ANALYTICS_PRETTY = {
  "GC=F": "Gold", "XAUUSD": "Gold", "SI=F": "Silver", "XAGUSD": "Silver", "CL=F": "Crude Oil",
  "SPY": "S&P 500", "^GSPC": "S&P 500", "US500": "S&P 500",
  "QQQ": "Nasdaq 100", "^IXIC": "Nasdaq 100", "US100": "Nasdaq 100",
  "NVDA": "Nvidia", "AAPL": "Apple", "MSFT": "Microsoft", "TSLA": "Tesla",
  "BTC-USD": "Bitcoin", "ETH-USD": "Ethereum",
  "EURUSD": "EUR / USD", "EURUSD=X": "EUR / USD",
  "USDJPY": "USD / JPY", "USDJPY=X": "USD / JPY",
  "GBPUSD": "GBP / USD", "GBPUSD=X": "GBP / USD"
};
function fmtAnalyticsName(h) {
  if (!h) return "";
  const raw = String(h.symbol || "").trim().toUpperCase();
  const clean = raw.replace(/^[^A-Z0-9]+/i, "");
  if (ANALYTICS_PRETTY[raw]) return ANALYTICS_PRETTY[raw];
  if (ANALYTICS_PRETTY[clean]) return ANALYTICS_PRETTY[clean];
  if (/^[A-Z]{6}(=X)?$/.test(clean)) return clean.slice(0, 3) + " / " + clean.slice(3, 6);
  const lbl = typeof fmtInstrumentLabel === "function" ? fmtInstrumentLabel(h.symbol, h.name) : "";
  return (lbl && lbl.toUpperCase() !== clean) ? lbl : (h.name || clean);
}
function setAnalyticsScope(sc) {
  analyticsScope = sc;
  try { sessionStorage.setItem('an_scope', sc); } catch (_) {}
  window._lastCorrKey = '';
  document.querySelectorAll('[data-an-scope]').forEach(b => b.classList.toggle('active', b.dataset.anScope === sc));
  if (window.lastPortfolioData) renderPortfolioAnalytics(window.lastPortfolioData);
}
async function ensureGlobalAnalyticsData() {
  if (window._globalAnCache || window._globalAnLoading) return;
  window._globalAnLoading = true;
  const basket = [
    { symbol: 'SPY', asset_type: 'Index', currency: 'USD', stop_loss: 520 },
    { symbol: 'QQQ', asset_type: 'Index', currency: 'USD', stop_loss: 440 },
    { symbol: 'NVDA', asset_type: 'Stock', currency: 'USD', stop_loss: 115 },
    { symbol: 'BTC-USD', asset_type: 'Crypto', currency: 'USD', stop_loss: 78000 },
    { symbol: 'GC=F', asset_type: 'Commodity', currency: 'USD', stop_loss: 2450 },
    { symbol: 'EURUSD', asset_type: 'Forex', currency: 'USD', stop_loss: 1.04 },
    { symbol: 'USDJPY', asset_type: 'Forex', currency: 'JPY', stop_loss: 148.0 }
  ];
  try {
    fetch('/portfolio/api/sentiment').then(r => r.ok ? r.json() : null).then(sd => {
      if (sd) {
        window._globalSentCache = { ts: Date.now(), data: sd };
        if (window.lastPortfolioData) renderPortfolioAnalytics(window.lastPortfolioData);
      }
    }).catch(() => {});
    const out = [];
    await Promise.all(basket.map(async (b, idx) => {
      const r = await fetch('/portfolio/api/history?symbol=' + encodeURIComponent(b.symbol) + '&asset_type=' + encodeURIComponent(b.asset_type) + '&range=1mo');
      if (!r.ok) return;
      const d = await r.json();
      const pts = Array.isArray(d.points) ? d.points : [];
      if (pts.length < 2) return;
      const first = Number(pts[0].close || 0), last = Number(pts[pts.length - 1].close || 0);
      if (first <= 0 || last <= 0) return;
      const allocUsd = 10000;
      const qty = b.asset_type === 'Forex' ? 0.10 : +(allocUsd / first).toFixed(4);
      const pct = ((last - first) / first) * 100;
      const pnlUsd = allocUsd * (pct / 100);
      const mvUsd = allocUsd + pnlUsd;
      out.push({
        id: 800000 + idx, symbol: b.symbol, asset_type: b.asset_type, currency: b.currency,
        side: 'LONG', status: 'OPEN', quantity: qty, avg_buy_price: first, current_price: last,
        stop_loss: b.stop_loss,
        valuation: { market_value: mvUsd, unrealized_pnl: pnlUsd, pnl_percent: pct }
      });
    }));
    if (out.length) window._globalAnCache = out;
  } catch (_) {}
  window._globalAnLoading = false;
  if (window.lastPortfolioData) renderPortfolioAnalytics(window.lastPortfolioData);
}
function renderPortfolioAnalytics(data) {
  window.lastPortfolioData = data;
  const userHoldings = (data.holdings || []).filter(h => (h.status || 'OPEN') === 'OPEN' && h.valuation);
  const effScope = analyticsScope === 'auto' ? (userHoldings.length > 0 ? 'mine' : 'global') : analyticsScope;
  document.querySelectorAll('[data-an-scope]').forEach(b => b.classList.toggle('active', b.dataset.anScope === effScope));
  const isGlob = effScope === 'global';
  const tAlloc = document.getElementById('an-alloc-title'); if (tAlloc) tAlloc.textContent = isGlob ? 'Global Market Basket Mix' : 'Allocation Breakdown';
  const tContrib = document.getElementById('an-contrib-title'); if (tContrib) tContrib.textContent = isGlob ? '30D Global Market Return Contribution' : 'Unrealized P&L Contribution by Position';
  const sContrib = document.getElementById('an-contrib-sub'); if (sContrib) sContrib.textContent = isGlob ? '30-day performance across top global benchmarks' : 'Winners vs. detractors in active portfolio';
  const tCorr = document.getElementById('an-corr-title'); if (tCorr) tCorr.textContent = isGlob ? 'Cross-Asset Correlation Matrix (30D Returns)' : 'Position Correlation Matrix (30D Returns)';
  if (!window._globalSentCache && !window._globalSentLoading) {
    window._globalSentLoading = true;
    fetch('/portfolio/api/sentiment').then(r => r.ok ? r.json() : null).then(sd => {
      window._globalSentLoading = false;
      if (sd) {
        window._globalSentCache = { ts: Date.now(), data: sd };
        if (window.lastPortfolioData) renderPortfolioAnalytics(window.lastPortfolioData);
      }
    }).catch(() => { window._globalSentLoading = false; });
  }
  if (!window._globalSentCache) ensureGlobalAnalyticsData();
  if (!window._globalSentCache) ensureGlobalAnalyticsData();
  if (effScope === 'global' && !window._globalAnCache) ensureGlobalAnalyticsData();
  const holdings = effScope === 'global' ? (window._globalAnCache || []) : userHoldings;
  const anCode = getGlobalDisplayCcy();
  const rFx = Number(data.eur_usd_rate || 1) || 1;
  const jpyRate = Number(Object.values(holdingsMap || {}).find(x => x.symbol === 'USDJPY')?.current_price || 159.5);
  const toAnCcy = (h, rawVal) => {
    if (effScope === 'global') return baseSel.value === 'EUR' ? rawVal / rFx : rawVal;
    if (baseSel.value !== 'NATIVE') return rawVal;
    const isFx = h.asset_type === 'Forex' && String(h.symbol || '').length === 6;
    const qC = isFx ? String(h.symbol).slice(3).toUpperCase() : String(h.currency || 'USD').toUpperCase();
    const bC = isFx ? String(h.symbol).slice(0, 3).toUpperCase() : '';
    const cp = Number(h.current_price || h.avg_buy_price || 0);
    if (qC === 'USD') return rawVal;
    if (qC === 'EUR') return rawVal * rFx;
    if (qC === 'JPY') return rawVal / (jpyRate > 0 ? jpyRate : 159.5);
    if (isFx && bC === 'USD' && cp > 0) return rawVal / cp;
    if (isFx && bC === 'EUR' && cp > 0) return (rawVal / cp) * rFx;
    return rawVal;
  };
  const palette = ['#f59e0b', '#2dd4bf', '#0284c7', '#4ade80', '#f87171', '#c084fc', '#fb923c'];
  const groups = {};
  holdings.forEach(h => {
    const dSym = fmtAnalyticsName(h); const k = analyticsMode === 'symbol' ? dSym : (analyticsMode === 'currency' ? (h.currency || 'USD') : (h.asset_type || 'Stock'));
    const mv = Math.abs(toAnCcy(h, Number(h.valuation.market_value || 0)));
    groups[k] = (groups[k] || 0) + mv;
  });
  const entries = Object.entries(groups).sort((a, b) => b[1] - a[1]);
  const totalMv = entries.reduce((s, x) => s + x[1], 0);
  const donut = document.getElementById('an-donut'), leg = document.getElementById('an-legend');
  if (donut && leg) {
    if (!entries.length || totalMv <= 0) {
      donut.innerHTML = '<circle cx="90" cy="90" r="65" fill="none" stroke="#1e293b" stroke-width="24"/><text x="90" y="94" text-anchor="middle" fill="#cbd5e1" font-size="13">No open pos</text>';
      leg.innerHTML = '<div style="color:#cbd5e1;font-size:0.84rem">Open positions appear here automatically.</div>';
    } else {
      const r = 65, cx = 90, cy = 90, circ = 2 * Math.PI * r;
      let acc = 0;
      const rings = entries.map(([k, v], idx) => {
        const frac = v / totalMv, dash = frac * circ, off = -acc * circ;
        acc += frac;
        return '<circle cx="' + cx + '" cy="' + cy + '" r="' + r + '" fill="none" stroke="' + palette[idx % palette.length] + '" stroke-width="24" stroke-dasharray="' + dash.toFixed(2) + ' ' + circ.toFixed(2) + '" stroke-dashoffset="' + off.toFixed(2) + '" transform="rotate(-90 ' + cx + ' ' + cy + ')"/>';
      }).join('');
      const centerTxt = (totalMv >= 10000 ? (totalMv / 1000).toFixed(1) + 'k' : fmt(totalMv)) + ' ' + anCode;
      donut.innerHTML = rings + '<text x="90" y="85" text-anchor="middle" fill="#94a3b8" font-size="12.5">Active MV</text><text x="90" y="105" text-anchor="middle" fill="#f8fafc" font-size="16" font-weight="700">' + centerTxt + '</text>';
      leg.innerHTML = entries.slice(0, 5).map(([k, v], idx) => {
        const pct = ((v / totalMv) * 100).toFixed(1);
        return '<div class="an-leg-item"><span style="display:inline-flex;align-items:center;gap:0.45rem;min-width:0;flex:1"><span style="width:9px;height:9px;border-radius:2px;background:' + palette[idx % palette.length] + ';flex-shrink:0"></span><strong style="color:#e2e8f0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' + k + '</strong></span><span style="color:#cbd5e1;white-space:nowrap;margin-left:auto;text-align:right;font-variant-numeric:tabular-nums">' + pct + '% <span style="color:#475569;margin:0 0.2rem">|</span> ' + fmtCcy(fmt(v), anCode) + '</span></div>';
      }).join('');
    }
  }
  renderPnlContribution(holdings); if (typeof applyAnalyticsFoldStates === 'function') applyAnalyticsFoldStates();
  renderCorrelationMatrix(holdings);
  const kpiEl = document.getElementById('an-kpis');
  if (kpiEl) {
    let topG = null, topL = null, maxSymW = 0, maxSymName = '—', slRisk = 0, noSlCnt = 0;
    const bySymMv = {};
    holdings.forEach(h => {
      const u = toAnCcy(h, Number(h.valuation.unrealized_pnl || 0)), mv = Math.abs(toAnCcy(h, Number(h.valuation.market_value || 0)));
      const dSym2 = fmtAnalyticsName(h); bySymMv[dSym2] = (bySymMv[dSym2] || 0) + mv;
      if (!topG || u > topG.u) topG = { sym: dSym2, u, pct: Number(h.valuation.pnl_percent || 0) };
      if (!topL || u < topL.u) topL = { sym: dSym2, u, pct: Number(h.valuation.pnl_percent || 0) };
      const sl = h.stop_loss != null ? Number(h.stop_loss) : 0, ep = Number(h.avg_buy_price) || 0, q = Number(h.quantity) || 0;
      if (sl > 0 && ep > 0 && q > 0) {
        const units = h.asset_type === 'Forex' ? q * 100000 : q;
        let qRisk = toAnCcy(h, Math.abs(ep - sl) * units);
        if (baseSel.value !== 'NATIVE') {
          const usdR = h.currency === 'EUR' ? Math.abs(ep - sl) * units * rFx : Math.abs(ep - sl) * units;
          qRisk = baseSel.value === 'EUR' ? usdR / rFx : usdR;
        }
        slRisk += qRisk;
      } else { noSlCnt += 1; }
    });
    Object.entries(bySymMv).forEach(([s, v]) => { if (totalMv > 0 && (v / totalMv) * 100 > maxSymW) { maxSymW = (v / totalMv) * 100; maxSymName = s; } });
    const gTxt = topG && topG.u > 0 ? '<span class="pos">' + topG.sym + ' ' + fmtCcy('+' + fmt(topG.u), anCode) + '</span>' : '<span style="color:#94a3b8">—</span>';
    const lTxt = topL && topL.u < 0 ? '<span class="neg">' + topL.sym + ' ' + fmtCcy('-' + fmt(Math.abs(topL.u)), anCode) + '</span>' : '<span style="color:#94a3b8">None</span>';
    const concCls = maxSymW > 55 ? 'style="color:#fbbf24"' : '';
    const concTxt = totalMv > 0 ? '<span ' + concCls + '>' + maxSymName + ' | ' + maxSymW.toFixed(1) + '%</span>' : '—';
    const riskTxt = slRisk > 0 ? '<span class="neg">' + fmtCcy('-' + fmt(slRisk), anCode) + '</span>' + (noSlCnt ? ' <span style="font-size:0.74em;color:#fbbf24">| ' + noSlCnt + ' no SL</span>' : '') : (noSlCnt ? '<span style="color:#fbbf24">' + noSlCnt + ' open without SL</span>' : '—');
    let longMv = 0, shortMv = 0;
    holdings.forEach(h => {
      const mv = Math.abs(toAnCcy(h, Number(h.valuation.market_value || 0)));
      if ((h.side || 'LONG') === 'SHORT') shortMv += mv; else longMv += mv;
    });
    const cashAn = effScope === 'global' ? 0 : (baseSel.value === 'NATIVE' ? (Number(data.cash_balance || 0) * (data.base_currency === 'EUR' ? rFx : 1)) : Number(data.cash_balance || 0));
    const totEqAn = longMv + shortMv + Math.max(0, cashAn);
    const longPct = totEqAn > 0 ? ((longMv / totEqAn) * 100).toFixed(0) : '0';
    const shortPct = totEqAn > 0 ? ((shortMv / totEqAn) * 100).toFixed(0) : '0';
    const cashPct = totEqAn > 0 ? ((Math.max(0, cashAn) / totEqAn) * 100).toFixed(0) : '0';
    const expTxt = totEqAn > 0
      ? ('<span class="pos">L ' + longPct + '%</span>' + (Number(shortPct) > 0 ? ' · <span class="neg">S ' + shortPct + '%</span>' : '') + ' · <span style="color:#94a3b8">Cash ' + cashPct + '%</span>')
      : '—';
    let ctList = Array.isArray(data.closed_trades) ? data.closed_trades : (window._anTradesCache || []);
    if (!Array.isArray(data.closed_trades)) {
      const tUrl = '/portfolio/api/trades?base=' + encodeURIComponent(anCode) + (window.activePortfolioId ? ('&portfolio_id=' + encodeURIComponent(window.activePortfolioId)) : '');
      if (window._anTradesUrl !== tUrl) {
        window._anTradesUrl = tUrl;
        fetch(tUrl).then(r => r.ok ? r.json() : []).then(arr => { window._anTradesCache = Array.isArray(arr) ? arr : []; renderAnalytics(data); }).catch(() => {});
      }
    }
    const wins = ctList.filter(t => Number(t.converted_pnl ?? t.realized_pnl ?? 0) > 0);
    const losses = ctList.filter(t => Number(t.converted_pnl ?? t.realized_pnl ?? 0) < 0);
    const grossWin = wins.reduce((s, t) => s + Number(t.converted_pnl ?? t.realized_pnl ?? 0), 0);
    const grossLoss = Math.abs(losses.reduce((s, t) => s + Number(t.converted_pnl ?? t.realized_pnl ?? 0), 0));
    const wrPct = ctList.length ? Math.round((wins.length / ctList.length) * 100) : 0;
    const pfStr = grossLoss > 0 ? (grossWin / grossLoss).toFixed(2) + 'x' : (grossWin > 0 ? '∞' : '—');
    const pfTxt = ctList.length
      ? ('<span class="' + (wrPct >= 50 ? 'pos' : 'neg') + '">' + wrPct + '% Win</span> <span style="color:#475569">|</span> PF ' + pfStr)
      : '<span style="color:#94a3b8">No closed trades</span>';

    const gSd = window._globalSentCache?.data;
    const kpiCard = kpiEl.closest('.an-box, .an-card, .card') || kpiEl.parentElement;
    if (gSd && kpiCard && kpiCard.parentNode) {
      let sentCard = document.getElementById('an-global-sentiment');
      if (!sentCard) {
        sentCard = document.createElement('div');
        sentCard.id = 'an-global-sentiment';
        sentCard.className = 'an-box';
        sentCard.style.gridColumn = '1 / -1';
        const afterPro = document.getElementById('an-pro-div-card') || document.getElementById('an-pro-risk-card');
        const refNode = (isProEnabled() && afterPro && afterPro.parentNode === kpiCard.parentNode) ? afterPro.nextSibling : kpiCard.nextSibling;
        kpiCard.parentNode.insertBefore(sentCard, refNode);
      }
      sentCard.style.display = '';
      const pairRow = (b, bLbl, r, rLbl) => {
        const bBig = b >= r ? 'font-size:1.25rem;font-weight:900' : 'font-size:0.88rem;font-weight:700;opacity:0.82';
        const rBig = r > b ? 'font-size:1.25rem;font-weight:900' : 'font-size:0.88rem;font-weight:700;opacity:0.82';
        return '<div style="display:flex;justify-content:space-between;align-items:baseline;gap:0.4rem"><span class="pos" style="' + bBig + '">' + b + '% ' + bLbl + '</span><span class="neg" style="' + rBig + '">' + r + '% ' + rLbl + '</span></div>';
      };
      const splitBar = b => '<div style="height:7px;border-radius:999px;background:#ef4444;overflow:hidden;margin-top:0.45rem;display:flex"><div style="height:100%;background:#22c55e;border-radius:999px;width:' + b + '%"></div></div>';
      const tileSt = 'padding:0.85rem 1rem;min-height:84px;display:flex;flex-direction:column;justify-content:space-between;border-radius:0.6rem;background:rgba(148,163,184,0.07);border:1px solid rgba(148,163,184,0.22);min-width:0';
      const eqB = gSd.cnn_score != null ? Math.round(Number(gSd.cnn_score)) : null;
      const crB = gSd.crypto_score != null ? Math.round(Number(gSd.crypto_score)) : null;
      const rawCot = Array.isArray(gSd.cot) && gSd.cot.length ? gSd.cot : (Array.isArray(gSd.cot_positions) && gSd.cot_positions.length ? gSd.cot_positions : []);
      const cotList = rawCot.length ? rawCot.slice(0, 3).map(c => ({
        name: c.name || c.contract || c.market || 'Index',
        bull: Math.round(Number(c.bull_pct ?? c.bull ?? c.long_pct ?? 50))
      })) : [
        { name: 'S&P 500', bull: 80 },
        { name: 'NASDAQ-100', bull: 70 },
        { name: 'Gold (XAU)', bull: 72 }
      ];
      sentCard.innerHTML =
        '<div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:0.4rem;margin-bottom:0.7rem"><div style="display:flex;align-items:center;flex-wrap:wrap;gap:0.5rem"><span style="font-size:var(--fs-base);font-weight:700;color:#cbd5e1">Global Market Sentiment &amp; Institutional Positioning</span><span style="font-size:0.74rem!important;font-weight:400!important;color:#94a3b8!important">CNN Fear &amp; Greed · Crypto Mood · CFTC Futures Positioning</span></div></div>' +
        '<div class="an-sent-grid" style="display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:0.75rem">' +
          '<div style="' + tileSt + '"><div style="font-size:0.78rem;font-weight:600;opacity:0.85;margin-bottom:0.35rem">CNN Equities Mood</div>' + (eqB != null ? pairRow(eqB, 'Bull', 100 - eqB, 'Bear') + splitBar(eqB) : '<div style="font-size:0.76rem;opacity:0.75">Syncing...</div>') + '</div>' +
          '<div style="' + tileSt + '"><div style="font-size:0.78rem;font-weight:600;opacity:0.85;margin-bottom:0.35rem">Crypto Fear &amp; Greed</div>' + (crB != null ? pairRow(crB, 'Greed', 100 - crB, 'Fear') + splitBar(crB) : '<div style="font-size:0.76rem;opacity:0.75">Syncing...</div>') + '</div>' +
          cotList.map(c => '<div style="' + tileSt + '"><div style="font-size:0.78rem;font-weight:600;opacity:0.85;margin-bottom:0.35rem">CFTC Institutional · ' + escH(c.name) + '</div>' + pairRow(c.bull, 'Bull', 100 - c.bull, 'Bear') + splitBar(c.bull) + '</div>').join('') +
        '</div>';
      if (typeof applyAnalyticsFoldStates === 'function') applyAnalyticsFoldStates();
    }
    kpiEl.innerHTML =
      '<div class="an-kpi"><small>Top Gainer</small><strong>' + gTxt + '</strong></div>' +
      '<div class="an-kpi"><small>Top Drawdown</small><strong>' + lTxt + '</strong></div>' +
      '<div class="an-kpi"><small>Max Concentration</small><strong>' + concTxt + '</strong></div>' +
      '<div class="an-kpi"><small>Capital at Risk (SL)</small><strong>' + riskTxt + '</strong></div>' +
      '<div class="an-kpi"><small>Portfolio Exposure</small><strong>' + expTxt + '</strong></div>' +
      '<div class="an-kpi"><small>Realized Win / PF</small><strong>' + pfTxt + '</strong></div>';

    const kpiCardMy = kpiEl.closest('.an-card, .card') || kpiEl.parentElement;
    let proRiskCard = document.getElementById('an-pro-risk-card');
    if (!isProEnabled()) {
      if (proRiskCard) proRiskCard.remove(); const _dC = document.getElementById('an-pro-div-card'); if (_dC) _dC.remove();
    } else if (kpiCardMy && kpiCardMy.parentNode) {
      if (!proRiskCard) {
        proRiskCard = document.createElement('div');
        proRiskCard.id = 'an-pro-risk-card';
        proRiskCard.className = 'an-box pro-only';
        proRiskCard.style.width = '100%';
        proRiskCard.style.boxSizing = 'border-box';
        proRiskCard.style.gridColumn = '1 / -1';
        kpiCardMy.parentNode.insertBefore(proRiskCard, kpiCardMy.nextSibling);
      }
      proRiskCard.style.display = '';
      if (typeof renderProPortfolioIntelCard === 'function') {
        renderProPortfolioIntelCard(proRiskCard, anCode);
      }
      let proDivCard = document.getElementById('an-pro-div-card');
      if (!proDivCard) {
        proDivCard = document.createElement('div');
        proDivCard.id = 'an-pro-div-card';
        proDivCard.className = 'an-box pro-only';
        proDivCard.style.width = '100%';
        proDivCard.style.boxSizing = 'border-box';
        proDivCard.style.gridColumn = '1 / -1';
        proRiskCard.parentNode.insertBefore(proDivCard, proRiskCard.nextSibling);
      }
      proDivCard.style.display = '';
      if (typeof renderProDivergenceCard === 'function') {
        renderProDivergenceCard(proDivCard);
      }
      const _sC = document.getElementById('an-global-sentiment');
      if (_sC && proDivCard.parentNode === _sC.parentNode) {
        proDivCard.parentNode.insertBefore(_sC, proDivCard.nextSibling);
      }
    }
  }
}
if (localStorage.getItem('an_hidden') === '1') { const b = document.getElementById('an-body'), btn = document.getElementById('an-toggle-btn'); if (b && btn) { b.style.display = 'none'; btn.textContent = 'Show ▾'; } }
document.querySelectorAll('[data-an-mode]').forEach(el => el.classList.toggle('active', el.dataset.anMode === analyticsMode));

window._corrCache = window._corrCache || {};
async function renderCorrelationMatrix(holdings) {
  const grid = document.getElementById('an-corr-grid'), badge = document.getElementById('an-corr-badge');
  if (!grid || !badge) return;
  const openList = [];
  const seen = new Set();
  (holdings || []).filter(h => (h.status || 'OPEN') === 'OPEN').forEach(h => {
    const k = h.symbol + '|' + (h.side || 'LONG');
    if (!seen.has(k) && openList.length < 8) { seen.add(k); openList.push(h); }
  });
  if (openList.length < 2) {
    badge.textContent = 'Need 2+ open positions';
    grid.innerHTML = '<div style="font-size:0.82rem;opacity:0.75;padding:0.35rem 0">Open at least 2 positions to compute pairwise return correlations.</div>';
    return;
  }
  const key = openList.map(h => h.symbol + ':' + (h.side || 'LONG')).join(',');
  if (window._lastCorrKey === key && grid.innerHTML) return;
  window._lastCorrKey = key;
  const series = await Promise.all(openList.map(async h => {
    const ck = h.symbol + '|' + h.asset_type;
    if (!window._corrCache[ck]) {
      const qSym = (h.asset_type === 'Index' && !h.symbol.startsWith('^')) ? ('^' + h.symbol) : h.symbol;
      const r = await fetch('/portfolio/api/history?symbol=' + encodeURIComponent(qSym) + '&asset_type=' + encodeURIComponent(h.asset_type) + '&range=1mo');
      if (r.ok) { const d = await r.json(); window._corrCache[ck] = (d.points || []).map(pt => ({ t: Math.floor(pt.ts / 86400), c: Number(pt.close) })).filter(x => x.c > 0); }
      else window._corrCache[ck] = [];
    }
    const pts = window._corrCache[ck], ret = {};
    const dir = (h.side || 'LONG').toUpperCase() === 'SHORT' ? -1 : 1;
    for (let i = 1; i < pts.length; i++) ret[pts[i].t] = dir * ((pts[i].c - pts[i - 1].c) / pts[i - 1].c);
    const baseLbl = fmtAnalyticsName(h);
    const fullRaw = String(h.name || baseLbl || h.symbol || '').trim();
    const symUp = String(h.symbol || '').trim().toUpperCase();
    const fullTitle = fullRaw || symUp;
    return { lbl: baseLbl + (dir < 0 ? ' (S)' : ''), fullTitle: fullTitle + (dir < 0 ? ' · Short' : ''), ret };
  }));
  const pearson = (a, b) => {
    const days = Object.keys(a).filter(d => b[d] !== undefined);
    if (days.length < 4) return null;
    const n = days.length, ma = days.reduce((s, d) => s + a[d], 0) / n, mb = days.reduce((s, d) => s + b[d], 0) / n;
    let num = 0, da = 0, db = 0;
    days.forEach(d => { const xa = a[d] - ma, xb = b[d] - mb; num += xa * xb; da += xa * xa; db += xb * xb; });
    return (da > 0 && db > 0) ? Math.max(-1, Math.min(1, num / Math.sqrt(da * db))) : 0;
  };
  if (!document.getElementById('an-corr-style')) {
    const st = document.createElement('style');
    st.id = 'an-corr-style';
    st.textContent =
      '.an-corr-scroll{overflow-x:auto;-webkit-overflow-scrolling:touch;width:100%;position:relative}' +
      '.an-corr-tbl{width:max-content;min-width:100%;border-collapse:separate;border-spacing:0;font-size:0.78rem;text-align:center;font-variant-numeric:tabular-nums}' +
      '.an-corr-tbl th.corr-sticky,.an-corr-tbl td.corr-sticky{position:sticky;left:0;z-index:3;text-align:left;background:#111827;box-shadow:2px 0 6px rgba(0,0,0,0.28);max-width:148px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}' +
      'body.light-theme .an-corr-tbl th.corr-sticky,body.light-theme .an-corr-tbl td.corr-sticky{background:#ffffff;box-shadow:2px 0 6px rgba(15,23,42,0.09)}' +
      '.an-corr-tbl th.corr-col-hdr{max-width:108px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;cursor:pointer}' +
      '.an-corr-tbl td.corr-sticky{cursor:pointer}' +
      '#corr-name-tip{position:fixed;z-index:99999;pointer-events:none;background:#ffffff;color:#0f172a;border:1px solid #cbd5e1;border-radius:7px;padding:0.36rem 0.62rem;font-size:0.76rem;font-weight:700;box-shadow:0 6px 18px rgba(15,23,42,0.18);max-width:260px;white-space:normal;line-height:1.3;display:none}' +
      '@media(max-width:900px){.an-corr-tbl th.corr-sticky,.an-corr-tbl td.corr-sticky{max-width:112px;font-size:0.74rem;padding:0.38rem 0.42rem!important}.an-corr-tbl th.corr-col-hdr{max-width:82px;font-size:0.72rem}}' +
      '@media(max-width:600px){.an-corr-tbl th.corr-sticky,.an-corr-tbl td.corr-sticky{max-width:88px;font-size:0.71rem;padding:0.35rem 0.36rem!important}.an-corr-tbl th.corr-col-hdr{max-width:68px;font-size:0.69rem}}';
    document.head.appendChild(st);
  }
  let pairSum = 0, pairCnt = 0;
  let html = '<div class="an-corr-scroll"><table class="an-corr-tbl"><thead><tr><th class="corr-sticky" style="padding:0.4rem 0.5rem;border-bottom:1px solid #334155">Position</th>';
  series.forEach(s => { html += '<th class="corr-col-hdr" data-full-name="' + escH(s.fullTitle) + '" style="padding:0.4rem 0.45rem;border-bottom:1px solid #334155">' + escH(s.lbl) + '</th>'; });
  html += '</tr></thead><tbody>';
  series.forEach((row, i) => {
    html += '<tr><td class="corr-sticky" data-full-name="' + escH(row.fullTitle) + '" style="padding:0.42rem 0.5rem;font-weight:700;border-bottom:1px solid rgba(148,163,184,0.14)">' + escH(row.lbl) + '</td>';
    series.forEach((col, cIdx) => {
      if (i === cIdx) { html += '<td style="padding:0.42rem 0.45rem;background:rgba(148,163,184,0.14);font-weight:700;border-bottom:1px solid rgba(148,163,184,0.14)">1.00</td>'; return; }
      const r = pearson(row.ret, col.ret);
      if (r === null) { html += '<td style="padding:0.42rem 0.45rem;opacity:0.5;border-bottom:1px solid rgba(148,163,184,0.14)">—</td>'; return; }
      if (cIdx > i) { pairSum += r; pairCnt++; }
      const bg = r >= 0.65 ? 'rgba(239,68,68,0.28)' : (r >= 0.25 ? 'rgba(245,158,11,0.22)' : (r <= -0.35 ? 'rgba(16,185,129,0.28)' : 'rgba(148,163,184,0.08)'));
      const fg = r >= 0.65 ? '#fca5a5' : (r <= -0.35 ? '#6ee7b7' : 'inherit');
      html += '<td title="' + escH(row.fullTitle + ' × ' + col.fullTitle + ': ' + (r >= 0 ? '+' : '') + r.toFixed(2)) + '" style="padding:0.42rem 0.45rem;background:' + bg + ';color:' + fg + ';font-weight:700;border-bottom:1px solid rgba(148,163,184,0.14)">' + (r >= 0 ? '+' : '') + r.toFixed(2) + '</td>';
    });
    html += '</tr>';
  });
  html += '</tbody></table></div>';
  grid.innerHTML = html;
  bindTruncTip(grid);
  const avg = pairCnt > 0 ? (pairSum / pairCnt) : 0;
  badge.innerHTML = 'Avg Pairwise Corr: <strong style="color:' + (avg >= 0.5 ? '#f87171' : (avg <= 0.15 ? '#34d399' : '#fbbf24')) + '">' + (avg >= 0 ? '+' : '') + avg.toFixed(2) + '</strong> (' + (avg >= 0.5 ? 'High Concentration' : (avg <= 0.15 ? 'Well Diversified' : 'Moderate')) + ')';
}

let eqRange = '1mo', eqBench = '^GSPC', lastEqKey = '', eqResizeTmr = null;
window.addEventListener('resize', () => { clearTimeout(eqResizeTmr); eqResizeTmr = setTimeout(() => { if (document.getElementById('eq-chart')) loadEquityCurve(true); }, 160); });
window.addEventListener('orientationchange', () => setTimeout(() => { if (document.getElementById('eq-chart')) loadEquityCurve(true); }, 220));
function toggleEqBigger() {
  window.eqBigView = !window.eqBigView;
  const btn = document.getElementById('eq-big-btn');
  if (btn) {
    btn.classList.toggle('active', window.eqBigView);
    btn.textContent = window.eqBigView ? '⤡ Standard View' : '⤢ Bigger View';
  }
  loadEquityCurve(true);
}
function setEqRange(r) {
  eqRange = r;
  document.querySelectorAll('[data-eq-r]').forEach(b => b.classList.toggle('active', b.dataset.eqR === r));
  loadEquityCurve(true);
}
function setEqBench(b) {
  eqBench = b;
  document.querySelectorAll('[data-eq-b]').forEach(el => el.classList.toggle('active', el.dataset.eqB === b));
  loadEquityCurve(true);
}
async function loadEquityCurve(force) {
  const key = eqRange + '|' + eqBench;
  if (!force && key === lastEqKey) return;
  lastEqKey = key;
  const svg = document.getElementById('eq-chart'), sumEl = document.getElementById('eq-summary');
  if (!svg || !sumEl) return;
  const r = await fetch('/portfolio/api/equity?range=' + encodeURIComponent(eqRange) + '&bench=' + encodeURIComponent(eqBench));
  if (!r.ok) return;
  const d = await r.json();
  const pts = d.points || [];
  if (pts.length < 2) {
    svg.innerHTML = '<text x="50%" y="50%" text-anchor="middle" fill="#cbd5e1" font-size="13">Open at least 1 position to plot equity curve</text>';
    sumEl.textContent = 'No active curve data';
    return;
  }
  const last = pts[pts.length - 1];
  const alpha = last.port_pct - last.bench_pct;
  const pCol = last.port_pct >= 0 ? '#4ade80' : '#f87171';
  const aCol = alpha >= 0 ? '#4ade80' : '#f87171';
  sumEl.innerHTML =
    '<span style="color:' + pCol + ';font-weight:700">Portfolio ' + (last.port_pct >= 0 ? '+' : '') + last.port_pct.toFixed(2) + '%</span>' +
    ' | <span style="color:#0284c7">' + String(d.benchmark || '').replace(/^[^A-Z0-9]+/i, '') + ' ' + (last.bench_pct >= 0 ? '+' : '') + last.bench_pct.toFixed(2) + '%</span>' +
    ' | <span style="color:' + aCol + ';font-weight:700">Alpha ' + (alpha >= 0 ? '+' : '') + alpha.toFixed(2) + '%</span>';
  const isMob = window.innerWidth <= 680;
  const isBig = Boolean(window.eqBigView);
  const rectW = Math.round(svg.getBoundingClientRect().width || 0);
  const W = rectW > 200 ? rectW : (isMob ? 380 : 1120), H = isBig ? (isMob ? 380 : 520) : (isMob ? 240 : 305), padL = 12, padR = isMob ? 54 : 62, padT = 18, padB = 30;
  svg.style.height = H + 'px';
  svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
  const plotW = W - padL - padR, plotH = H - padT - padB;
  const allV = pts.flatMap(p => [p.port_pct, p.bench_pct, 0]);
  const rMin = Math.min(...allV), rMax = Math.max(...allV), padV = ((rMax - rMin) || 1) * 0.1;
  const min = rMin - padV, max = rMax + padV, span = (max - min) || 1;
  const xOf = i => padL + (i / (pts.length - 1)) * plotW;
  const yOf = v => padT + plotH - ((v - min) / span) * plotH;
  const yTicks = [max, (max + min) / 2, min];
  const grid = yTicks.map(v => '<line x1="' + padL + '" y1="' + yOf(v).toFixed(1) + '" x2="' + (W - padR) + '" y2="' + yOf(v).toFixed(1) + '" stroke="#1e293b" stroke-width="1"/><text x="' + (W - padR + 6) + '" y="' + (yOf(v) + 4).toFixed(1) + '" fill="#94a3b8" font-size="12">' + (v >= 0 ? '+' : '') + v.toFixed(1) + '%</text>').join('');
  const zeroLine = '<line x1="' + padL + '" y1="' + yOf(0).toFixed(1) + '" x2="' + (W - padR) + '" y2="' + yOf(0).toFixed(1) + '" stroke="#475569" stroke-width="1" stroke-dasharray="3,3"/>';
  const bPoly = pts.map((p, i) => xOf(i).toFixed(1) + ',' + yOf(p.bench_pct).toFixed(1)).join(' ');
  const pPoly = pts.map((p, i) => xOf(i).toFixed(1) + ',' + yOf(p.port_pct).toFixed(1)).join(' ');
  const xIdxs = [0, Math.floor((pts.length - 1) / 2), pts.length - 1];
  const xLbls = xIdxs.map((idx, k) => {
    const dt = new Date(pts[idx].ts * 1000).toLocaleDateString([], { day: '2-digit', month: 'short' });
    const anc = k === 0 ? 'start' : (k === 2 ? 'end' : 'middle');
    return '<text x="' + xOf(idx).toFixed(1) + '" y="' + (H - 6) + '" fill="#94a3b8" font-size="11.5" text-anchor="' + anc + '">' + dt + '</text>';
  }).join('');
  svg.innerHTML = grid + zeroLine +
    '<polyline fill="none" stroke="#0284c7" stroke-width="1.8" stroke-dasharray="4,3" points="' + bPoly + '"/>' +
    '<polyline fill="none" stroke="#f59e0b" stroke-width="2.8" points="' + pPoly + '"/>' +
    xLbls;
}

window.activePortfolioId = Number(localStorage.getItem('active_portfolio_id') || 0) || null;
window.userPortfolios = [];

function isDemoUser() {
  return Boolean(window.currentUserObj && window.currentUserObj.provider === 'demo');
}

function detectActiveTopView() {
  const vis = id => { const el = document.getElementById(id); return Boolean(el && el.style.display !== 'none'); };
  if (vis('analytics-view')) return 'analytics';
  if (vis('marketplace-view')) return 'marketplace';
  if (vis('docs-view')) return 'docs';
  if (vis('account-settings-view')) return 'none';
  if (vis('create-portfolio-view')) return 'hub';
  if (vis('dashboard-main')) return 'tracker';
  const sv = sessionStorage.getItem('ui_view');
  return sv === 'analytics' ? 'analytics' : sv === 'marketplace' ? 'marketplace' : sv === 'docs' ? 'docs' : sv === 'account' ? 'none' : sv === 'portfolios' ? 'hub' : 'tracker';
}
function updatePsToggleBtn(mode) {
  const explicit = (mode === 'hub' || mode === 'tracker' || mode === 'analytics' || mode === 'marketplace' || mode === 'docs' || mode === 'none');
  const m = explicit ? mode : detectActiveTopView();
  const h = document.getElementById('nav-hub-tab'), t = document.getElementById('nav-trk-tab'), anT = document.getElementById('nav-an-tab'), mk = document.getElementById('nav-mkt-tab'), dc = document.getElementById('nav-doc-tab');
  if (h) h.classList.toggle('active', m === 'hub');
  if (t) t.classList.toggle('active', m === 'tracker');
  if (anT) anT.classList.toggle('active', m === 'analytics');
  if (mk) mk.classList.toggle('active', m === 'marketplace');
  if (dc) dc.classList.toggle('active', m === 'docs');
}
function toggleNewPfDrawer(forceOpen) {
  const dr = document.getElementById('cp-new-drawer');
  if (!dr) return;
  const open = typeof forceOpen === 'boolean' ? forceOpen : (dr.style.display === 'none');
  dr.style.display = open ? 'block' : 'none';
}
function configureHubMode() {
  if (!isDemoUser() && (!Array.isArray(window.userPortfolios) || !window.userPortfolios.length) && typeof syncPortfolios === 'function') { syncPortfolios(false); }
  const demo = isDemoUser(), demoName = localStorage.getItem('demo_portfolio_name');
  const hasExisting = demo ? Boolean(demoName) : window.userPortfolios.length > 0;
  const hSel = document.getElementById('cp-portfolio-select');
  if (hSel && demo) hSel.innerHTML = '<option value="demo">' + escH(demoName || 'Demo Portfolio') + '</option><option value="__new__">+ Add new portfolio...</option>';
  document.getElementById('existing-portfolios-top').style.display = 'block';
  const dpBtn = document.getElementById('del-pf-btn'); if (dpBtn) dpBtn.style.display = demo ? 'none' : 'inline-block';
  const demoBtn = document.getElementById('hub-demo-btn'); if (demoBtn) demoBtn.style.display = demo ? 'inline-block' : 'none';
  const togBtn = document.getElementById('hub-toggle-new-btn');
  if (togBtn) { togBtn.style.display = demo ? 'none' : 'inline-block'; togBtn.textContent = '+ New (' + window.userPortfolios.length + '/3)'; }
  toggleNewPfDrawer(false);
  const bt = document.getElementById('hub-csv-btn');
  if (bt) { bt.disabled = demo; bt.style.opacity = demo ? '0.5' : '1'; bt.title = demo ? 'Available for Registered Users' : ''; }
  updatePsToggleBtn('hub');
}

async function openAnalyticsSection() {
  resetAllTopViews();
  sessionStorage.setItem('ui_view', 'analytics');
  updatePsToggleBtn('analytics');
  const pb = document.getElementById('portfolio-bar'); if (pb) pb.style.display = '';
  const av = document.getElementById('analytics-view'); if (av) av.style.display = 'block';
  const ab = document.getElementById('an-body'); if (ab) ab.style.display = 'grid';
  trackPageView('Analytics');
  await load();
  loadEquityCurve(true);
}
function bindTruncTip(rootEl) {
  if (!rootEl) return;
  let tipEl = document.getElementById('corr-name-tip');
  if (!tipEl) {
    tipEl = document.createElement('div');
    tipEl.id = 'corr-name-tip';
    document.body.appendChild(tipEl);
  }
  const hideTip = () => {
    clearTimeout(window._corrTipTimer);
    if (tipEl) tipEl.style.display = 'none';
  };
  if (!window._corrTipDocBound) {
    window._corrTipDocBound = true;
    document.addEventListener('click', hideTip);
    window.addEventListener('scroll', hideTip, true);
  }
  const isTruncated = el => {
    if (!el) return false;
    if (el.scrollWidth > el.clientWidth + 1 || el.scrollWidth > el.offsetWidth + 1) return true;
    const cs = window.getComputedStyle(el);
    const pad = (parseFloat(cs.paddingLeft) || 0) + (parseFloat(cs.paddingRight) || 0);
    const avail = el.clientWidth - pad;
    if (avail <= 0) return false;
    const probe = document.createElement('span');
    probe.style.cssText = 'position:fixed;visibility:hidden;white-space:nowrap;font:' + cs.font;
    probe.textContent = (el.textContent || '').trim();
    document.body.appendChild(probe);
    const w = probe.getBoundingClientRect().width;
    probe.remove();
    return w > avail + 1;
  };
  const showTip = (el, ev, autoHideMs) => {
    if (!isTruncated(el)) { hideTip(); return; }
    const fn = el.getAttribute('data-full-name');
    if (!fn) return;
    clearTimeout(window._corrTipTimer);
    tipEl.textContent = fn;
    tipEl.style.display = 'block';
    const r = el.getBoundingClientRect();
    const cx = ev?.touches?.[0]?.clientX ?? ev?.clientX;
    const x = cx ? Math.min(window.innerWidth - 270, Math.max(8, cx - 20)) : Math.min(window.innerWidth - 270, Math.max(8, r.left));
    const y = Math.max(8, r.top - tipEl.offsetHeight - 8);
    tipEl.style.left = x + 'px';
    tipEl.style.top = y + 'px';
    if (autoHideMs > 0) {
      window._corrTipTimer = setTimeout(hideTip, autoHideMs);
    }
  };
  rootEl.querySelectorAll('[data-full-name]').forEach(el => {
    el.addEventListener('mouseenter', ev => showTip(el, ev, 0));
    el.addEventListener('mousemove', ev => { if (tipEl.style.display === 'block') showTip(el, ev, 0); });
    el.addEventListener('mouseleave', hideTip);
    el.addEventListener('touchstart', ev => { ev.stopPropagation(); showTip(el, ev, 1800); }, { passive: true });
    el.addEventListener('click', ev => { ev.stopPropagation(); showTip(el, ev, 1800); });
  });
}
window.proIntelScope = window.proIntelScope || 'all';
window.setProIntelScope = function(sc) {
  window.proIntelScope = sc === 'single' ? 'single' : 'all';
  const card = document.getElementById('an-pro-risk-card');
  const baseSel = document.getElementById('base-ccy');
  const anCode = getGlobalDisplayCcy();
  if (card) renderProPortfolioIntelCard(card, anCode, true);
};
async function renderProPortfolioIntelCard(cardEl, anCode, force) {
  if (!cardEl || !isProEnabled()) return;
  if (!force && cardEl.classList.contains('an-card-folded') && cardEl.children.length > 0) return;
  const sc = window.proIntelScope || 'all';
  const pid = window.activePortfolioId != null ? Number(window.activePortfolioId) : '';
  const cKey = sc + '|' + pid + '|' + anCode;
  window._proIntelCache = window._proIntelCache || {};
  let d = window._proIntelCache[cKey]?.data;
  if (!d || force || (Date.now() - window._proIntelCache[cKey].ts) > 120000) {
    if (!d) {
      cardEl.innerHTML = '<div style="display:flex;justify-content:space-between;align-items:center;gap:0.5rem;width:100%"><div style="display:flex;align-items:center;gap:0.5rem;flex:1 1 auto;min-width:0"><span style="font-size:var(--fs-base);font-weight:700;color:#cbd5e1">Portfolio-Wide Risk &amp; Forward Intelligence</span><span class="pill cnt" style="margin:0;font-weight:800">PRO</span><span style="font-size:0.75rem;opacity:0.72">Loading...</span></div></div>';
      if (typeof applyAnalyticsFoldStates === 'function') applyAnalyticsFoldStates();
    }
    try {
      const r = await fetch('/portfolio/api/pro/portfolio-intel?scope=' + encodeURIComponent(sc) + '&portfolio_id=' + encodeURIComponent(pid) + '&base=' + encodeURIComponent(anCode));
      if (r.ok) {
        d = await r.json();
        window._proIntelCache[cKey] = { ts: Date.now(), data: d };
      }
    } catch (_) {}
  }
  if (!d) return;
  const scoreCls = d.stress_score >= 75 ? 'neg' : 'pos';
  const upHtml = d.analyst_upside_pct != null
    ? '<span class="' + (d.analyst_upside_pct >= 0 ? 'pos' : 'neg') + '">' + (d.analyst_upside_pct >= 0 ? '+' : '') + Number(d.analyst_upside_pct).toFixed(1) + '%</span> (' + Number(d.analyst_covered_pct).toFixed(0) + '% cov.)'
    : '<span style="opacity:0.75">N/A (No Equity Coverage)</span>';
  const catSub = Array.isArray(d.upcoming_catalysts) && d.upcoming_catalysts.length
    ? d.upcoming_catalysts.slice(0, 3).map(escH).join(' · ')
    : 'No upcoming earnings dates found';
  const earnMap = {};
  if (Array.isArray(d.upcoming_catalysts)) {
    d.upcoming_catalysts.forEach(c => {
      const pts = String(c).split(' in ');
      if (pts.length === 2) earnMap[pts[0].trim().toUpperCase()] = 'Earnings in ' + pts[1].trim();
    });
  }
  const tgtPills = Array.isArray(d.analyst_targets) && d.analyst_targets.length
    ? '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(210px,1fr));gap:0.5rem;margin-top:0.65rem">' + d.analyst_targets.map(t => {
        const upCls = t.upside_pct >= 0 ? 'pos' : 'neg';
        const upSign = t.upside_pct >= 0 ? '+' : '';
        const recTxt = String(t.recommendation || 'BUY').toUpperCase();
        const earnTxt = earnMap[String(t.symbol || '').toUpperCase()] || '';
        return '<div style="display:flex;flex-direction:column;gap:0.2rem;padding:0.48rem 0.72rem;border-radius:0.5rem;border:1px solid rgba(148,163,184,0.28);background:rgba(148,163,184,0.08)">' +
          '<div style="display:flex;justify-content:space-between;align-items:center;gap:0.35rem">' +
            '<strong style="font-size:0.84rem">' + escH(t.symbol) + '</strong>' +
            '<span class="pill live" style="margin:0;font-size:0.6rem;padding:0.08rem 0.36rem;font-weight:800">' + escH(recTxt) + '</span>' +
          '</div>' +
          '<div style="font-size:0.78rem;font-weight:700">Price ' + Number(t.current_price || 0).toFixed(2) + ' → ' + Number(t.target_mean || 0).toFixed(2) + ' (<span class="' + upCls + '">' + upSign + Number(t.upside_pct || 0).toFixed(1) + '%</span>)</div>' +
          '<div style="display:flex;justify-content:space-between;align-items:center;font-size:0.7rem;opacity:0.78">' +
            '<span>Weight ' + Number(t.weight_pct || 0).toFixed(1) + '%</span>' +
            (earnTxt ? '<span>' + escH(earnTxt) + '</span>' : '') +
          '</div>' +
        '</div>';
      }).join('') + '</div>'
    : '';
  const kpiBoxStyle = 'display:flex;flex-direction:column;align-items:flex-start;justify-content:center;gap:0.35rem;padding:0.62rem 0.85rem;border-radius:0.55rem;border:1px solid rgba(148,163,184,0.22);background:rgba(148,163,184,0.06)';
  cardEl.innerHTML =
    '<div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:0.5rem;margin-bottom:0.75rem">' +
      '<div style="display:flex;align-items:center;gap:0.5rem;flex-wrap:wrap">' +
        '<span style="font-size:var(--fs-base);font-weight:700;color:#cbd5e1">Portfolio-Wide Risk &amp; Forward Intelligence</span>' +
        '<span class="pill cnt" style="margin:0 0.35rem 0 0;font-weight:800">PRO</span>' +
        '<span style="font-size:0.74rem!important;font-weight:400!important;color:#94a3b8!important">' + d.portfolio_count + ' portfolio(s) · ' + d.position_count + ' open positions · ' + fmtCcy(fmt(d.total_market_value), d.currency) + '</span>' +
      '</div>' +
      '<div class="pos-tabs" style="margin:0">' +
        '<button type="button" class="pos-tab ' + (sc === 'all' ? 'active' : '') + '" onclick="setProIntelScope(\'all\')">All Portfolios Combined</button>' +
        '<button type="button" class="pos-tab ' + (sc === 'single' ? 'active' : '') + '" onclick="setProIntelScope(\'single\')">Active Portfolio Only</button>' +
      '</div>' +
    '</div>' +
    '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(235px,1fr));gap:0.85rem">' +
      '<div style="' + kpiBoxStyle + '">' +
        '<small style="font-size:0.76rem;opacity:0.8">90D Composite Stress Score</small>' +
        '<strong style="font-size:1.08rem"><span class="' + scoreCls + '">' + d.stress_score + ' / 100</span> · ' + escH(d.stress_label) + '</strong>' +
        '<span style="font-size:0.74rem;opacity:0.78">Beta ' + Number(d.portfolio_beta || 0).toFixed(2) + 'x · 90D Vol ' + Number(d.ann_volatility_pct || 0).toFixed(1) + '%</span>' +
      '</div>' +
      '<div style="' + kpiBoxStyle + '">' +
        '<small style="font-size:0.76rem;opacity:0.8">1-Day 95% Value-at-Risk</small>' +
        '<strong style="font-size:1.08rem"><span class="neg">-' + fmtCcy(fmt(d.daily_var_95), d.currency) + '</span> (' + Number(d.daily_var_pct).toFixed(2) + '%)</strong>' +
        '<span style="font-size:0.74rem;opacity:0.78">10D VaR: -' + fmtCcy(fmt(d.ten_day_var_95 || 0), d.currency) + ' · -10% Crash: -' + fmtCcy(fmt(d.market_shock_10_pct || 0), d.currency) + '</span>' +
      '</div>' +
      '<div style="' + kpiBoxStyle + '">' +
        '<small style="font-size:0.76rem;opacity:0.8">Wall St. 12M Target Upside</small>' +
        '<strong style="font-size:1.08rem">' + upHtml + '</strong>' +
        '<span style="font-size:0.74rem;opacity:0.78">12M Est.: <span class="' + ((d.analyst_projected_gain || 0) >= 0 ? 'pos' : 'neg') + '">' + ((d.analyst_projected_gain || 0) >= 0 ? '+' : '') + fmtCcy(fmt(d.analyst_projected_gain || 0), d.currency) + '</span> · ' + Number(d.analyst_rated_count || 0) + ' stock(s) rated</span>' +
      '</div>' +
      '<div style="' + kpiBoxStyle + '">' +
        '<small style="font-size:0.76rem;opacity:0.8">Unprotected (No Stop-Loss)</small>' +
        '<strong style="font-size:1.08rem">' + fmtCcy(fmt(d.unprotected_value), d.currency) + ' (' + Number(d.unprotected_pct).toFixed(0) + '%)</strong>' +
        '<span style="font-size:0.74rem;opacity:0.78">' + Number(d.unprotected_count || 0) + ' of ' + Number(d.position_count || 0) + ' open positions without SL</span>' +
      '</div>' +
    '</div>' +
    '<div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:0.4rem;margin-top:0.75rem;font-size:0.8rem;opacity:0.88">' +
      '<span><strong>Next Quarter (90D) Earnings Exposure:</strong> ' + fmtCcy(fmt(d.catalyst_exposed_value), d.currency) + ' (' + Number(d.catalyst_exposed_pct).toFixed(0) + '%) · ' + catSub + '</span>' +
    '</div>' +
    tgtPills;
  if (typeof applyAnalyticsFoldStates === 'function') applyAnalyticsFoldStates();
}

window.renderAdminUserPlansFiltered = function() {
  const body = document.getElementById('admin-pro-users-list');
  if (!body) return;
  const q = (document.getElementById('admin-pro-user-search')?.value || '').trim().toLowerCase();
  const all = window._adminProUsersCache || [];
  const filtered = q
    ? all.filter(u => String(u.email || '').toLowerCase().includes(q) || String(u.name || '').toLowerCase().includes(q) || String(u.id) === q)
    : all;
  if (!filtered.length) {
    body.innerHTML = '<div style="font-size:0.78rem;opacity:0.75;padding:0.35rem 0">No matching users found.</div>';
    return;
  }
  body.innerHTML = filtered.map(u => {
    const isPro = u.plan_tier === 'pro';
    return '<div style="display:flex;justify-content:space-between;align-items:center;gap:0.6rem;padding:0.48rem 0.65rem;border-radius:7px;border:1px solid rgba(148,163,184,0.22);margin-bottom:0.4rem">' +
      '<div style="min-width:0"><strong style="font-size:0.84rem;display:block;overflow:hidden;text-overflow:ellipsis">' + escH(u.email) + '</strong><span style="font-size:0.72rem;opacity:0.75">ID #' + u.id + (u.name ? ' · ' + escH(u.name) : '') + ' · ' + escH(u.provider) + '</span></div>' +
      (Number(u.id) === 1 ? '<span style="padding:0.28rem 0.65rem;border-radius:999px;font-size:0.74rem;font-weight:700;background:rgba(16,185,129,0.14);color:#10b981;border:1px solid rgba(16,185,129,0.35);white-space:nowrap">Root Owner · PRO</span>' : '<button type="button" class="acct-btn-sec" onclick="toggleUserProPlan(' + u.id + ', \'' + (isPro ? 'free' : 'pro') + '\')" style="width:auto;padding:0.32rem 0.72rem;font-size:0.76rem;font-weight:700">' + (isPro ? 'PRO Active (Revoke)' : 'Activate PRO') + '</button>') +
    '</div>';
  }).join('');
};
function ensureAdminProUsersCard() {
  const view = document.getElementById('account-settings-view');
  if (!view || !isOwnerUser()) return null;
  let card = document.getElementById('admin-pro-users-card');
  if (!card) {
    card = document.createElement('div');
    card.id = 'admin-pro-users-card';
    card.className = 'acct-card';
    card.style.marginTop = '1rem';
    card.innerHTML = '<h3 style="margin:0 0 0.35rem;font-size:0.98rem">Admin · Pro Subscription Activation</h3><p style="font-size:0.78rem;opacity:0.78;margin:0 0 0.55rem">Activate or revoke Pro Portfolio Intelligence access for registered users.</p><input type="search" id="admin-pro-user-search" placeholder="Search users by email, name, or ID..." oninput="renderAdminUserPlansFiltered()" style="margin-bottom:0.6rem;padding:0.45rem 0.65rem;font-size:0.82rem"><div id="admin-pro-users-list" style="font-size:0.8rem;opacity:0.75;max-height:280px;overflow-y:auto">Loading users...</div>';
    const grid = view.querySelector('.desk-main') || view.querySelector('.acct-grid') || view;
    grid.appendChild(card);
  }
  card.dataset.allowed = '1';
  return card;
}
async function loadAdminUserPlans() {}

window.proDivFilter = window.proDivFilter || 'all';
window.setProDivFilter = function(f) {
  window.proDivFilter = f === 'holding' ? 'holding' : 'all';
  const c = document.getElementById('an-pro-div-card');
  if (c) renderProDivergenceCard(c, false);
};
window.triggerDivergenceAlertSetup = function(sym, px) {
  const s = String(sym || '').toUpperCase();
  const at = /^[A-Z]{6}(=X)?$/.test(s) ? 'Forex' : (s.endsWith('-USD') ? 'Crypto' : ((s === 'GSPC' || s === 'NDX') ? 'Index' : 'Stock'));
  const bg = document.getElementById('alert-modal-bg');
  if (bg && typeof applyAlertCtxPrice === 'function') {
    applyAlertCtxPrice(s, at, Number(px) || 0);
    bg.style.display = 'flex';
  }
};
async function renderProDivergenceCard(cardEl, force) {
  if (!document.getElementById('an-div-style')) {
    const st = document.createElement('style');
    st.id = 'an-div-style';
    st.textContent =
      '#an-pro-risk-card,#an-pro-div-card,#an-global-sentiment,#an-body > .an-box{padding:0.95rem 1.15rem!important;overflow:visible!important}' +
      '#an-pro-risk-card .an-kpis{display:grid!important;grid-template-columns:repeat(4,minmax(0,1fr))!important;gap:0.85rem!important;margin-top:0.25rem!important}' +
      '#an-pro-risk-card .an-kpi{display:flex!important;flex-direction:column!important;align-items:flex-start!important;justify-content:center!important;gap:0.35rem!important;padding:1rem 1.15rem!important;min-height:92px!important;border-radius:0.65rem!important}' +
      '#an-pro-risk-card .an-kpi small{font-size:0.75rem!important;opacity:0.82!important}' +
      '#an-pro-risk-card .an-kpi strong{font-size:1.08rem!important;line-height:1.25!important}' +
      '.an-pro-targets{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:0.7rem;margin-top:0.8rem}' +
      '.an-pro-tgt-chip{display:flex;align-items:center;justify-content:space-between;gap:0.5rem;padding:0.72rem 1rem;border-radius:0.6rem;border:1px solid rgba(148,163,184,0.3);background:rgba(148,163,184,0.09);font-size:0.88rem;min-height:44px}' +
      '.an-div-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(345px,1fr));gap:0.75rem}' +
      '.an-div-card{display:flex;flex-direction:column;gap:0.46rem;padding:0.9rem 1.05rem;border-radius:0.65rem;background:#131c2e;border:1px solid #1e293b;min-width:0}' +
      'html.light-theme .an-div-card{background:#f8fafc;border-color:#cbd5e1;color:#0f172a}' +
      '.an-div-top{display:flex;justify-content:space-between;align-items:center;gap:0.55rem;min-width:0}' +
      '.an-div-name{font-size:0.94rem;font-weight:800;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}' +
      '.an-div-badges{display:flex;align-items:center;flex-wrap:nowrap;gap:0.4rem;min-width:0;overflow:hidden}' +
      '.an-div-badges .pill{font-size:0.62rem!important;padding:0.12rem 0.42rem!important;flex-shrink:0}' +
      '.an-div-meta{font-size:0.69rem;font-weight:700;opacity:0.82;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' +
      '.an-div-sides{display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:0.3rem 0.7rem;font-size:0.78rem}' +
      '.an-div-rat{font-size:0.75rem;opacity:0.84;line-height:1.4}' +
      '.an-fold-hdr{display:flex!important;justify-content:space-between!important;align-items:center!important;gap:0.65rem!important;width:100%!important;min-height:36px}' +
      '.an-fold-hdr > span:first-child,.an-fold-hdr > strong:first-child{flex:1 1 auto!important;min-width:0!important;white-space:normal!important;line-height:1.25!important}' +
      '#analytics-view .an-fold-btn{background:rgba(148,163,184,0.14)!important;border:1px solid rgba(148,163,184,0.45)!important;color:inherit!important;border-radius:8px!important;padding:0.42rem 0.95rem!important;font-size:0.82rem!important;font-weight:700!important;cursor:pointer!important;white-space:nowrap!important;flex:0 0 auto!important;min-height:34px!important;margin-left:auto!important}' +
      '.an-card-folded > *:not(.an-fold-hdr){display:none!important}' +
      '.an-card-folded .pos-tabs,.an-card-folded .an-fold-hdr > div:not(:first-child){display:none!important}' +
      '@media(max-width:1024px){.an-sent-grid{grid-template-columns:repeat(3,minmax(0,1fr))!important;gap:0.6rem!important}.an-div-grid{grid-template-columns:1fr!important;gap:0.65rem}#an-pro-risk-card .an-kpis{grid-template-columns:repeat(2,minmax(0,1fr))!important}}' +
      '@media(max-width:640px){.an-sent-grid{grid-template-columns:1fr!important;gap:0.55rem!important}.an-sent-tile{min-height:auto!important;padding:0.75rem 0.85rem!important}.an-div-grid{grid-template-columns:1fr!important;gap:0.55rem}.an-div-card{padding:0.72rem 0.8rem}.an-div-name{font-size:0.88rem}.an-div-badges{flex-wrap:wrap}.an-div-sides{flex-direction:column;align-items:flex-start;gap:0.22rem}#an-pro-risk-card .an-kpis{grid-template-columns:1fr!important}.an-pro-targets{grid-template-columns:1fr!important}#analytics-view .pos-tabs{display:flex;flex-wrap:wrap;gap:0.3rem;width:auto}#analytics-view .pos-tab,#analytics-view button,.an-fold-btn{border-radius:8px!important}#analytics-view .pos-tab{flex:0 0 auto;text-align:center;font-size:0.72rem!important;padding:0.3rem 0.58rem!important}#analytics-view .an-fold-btn{padding:0.36rem 0.78rem!important;font-size:0.78rem!important}}';
    document.head.appendChild(st);
  }
  if (!cardEl || !isProEnabled()) return;
  if (!force && cardEl.classList.contains('an-card-folded') && cardEl.children.length > 0) return;
  const filt = window.proDivFilter || 'all';
  let list = window._proDivCache?.data;
  if (!list || force || (Date.now() - window._proDivCache.ts) > 180000) {
    if (!list) {
      cardEl.innerHTML = '<div style="display:flex;justify-content:space-between;align-items:center;gap:0.5rem;width:100%"><div style="display:flex;align-items:center;gap:0.5rem;flex:1 1 auto;min-width:0"><span style="font-size:var(--fs-base);font-weight:700;color:#cbd5e1">Smart-Money vs. Retail Divergence Alerts</span><span class="pill cnt" style="margin:0;font-weight:800">PRO</span><span style="font-size:0.75rem;opacity:0.72">Loading...</span></div></div>';
      if (typeof applyAnalyticsFoldStates === 'function') applyAnalyticsFoldStates();
    }
    try {
      const r = await fetch('/portfolio/api/pro/divergence-alerts');
      if (r.ok) {
        list = await r.json();
        window._proDivCache = { ts: Date.now(), data: list };
      }
    } catch (_) {}
  }
  if (!Array.isArray(list)) return;
  const shown = filt === 'holding' ? list.filter(x => x.scope === 'holding') : list;
  const rowsHtml = shown.length ? shown.map(item => {
    const isBull = !String(item.signal || '').includes('BEARISH');
    const sigCls = isBull ? 'pos' : 'neg';
    const badgeCls = isBull ? 'live' : 'cnt';
    const alertBtn = item.live_price != null
      ? '<button type="button" class="acct-btn-sec" onclick="triggerDivergenceAlertSetup(\'' + escH(item.symbol) + '\',' + Number(item.live_price) + ')" style="width:auto;padding:0.26rem 0.62rem;font-size:0.74rem;font-weight:700;white-space:nowrap">+ Set Alert</button>'
      : '';
    return '<div class="an-div-card">' +
      '<div class="an-div-top">' +
        '<span class="an-div-name">' + escH(item.label) + '</span>' +
        alertBtn +
      '</div>' +
      '<div class="an-div-badges">' +
        '<span class="pill ' + badgeCls + '" style="margin:0;font-weight:800;white-space:nowrap">' + escH(item.signal) + '</span>' +
        '<span class="an-div-meta">' + escH(item.strength) + ' · Spread ' + item.spread_pts + ' pts</span>' +
      '</div>' +
      '<div class="an-div-sides">' +
        '<span><strong>Smart Money:</strong> <span class="' + sigCls + '" style="font-weight:700">' + escH(item.smart_money_side) + '</span></span>' +
        '<span><strong>Retail / Tech:</strong> <span style="font-weight:600">' + escH(item.retail_side) + '</span></span>' +
      '</div>' +
      '<div class="an-div-rat">' + escH(item.rationale) + '</div>' +
    '</div>';
  }).join('') : '<div class="an-kpi" style="font-size:0.8rem;opacity:0.78">No active smart-money vs. retail divergences in this filter right now.</div>';

  cardEl.innerHTML =
    '<div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:0.5rem;margin-bottom:0.65rem">' +
      '<div style="display:flex;align-items:center;gap:0.5rem;flex-wrap:wrap">' +
        '<span style="font-size:var(--fs-base);font-weight:700;color:#cbd5e1">Smart-Money vs. Retail Divergence Alerts</span>' +
        '<span class="pill cnt" style="margin:0 0.35rem 0 0;font-weight:800">PRO</span>' +
        '<span style="font-size:0.74rem!important;font-weight:400!important;color:#94a3b8!important">' + shown.length + ' active signal(s) · CFTC COT &amp; Wall St. vs. Retail Mood</span>' +
      '</div>' +
      '<div class="pos-tabs" style="margin:0">' +
        '<button type="button" class="pos-tab ' + (filt === 'all' ? 'active' : '') + '" onclick="setProDivFilter(\'all\')">All Signals (' + list.length + ')</button>' +
        '<button type="button" class="pos-tab ' + (filt === 'holding' ? 'active' : '') + '" onclick="setProDivFilter(\'holding\')">My Holdings Only</button>' +
      '</div>' +
    '</div>' +
    '<div class="an-div-grid">' + rowsHtml + '</div>';
  if (typeof applyAnalyticsFoldStates === 'function') applyAnalyticsFoldStates();
}

window._anSessionFold = window._anSessionFold || {};
window.toggleAnalyticsCardFold = function(cardId, btn) {
  const card = document.getElementById(cardId);
  if (!card) return;
  const folded = !card.classList.contains('an-card-folded');
  window._anSessionFold[cardId] = folded;
  card.classList.toggle('an-card-folded', folded);
  if (btn) btn.textContent = folded ? '▸ Show' : '▾ Hide';
  const hdr = card.querySelector('.an-fold-hdr');

  if (hdr) { hdr.style.marginBottom = folded ? '0' : '0.75rem'; Array.from(hdr.children).forEach((ch, ci) => {
    if (ci === 0 || ch === btn) return;
    if (folded) {
      if (ch.style.display && ch.style.display !== 'none') ch.dataset.origDisp = ch.style.display;
      ch.style.display = 'none';
    } else {
      ch.style.display = ch.dataset.origDisp || '';
    }
  }); }
};
window.applyAnalyticsFoldStates = function() {
  if (!document.getElementById('an-fold-core-style')) {
    const st = document.createElement('style');
    st.id = 'an-fold-core-style';
    st.textContent = '.an-card-folded > *:not(.an-fold-hdr){display:none!important}';
    document.head.appendChild(st);
  }
  try { localStorage.removeItem('an_folded_cards'); } catch (_) {}
  const staticIds = ['an-box-alloc', 'an-box-perf', 'an-box-contrib', 'an-box-corr', 'an-box-equity'];
  let sIdx = 0;
  document.querySelectorAll('#an-body > .an-box').forEach(box => {
    if (!box.id && !box.classList.contains('pro-only')) {
      box.id = staticIds[sIdx] || ('an-box-extra-' + sIdx);
      sIdx += 1;
    }
  });
  const cards = Array.from(document.querySelectorAll('#an-body > .an-box, #an-global-sentiment'));
  cards.forEach((c, domIdx) => {
    if (!c.id) c.id = 'an-sec-card-' + domIdx;
    c.style.overflow = 'visible';
    let firstEl = c.firstElementChild;
    if (firstEl && firstEl.tagName === 'SPAN') {
      const wrap = document.createElement('div');
      wrap.style.cssText = 'display:flex;justify-content:space-between;align-items:center;gap:0.65rem;width:100%;min-height:36px;margin-bottom:0.45rem';
      c.insertBefore(wrap, firstEl);
      wrap.appendChild(firstEl);
      firstEl = wrap;
    }
    const hdr = c.querySelector('.an-sent-hdr, .an-head') || firstEl;
    const defaultFolded = domIdx >= 4;
    const folded = Object.prototype.hasOwnProperty.call(window._anSessionFold, c.id)
      ? Boolean(window._anSessionFold[c.id])
      : defaultFolded;
    if (hdr) {
      hdr.classList.add('an-fold-hdr');
      hdr.style.cssText = 'display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:0.5rem 0.75rem;width:100%;min-height:36px;margin-bottom:' + (folded ? '0' : '0.75rem');
      const titleEl = hdr.firstElementChild;
      if (titleEl) titleEl.style.cssText += ';flex:1 1 auto;min-width:0;white-space:normal;overflow:visible;text-overflow:clip';
      let b = hdr.querySelector('.an-fold-btn');
      if (!b) {
        b = document.createElement('button');
        b.type = 'button';
        b.className = 'an-fold-btn';
        b.onclick = e => { e.stopPropagation(); toggleAnalyticsCardFold(c.id, b); };
        hdr.appendChild(b);
      }
      b.style.cssText = 'width:auto!important;background:rgba(148,163,184,0.16);border:1px solid rgba(148,163,184,0.48);color:inherit;border-radius:8px;padding:0.42rem 0.95rem;font-size:0.84rem;font-weight:700;cursor:pointer;white-space:nowrap;flex:0 0 auto;min-height:34px;margin-left:auto';
      b.textContent = folded ? '▸ Show' : '▾ Hide';
      Array.from(hdr.children).forEach((ch, ci) => {
        if (ci === 0 || ch === b) return;
        if (folded) {
          if (ch.style.display && ch.style.display !== 'none') ch.dataset.origDisp = ch.style.display;
          ch.style.display = 'none';
        } else {
          ch.style.display = ch.dataset.origDisp || '';
        }
      });
    }

    c.classList.toggle('an-card-folded', folded);
  });
};
function renderPnlContribution(holdings) {
  const box = document.getElementById('an-contrib-bars');
  if (!box) return;
  if (!document.getElementById('an-contrib-style')) {
    const st = document.createElement('style');
    st.id = 'an-contrib-style';
    st.textContent =
      '.an-contrib-row{display:grid;grid-template-columns:minmax(125px,155px) 1fr 105px;align-items:center;gap:0.6rem;font-size:0.8rem;font-variant-numeric:tabular-nums}' +
      '.an-contrib-lbl{font-weight:700;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;cursor:pointer;display:block}' +
      '@media(max-width:900px){.an-contrib-row{grid-template-columns:minmax(95px,118px) 1fr 88px;gap:0.45rem;font-size:0.75rem}}' +
      '@media(max-width:600px){.an-contrib-row{grid-template-columns:minmax(78px,92px) 1fr 78px;gap:0.38rem;font-size:0.72rem}}';
    document.head.appendChild(st);
  }
  const anCode = baseSel.value === 'NATIVE' ? (window.activePortfolioCurrency || 'EUR') : baseSel.value;
  const rFx = Number(window.lastEurUsdRate || 1) || 1;
  const toCcy = (h, v) => baseSel.value !== 'NATIVE' ? v : ((h.currency || 'USD') === anCode ? v : (anCode === 'EUR' ? v / rFx : v * rFx));
  const openPos = (holdings || []).filter(h => (h.status || 'OPEN') === 'OPEN' && h.valuation);
  if (!openPos.length) { box.innerHTML = '<div style="font-size:0.82rem;opacity:0.75">Open positions to see per-instrument P&amp;L attribution.</div>'; return; }
  const items = openPos.map(h => {
    const lbl = fmtAnalyticsName(h);
    const fullName = String(h.name || lbl || h.symbol || '').trim();
    return { sym: lbl, fullName, side: h.side || 'LONG', pnl: toCcy(h, Number(h.valuation.unrealized_pnl || 0)) };
  }).sort((a, b) => b.pnl - a.pnl);
  const maxAbs = Math.max(1, ...items.map(x => Math.abs(x.pnl)));
  box.innerHTML = items.map(x => {
    const w = Math.max(3, Math.round((Math.abs(x.pnl) / maxAbs) * 100));
    const pos = x.pnl >= 0;
    return '<div class="an-contrib-row">' +
      '<span class="an-contrib-lbl" data-full-name="' + escH(x.fullName) + '">' + escH(x.sym) + ' <small style="opacity:0.65">' + (x.side === 'SHORT' ? 'S' : 'L') + '</small></span>' +
      '<div style="height:10px;border-radius:999px;background:rgba(148,163,184,0.14);overflow:hidden"><div style="width:' + w + '%;height:100%;background:' + (pos ? '#10b981' : '#ef4444') + ';border-radius:999px"></div></div>' +
      '<strong class="' + (pos ? 'pos' : 'neg') + '" style="text-align:right;white-space:nowrap">' + fmtCcy((pos ? '+' : '-') + fmtPnl(x.pnl), anCode) + '</strong></div>';
  }).join('');
  bindTruncTip(box);
}

function resetAllTopViews() {
  const bg = document.getElementById('boot-view-guard'); if (bg) bg.remove();
  ['dashboard-main', 'analytics-view', 'create-portfolio-view', 'marketplace-view', 'docs-view', 'account-settings-view', 'onboarding-view', 'portfolio-bar'].forEach(id => {
    const el = document.getElementById(id); if (el) el.style.display = 'none';
  });
  ['user-dd', 'notif-dd', 'ml-dd'].forEach(id => { const el = document.getElementById(id); if (el) el.style.display = 'none'; });
}
async function openCreatePortfolioPage(focusNew) {
  resetAllTopViews();
  window._setupPrompted = true;
  const tb = document.getElementById('app-top-bar'); if (tb) tb.style.display = 'flex';
  const ob = document.getElementById('onboarding-view'); if (ob) ob.style.display = 'none';
  sessionStorage.setItem('ui_view', 'portfolios');
  document.getElementById('dashboard-main').style.display = 'none';
  const pb = document.getElementById('portfolio-bar'); if (pb) pb.style.display = 'none';

  const av=document.getElementById('account-settings-view');if(av)av.style.display='none';document.getElementById('create-portfolio-view').style.display = 'block';
  const db = document.getElementById('demo-banner');
  if (db) db.style.display = 'none';
  await load();
  configureHubMode();
  const inp = document.getElementById('cp-name');
  if (inp) {
    inp.value = isDemoUser() ? 'Demo Portfolio' : (window.userPortfolios.length ? '' : 'My Portfolio');
    if (focusNew) {
      const card = document.getElementById('cp-name-wrap') || inp;
      setTimeout(() => {
        card.scrollIntoView({ behavior: 'smooth', block: 'center' });
        if (!inp.disabled) inp.focus();
      }, 60);
    }
  }
}

function setUserMenuLabel(name, email) {
  const dd = document.getElementById('user-dd-email');
  if (!dd) return;
  const st = dd.querySelector('strong'), sp = dd.querySelector('span');
  if (st) st.textContent = (name && name.trim()) ? name.trim() : (email || 'Account');
  if (sp) sp.textContent = (name && name.trim() && email) ? email : '';
}
let acctHasPassword = false;

async function loadAccountBilling() {
  try {
    const res = await fetch('/portfolio/api/account/billing');
    if (!res.ok) return;
    const d = await res.json();
    const tier = String(d.plan_tier || 'free').toLowerCase();
    const labelMap = {
      admin: ['Owner / Admin', 'Complimentary Full Access'],
      pro: ['PRO Plan', 'Active · PRO Tier'],
      demo: ['Demo Sandbox', 'Simulated Account'],
      free: ['Free Plan', 'Standard Account'],
    };
    const [pillTxt, nameTxt] = labelMap[tier] || ['Free Plan', 'Standard Account'];
    const pillEl = document.getElementById('bill-plan-pill');
    const nameEl = document.getElementById('bill-plan-name');
    const emEl = document.getElementById('bill-email');
    const gwEl = document.getElementById('bill-gw-status');
    const updEl = document.getElementById('bill-updated');
    const tb = document.getElementById('bill-hist-body');
    if (pillEl) pillEl.textContent = pillTxt;
    if (nameEl) nameEl.textContent = nameTxt;
    if (emEl) emEl.textContent = d.email || '—';
    if (gwEl) gwEl.textContent = d.stripe_ready ? 'Stripe Connected' : 'Early Access · Managed';
    if (updEl) updEl.textContent = d.updated_at ? String(d.updated_at).slice(0, 16) : 'Account Creation';
    if (tb) {
      const rows = Array.isArray(d.history) ? d.history : [];
      if (!rows.length) {
        tb.innerHTML = '<tr><td colspan="5" class="acct-sub" style="padding:0.65rem 0.5rem">No invoices or plan changes recorded yet (' + escH(pillTxt) + ').</td></tr>';
      } else {
        tb.innerHTML = rows.map(r => {
          const dt = r.created_at ? new Date(Number(r.created_at) * 1000).toLocaleDateString() : '—';
          return '<tr style="border-bottom:1px solid rgba(148,163,184,0.14)">'
            + '<td style="padding:0.45rem 0.5rem">' + escH(dt) + '</td>'
            + '<td style="padding:0.45rem 0.5rem">' + escH(r.event_type || 'Plan Update') + '</td>'
            + '<td style="padding:0.45rem 0.5rem;font-weight:700">' + escH(String(r.plan_tier || '').toUpperCase()) + '</td>'
            + '<td style="padding:0.45rem 0.5rem">' + escH(r.amount || '$0.00') + '</td>'
            + '<td style="padding:0.45rem 0.5rem;color:#10b981;font-weight:700">' + escH(r.status || 'Active') + '</td>'
            + '</tr>';
        }).join('');
      }
    }
  } catch (_) {}
}

function setAccountTab(tab, btn) {
  try { sessionStorage.setItem('acct_tab', tab || 'general'); } catch (_) {}
  trackPageView('Settings · ' + (tab || 'general'));
  if (tab === 'admin') { loadAdminTelemetry(); if (isOwnerUser()) { ensureAdminProUsersCard(); if (typeof loadAdminUserPlans === 'function') loadAdminUserPlans(); } }
  document.querySelectorAll('#acct-subnav .desk-nav-item').forEach(b => b.classList.toggle('active', b === btn || b.getAttribute('data-acct-tab') === tab));
  const prof = document.getElementById('acct-grid-top')?.children[0];
  const pref = document.getElementById('acct-pref-card');
  const bot = document.getElementById('acct-grid-bottom');
  const sw = document.getElementById('acct-stopout-wrap');
  const lSlot = document.getElementById('acct-ledger-stopout-slot');
  if (sw && lSlot && sw.parentElement !== lSlot) lSlot.appendChild(sw);
  if (prof) prof.style.display = tab === 'general' ? '' : 'none';
  if (bot) bot.style.display = tab === 'general' ? '' : 'none';
  if (pref) pref.style.display = tab === 'trading' ? '' : 'none';
  const bill = document.getElementById('acct-billing-card');
  if (bill) bill.style.display = tab === 'billing' ? '' : 'none';
  const ledg = document.getElementById('acct-ledger-card');
  if (ledg) ledg.style.display = tab === 'ledger' ? '' : 'none';
  if (tab === 'billing' && typeof loadAccountBilling === 'function') loadAccountBilling();
  ['acct-admin-card', 'acct-telemetry-card', 'acct-swap-card', 'acct-owner-card', 'admin-pro-users-card'].forEach(id => {
    const el = document.getElementById(id);
    if (!el) return;
    if (tab === 'admin' && el.dataset.allowed === '1') el.style.display = '';
    else if (tab !== 'admin') { if (el.style.display !== 'none') el.dataset.allowed = '1'; el.style.display = 'none'; }
  });
}
async function openAccountSettingsPage() {
  resetAllTopViews();
  if (typeof updatePsToggleBtn === 'function') updatePsToggleBtn('none');
  const dd = document.getElementById('user-dd'); if (dd) dd.style.display = 'none';
  sessionStorage.setItem('ui_view', 'account');
  document.getElementById('dashboard-main').style.display = 'none';
  document.getElementById('create-portfolio-view').style.display = 'none';
  const pb = document.getElementById('portfolio-bar'); if (pb) pb.style.display = 'none';
  const av = document.getElementById('account-settings-view'); if (av) { av.style.visibility = 'visible'; av.style.display = 'block'; }
  const ccySel = document.getElementById('acct-ccy-sel'), baseSel = document.getElementById('base-ccy');
  if (ccySel && baseSel) ccySel.value = baseSel.value;
  trackPageView('Settings');
  loadAccountSummary();
  if ((sessionStorage.getItem('acct_tab') || 'general') === 'admin') loadAdminTelemetry();
  const isAdm = ['acct-admin-card','acct-swap-card','acct-owner-card'].some(id => { const el = document.getElementById(id); if (el && el.style.display !== 'none') { el.dataset.allowed = '1'; return true; } return false; });
  const admBtn = document.getElementById('acct-tab-admin-btn'); if (admBtn) admBtn.style.display = isAdm ? '' : 'none';
  const bCard = document.getElementById('acct-bsync-card'); if (bCard) bCard.style.display = isDemoUser() ? 'none' : ''; if (!isDemoUser() && typeof loadBrokerConnections === 'function') loadBrokerConnections(); setAccountTab('general');
  if (av) av.style.visibility = 'visible';
}
function closeAccountSettingsPage() {
  sessionStorage.setItem('ui_view', 'dashboard');
  const av = document.getElementById('account-settings-view'); if (av) av.style.display = 'none';
  const pb = document.getElementById('portfolio-bar'); if (pb) pb.style.display = 'none';
  document.getElementById('dashboard-main').style.display = 'block';
}
function trackPageView(pg) {
  if (!window.currentUserObj || isDemoUser()) return;
  if (window._lastTelPg === pg && (Date.now() - (window._lastTelTs || 0)) < 3000) return;
  window._lastTelPg = pg; window._lastTelTs = Date.now();
  let tz = ''; try { tz = Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch (_) {}
  fetch('/portfolio/api/telemetry/page', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ page: pg, tz }) }).catch(() => {});
}
async function loadAdminTelemetry() {
  const card = document.getElementById('acct-telemetry-card'), body = document.getElementById('adm-tel-body');
  if (!card || !body) return;
  body.style.opacity = '0.6';
  const r = await fetch('/portfolio/api/admin/telemetry?t=' + Date.now());
  body.style.opacity = '1';
  if (!r.ok) { card.style.display = 'none'; return; }
  card.dataset.allowed = '1';
  card.style.gridColumn = '1 / -1';
  card.style.display = document.querySelector('#acct-subnav [data-acct-tab="admin"]')?.classList.contains('active') ? 'grid' : 'none';
  const d = await r.json();
  const hrs = Array(24).fill(0);
  (d.by_hour || []).forEach(([h, c]) => { if (h >= 0 && h < 24) hrs[h] = Number(c || 0); });
  const maxH = Math.max(1, ...hrs);
  const bars = hrs.map((c, i) => {
    const pct = Math.max(6, Math.round((c / maxH) * 100));
    return '<div title="' + String(i).padStart(2,'0') + ':00 UTC (' + c + ' events)" style="flex:1;display:flex;flex-direction:column;align-items:center;gap:2px"><div style="width:100%;height:46px;display:flex;align-items:flex-end"><div style="width:100%;height:' + pct + '%;background:' + (c > 0 ? '#10b981' : 'rgba(148,163,184,0.18)') + ';border-radius:2px 2px 0 0"></div></div><span style="font-size:0.62rem;opacity:0.65">' + (i % 4 === 0 ? String(i).padStart(2,'0') : '') + '</span></div>';
  }).join('');
  const chipList = (arr, emptyTxt) => (arr && arr.length) ? arr.map(([k, c]) => '<div class="acct-row-box" style="padding:0.42rem 0.65rem"><span>' + escH(k || 'Unknown') + '</span><strong>' + c + '</strong></div>').join('') : '<div class="acct-sub">' + emptyTxt + '</div>';
  const geoList = (d.by_geo && d.by_geo.length) ? d.by_geo.map(([ct, ci, c]) => '<div class="acct-row-box" style="padding:0.42rem 0.65rem"><span>' + escH(ct + (ci ? (' · ' + ci) : '')) + '</span><strong>' + c + '</strong></div>').join('') : '<div class="acct-sub">No geo events yet</div>';
  body.innerHTML = '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:0.55rem">' +
    '<div class="acct-row-box"><span>Registered Users</span><strong>' + (d.total_users || 0) + '</strong></div>' +
    '<div class="acct-row-box"><span>Logins (24h)</span><strong>' + (d.logins_24h || 0) + '</strong></div>' +
    '<div class="acct-row-box"><span>Page Views (24h)</span><strong>' + (d.views_24h || 0) + '</strong></div></div>' +
    '<div><div class="acct-lbl" style="margin-bottom:0.35rem">Peak Activity by Hour (UTC / EET+2 · Last 30 Days)</div><div style="display:flex;gap:3px;align-items:flex-end;padding:0.45rem;border:1px solid rgba(148,163,184,0.22);border-radius:0.5rem">' + bars + '</div></div>' +
    '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:0.75rem">' +
    '<div><div class="acct-lbl" style="margin-bottom:0.3rem">Visited Sections &amp; Sub-Views (30D)</div><div style="display:flex;flex-direction:column;gap:0.3rem">' + chipList(d.by_page, 'No page views yet') + '</div></div>' +
    '<div><div class="acct-lbl" style="margin-bottom:0.3rem">Logins by Method (30D)</div><div style="display:flex;flex-direction:column;gap:0.3rem">' + chipList(d.by_auth, 'No logins recorded yet') + '</div></div>' +
    '<div><div class="acct-lbl" style="margin-bottom:0.3rem">Countries &amp; Cities (30D)</div><div style="display:flex;flex-direction:column;gap:0.3rem">' + geoList + '</div></div></div>' +
    '<div class="acct-sub" style="font-size:0.72rem;text-align:right">Last refreshed: ' + new Date().toLocaleTimeString() + '</div>';
}

async function loadAccountSummary() {
  const r = await fetch('/portfolio/api/account'); if (!r.ok) return;
  const a = await r.json(); acctHasPassword = !!a.has_password; const isDemo = a.provider === 'demo';
  document.getElementById('acct-avatar').textContent = (a.name || a.email || 'U').trim().charAt(0).toUpperCase();
  document.getElementById('acct-name-lbl').textContent = a.name || a.email || 'User'; document.getElementById('acct-email-lbl').textContent = a.email || ''; setUserMenuLabel(a.name, a.email);
  document.getElementById('acct-created-lbl').textContent = a.created_at ? ('Member since ' + a.created_at.slice(0, 10)) : 'Active account';
  document.getElementById('acct-name-inp').value = a.name || ''; document.getElementById('acct-name-inp').disabled = isDemo;
  const mSel = document.getElementById('acct-margin-sel'); if (mSel) mSel.value = a.margin_type || 'CROSS';
  const dSel = document.getElementById('acct-div-rule-sel'); if (dSel) dSel.value = a.dividend_rule || 'AUTO_CASH';
  const fSel = document.getElementById('acct-fx-fee-sel'); if (fSel) fSel.value = String(a.fx_fee_bps ?? 15);
  const soSel = document.getElementById('acct-stopout-sel'); if (soSel) { soSel.value = (isDemo && window._demoStopoutStrategy) ? window._demoStopoutStrategy : (a.stopout_strategy || 'LARGEST_LOSS'); soSel.disabled = false; }
  document.getElementById('acct-save-name-btn').disabled = isDemo;
  const vb = document.getElementById('acct-verify-box'), vbd = document.getElementById('acct-verify-badge'), vc = document.getElementById('acct-verify-controls');
  if (vb) vb.style.display = a.is_admin ? 'flex' : 'none';
  if (vbd && vc) { const ok = Boolean(a.email_verified || a.provider === 'google' || a.provider === 'apple'); const hasSmtp = Boolean(a.smtp_configured); vbd.textContent = ok ? '✓ Verified' : (hasSmtp ? 'Unverified' : 'Local Mode (SMTP not configured)'); vbd.style.color = ok ? '#10b981' : (hasSmtp ? '#f59e0b' : '#94a3b8'); vc.style.display = (!ok && hasSmtp) ? 'flex' : 'none'; }
  document.getElementById('acct-stat-pf').textContent = String(a.portfolios_count ?? 0);
  document.getElementById('acct-stat-pos').textContent = String(a.holdings_count ?? 0);
  document.getElementById('acct-stat-trd').textContent = String(a.trades_count ?? 0);
  document.getElementById('acct-sess-cnt').textContent = String(a.active_sessions ?? 1);
  document.getElementById('acct-cur-pw-wrap').style.display = (acctHasPassword || isDemo) ? 'block' : 'none';
  const sc = document.getElementById('acct-sec-card'); if (sc) { sc.style.display = 'flex'; sc.style.opacity = isDemo ? '0.55' : '1'; sc.querySelectorAll('input,button').forEach(el => el.disabled = isDemo); }
  const dc = document.getElementById('acct-danger-card'); if (dc) { dc.style.display = 'flex'; dc.style.opacity = isDemo ? '0.55' : '1'; dc.style.maxWidth = 'none'; }
  const db = document.getElementById('acct-del-open-btn'); if (db) db.disabled = isDemo;
  const ci = document.getElementById('acct-csv-imp-btn'); if (ci) ci.disabled = isDemo;
  window.currentUserObj = Object.assign(window.currentUserObj || {}, a);
  if (a && a.provider === 'demo' && typeof setDisplayCcy === 'function') { setDisplayCcy(sessionStorage.getItem('demo_display_ccy') || 'USD'); }
  const oc = document.getElementById('acct-owner-card'); if (oc) { oc.style.display = a.is_root_owner ? 'flex' : 'none'; if (a.is_root_owner) await loadDelegatedAdmins(); }
  if (a.is_root_owner || isOwnerUser()) {
    const admBtn = document.getElementById('acct-tab-admin-btn'); if (admBtn) admBtn.style.display = '';
    const card = typeof ensureAdminProUsersCard === 'function' ? ensureAdminProUsersCard() : null;
    if (card) card.style.display = ((sessionStorage.getItem('acct_tab') || 'general') === 'admin') ? 'block' : 'none';
    if (typeof loadAdminUserPlans === 'function') loadAdminUserPlans();
  }
  if (a.is_admin) {
    const admBtn = document.getElementById('acct-tab-admin-btn'); if (admBtn) admBtn.style.display = '';
    if (!document.getElementById('acct-admin-card') && !sessionStorage.getItem('admin_html_synced')) {
      sessionStorage.setItem('admin_html_synced', '1');
      sessionStorage.setItem('ui_view', 'account');
      sessionStorage.setItem('acct_tab', 'admin');
      window.location.replace(window.location.pathname + '?v=' + Date.now());
      return;
    }
    sessionStorage.removeItem('admin_html_synced');
  }
  const ac = document.getElementById('acct-admin-card'); if (ac) { if (a.is_admin) { ac.dataset.allowed = '1'; await loadAdminApiKeys(); } else { ac.style.display = 'none'; } }
  const tc = document.getElementById('acct-telemetry-card'); if (tc && a.is_admin) tc.dataset.allowed = '1';
  const sc2 = document.getElementById('acct-swap-card'); if (sc2 && a.is_admin) sc2.dataset.allowed = '1';
  const oc2 = document.getElementById('acct-owner-card'); if (oc2 && a.is_root_owner) oc2.dataset.allowed = '1';
  if (document.getElementById('account-settings-view')?.style.display !== 'none') {
    setAccountTab(sessionStorage.getItem('acct_tab') || 'general');
  }
}
async function saveAccountProfile() {
  const msg = document.getElementById('acct-profile-msg'), name = document.getElementById('acct-name-inp').value.trim(), stopout_strategy = (document.getElementById('acct-stopout-sel') || {}).value || 'LARGEST_LOSS';
  const r = await fetch('/portfolio/api/account/profile', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name, stopout_strategy }) });
  if (!r.ok) { msg.style.color = '#f87171'; msg.textContent = await r.text(); return; }
  const u = await r.json(); msg.style.color = '#4ade80'; msg.textContent = (typeof isDemoUser === 'function' && isDemoUser()) ? 'Stop-out liquidation strategy updated.' : 'Profile & trading preferences updated.';
  document.getElementById('acct-name-lbl').textContent = u.name || u.email || 'User'; document.getElementById('acct-avatar').textContent = (u.name || 'U').charAt(0).toUpperCase(); setUserMenuLabel(u.name, u.email);
  const pill = document.getElementById('user-pill'); if (pill) pill.textContent = (u.name || u.email || 'U').charAt(0).toUpperCase();
}
async function changeAccountPassword() {
  const msg = document.getElementById('acct-pw-msg');
  const r = await fetch('/portfolio/api/account/password', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ current_password: acctHasPassword ? document.getElementById('acct-cur-pw').value : null, new_password: document.getElementById('acct-new-pw').value }) });
  if (!r.ok) { msg.style.color = '#f87171'; msg.textContent = await r.text(); return; }
  document.getElementById('acct-cur-pw').value = ''; document.getElementById('acct-new-pw').value = '';
  msg.style.color = '#4ade80'; msg.textContent = 'Password updated & other sessions signed out.'; await loadAccountSummary();
}
async function revokeOtherSessions() {
  const msg = document.getElementById('acct-pw-msg'), r = await fetch('/portfolio/api/account/sessions', { method: 'DELETE' });
  if (r.ok) { msg.style.color = '#4ade80'; msg.textContent = 'Signed out all other devices.'; await loadAccountSummary(); }
}
function openDeleteAccountModal() {
  document.getElementById('del-acct-confirm-inp').value = ''; document.getElementById('del-acct-pw-inp').value = ''; document.getElementById('del-acct-err').textContent = '';
  document.getElementById('del-acct-pw-wrap').style.display = acctHasPassword ? 'block' : 'none';
  document.getElementById('del-acct-modal').style.display = 'flex';
}
function closeDeleteAccountModal() { document.getElementById('del-acct-modal').style.display = 'none'; }
async function confirmDeleteAccount() {
  const err = document.getElementById('del-acct-err'), btn = document.getElementById('del-acct-exec-btn'); btn.disabled = true;
  const r = await fetch('/portfolio/api/account', { method: 'DELETE', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ confirm: document.getElementById('del-acct-confirm-inp').value.trim(), password: acctHasPassword ? document.getElementById('del-acct-pw-inp').value : null }) });
  btn.disabled = false;
  if (!r.ok) { err.textContent = await r.text(); return; }
  closeDeleteAccountModal(); sessionStorage.removeItem('ui_view'); localStorage.removeItem('active_portfolio_id'); location.reload();
}

function closeCreatePortfolioPage() {
  trackPageView('Trade');
  resetAllTopViews();
  window._setupPrompted = true;
  const tb = document.getElementById('app-top-bar'); if (tb) tb.style.display = 'flex';
  const ob = document.getElementById('onboarding-view'); if (ob) ob.style.display = 'none';
  const av = document.getElementById('account-settings-view'); if (av) av.style.display = 'none';
  updatePsToggleBtn('tracker');
  const pb = document.getElementById('portfolio-bar'); if (pb) pb.style.display = 'none';
  ['top-cash-btn', 'top-portfolios-btn'].forEach(id => { const el = document.getElementById(id); if (el) el.style.visibility = 'visible'; });
  sessionStorage.setItem('ui_view', 'dashboard');
  document.getElementById('create-portfolio-view').style.display = 'none';
  document.getElementById('dashboard-main').style.display = 'block';
}


let pendingDelPfId = null;
function deleteSelectedPortfolio() {
  if (isDemoUser()) return;
  const sel = document.getElementById('cp-portfolio-select');
  const pid = Number(sel?.value || window.activePortfolioId);
  if (!pid) return;
  pendingDelPfId = pid;
  const pName = sel?.options[sel.selectedIndex]?.text || 'this portfolio';
  const lbl = document.getElementById('del-pf-modal-name');
  if (lbl) lbl.textContent = '"' + pName + '"';
  const m = document.getElementById('del-pf-modal');
  if (m) m.style.display = 'flex';
}
function closeDelPfModal() {
  pendingDelPfId = null;
  const m = document.getElementById('del-pf-modal');
  if (m) m.style.display = 'none';
}
async function confirmDeletePortfolio() {
  if (!pendingDelPfId) return;
  const btn = document.getElementById('del-pf-confirm-btn');
  if (btn) { btn.disabled = true; btn.textContent = 'Deleting...'; }
  try {
    const r = await fetch('/portfolio/api/portfolios/' + pendingDelPfId, { method: 'DELETE' });
    if (r.ok) {
      closeDelPfModal();
      localStorage.removeItem('active_portfolio_id');
      window.activePortfolioId = null;
      await syncPortfolios(false);
      configureHubMode();
      await load();
    }
  } finally {
    if (btn) { btn.disabled = false; btn.textContent = 'Yes, Delete Portfolio'; }
  }
}
async function switchPortfolioFromHub(pid) {
  if (pid === '__new__' && !isDemoUser()) { const s = document.getElementById('cp-portfolio-select'); if (s && window.activePortfolioId) s.value = String(window.activePortfolioId); const nw = document.getElementById('cp-name-wrap'); if (nw) nw.style.display = 'flex'; toggleNewPfDrawer(true); const inp = document.getElementById('cp-name'); if (inp) inp.focus(); return; }
  if (pid === '__new__' && isDemoUser()) { const s = document.getElementById('cp-portfolio-select'); if (s) s.value = 'demo'; const err = document.getElementById('cp-err'); const dr = document.getElementById('cp-new-drawer'); if (dr) dr.style.display = 'block'; const nw = document.getElementById('cp-name-wrap'); if (nw) nw.style.display = 'none'; if (err) err.innerHTML = 'Demo mode includes 1 portfolio. <a href="#" onclick="exitDemoToRegister();return false" style="color:#3b82f6;text-decoration:underline;font-weight:700">Register a free account to add up to 3 portfolios →</a>'; return; }
  window.activePortfolioId = Number(pid);
  localStorage.setItem('active_portfolio_id', String(window.activePortfolioId));
  await Promise.all([syncPortfolios(document.getElementById('create-portfolio-view')?.style.display !== 'block'), load()]);
  pollAlertsAndNotifs(false);
}

function focusAddInstrument() {
  const form = document.getElementById('add-form'), btn = document.getElementById('mob-add-btn');
  if (form) {
    form.classList.remove('mob-hidden');
    if (btn) btn.textContent = '✕ Close';
    form.scrollIntoView({ behavior: 'smooth', block: 'center' });
    form.style.outline = '2px solid #0284c7';
    setTimeout(() => { form.style.outline = ''; }, 1600);
  }
  const sym = document.getElementById('symbol');
  if (sym) setTimeout(() => sym.focus(), 180);
}
async function handleHubAction(action) {
  if (isDemoUser()) {
    if (action === 'csv') return;
    const curDemo = localStorage.getItem('demo_portfolio_name');
    if (action === 'create' && curDemo) {
      const err = document.getElementById('cp-err');
      if (err) err.innerHTML = 'Demo mode includes 1 portfolio (<strong>' + curDemo + '</strong>). <a href="#" onclick="exitDemoToRegister();return false" style="color:#0284c7;text-decoration:underline;font-weight:700">Register a free account to create up to 3 portfolios →</a>';
      return;
    }
    if (action === 'create' && localStorage.getItem('demo_portfolio_name')) {
      const err = document.getElementById('cp-err');
      if (err) err.innerHTML = 'Demo mode includes 1 portfolio (<strong>' + localStorage.getItem('demo_portfolio_name') + '</strong>). <a href="#" onclick="exitDemoToRegister();return false" style="color:#0284c7;text-decoration:underline;font-weight:700">Register a free account to create up to 3 portfolios →</a>';
      return;
    }
    const dName = (document.getElementById('cp-name').value || '').trim() || 'Demo Portfolio'; localStorage.setItem('demo_portfolio_name', dName);
    const pTitle = document.querySelector('#app-screen strong');
    if (pTitle) pTitle.textContent = dName;
    if (action === 'demo_sample') {
      const wasSample = window.demoHasSample;
      try { sessionStorage.removeItem('demo_display_ccy'); } catch (_) {}
      if (typeof setDisplayCcy === 'function') setDisplayCcy('USD');
      const rr = await fetch(wasSample ? '/portfolio/api/auth/demo/clear' : '/portfolio/api/auth/demo/reset', { method: 'POST' });
      const rj = (!wasSample && rr.ok) ? await rr.json().catch(() => null) : null;
      closeCreatePortfolioPage();
      await load();
      const sb = document.getElementById('status');
      if (sb) {
        sb.style.color = '#0284c7';
        sb.textContent = wasSample
          ? 'Deleted demo sample positions & sample realized P&L (your manual instruments were kept).'
          : '✓ Imported ' + (rj ? rj.imported : 8) + ' demo positions • Skipped ' + (rj ? rj.skipped : 0) + ' duplicates.';
      }
      return;
    }
    closeCreatePortfolioPage();
    await load();
    if (action === 'manual') focusAddInstrument();
    return;
  }
  const inp = document.getElementById('cp-name');
  const err = document.getElementById('cp-err');
  const typed = (inp ? inp.value : '').trim();
  if (err) err.textContent = '';
  if (!window.userPortfolios.length || typed) {
    const name = typed || 'My Portfolio';
    const res = await fetch('/portfolio/api/portfolios', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name })
    });
    if (!res.ok) { if (err) err.textContent = await res.text(); return; }
    const created = await res.json();
    window.activePortfolioId = created.id;
    localStorage.setItem('active_portfolio_id', String(created.id));
    await syncPortfolios(true);
  }
  closeCreatePortfolioPage();
  await load();
  if (action === 'csv' && typeof openCsvModal === 'function') openCsvModal();
  if (action === 'manual') focusAddInstrument();
}

async function syncPortfolios(stayInDashboard) {
  if (isDemoUser()) {
    window.activePortfolioId = null; localStorage.removeItem('active_portfolio_id');
    const bar = document.getElementById('portfolio-bar');
    if (bar) bar.style.display = 'none';
    const sv = localStorage.getItem('demo_portfolio_name');
    if (sv) {
      const pt = document.querySelector('#app-screen strong');
      if (pt) pt.textContent = sv;
    } else {
      await fetch('/portfolio/api/auth/demo/clear', { method: 'POST' });
    }
    if (!sv) { openOnboardingPage(true); return false; }
    if (!stayInDashboard) openCreatePortfolioPage(); else closeCreatePortfolioPage();
    return true;
  }
  const r = await fetch('/portfolio/api/portfolios');
  if (!r.ok) return false;
  window.userPortfolios = (await r.json()) || [];
  const bar = document.getElementById('portfolio-bar');
  const sel = document.getElementById('portfolio-select');
  const hSel = document.getElementById('cp-portfolio-select');
  if (!window.userPortfolios.length) {
    if (bar) bar.style.display = 'none';
    openOnboardingPage(false);
    return false;
  }
  if (!window.userPortfolios.some(x => x.id === window.activePortfolioId)) {
    window.activePortfolioId = window.userPortfolios[0].id;
    localStorage.setItem('active_portfolio_id', String(window.activePortfolioId));
  }
  const opts = window.userPortfolios.map(x =>
    '<option value="' + x.id + '"' + (x.id === window.activePortfolioId ? ' selected' : '') + '>' + x.name + '</option>'
  ).join('');
  if (sel) sel.innerHTML = opts;
  if (hSel) hSel.innerHTML = opts + (window.userPortfolios.length < 3 ? '<option value="__new__">+ Add new portfolio...</option>' : '');
  const curPf = window.userPortfolios.find(x => x.id === window.activePortfolioId);
  const isRoPf = Boolean(curPf && curPf.mode === 'broker_sync');
  window.activePortfolioReadOnly = isRoPf;
  document.body.classList.toggle('ro-portfolio', isRoPf);
  window.activePortfolioBroker = curPf ? (curPf.broker || '') : '';
  document.body.classList.toggle('hide-ml-t212', window.activePortfolioBroker === 'trading212'); if (window._lastNotifPfId !== window.activePortfolioId) { window._lastNotifPfId = window.activePortfolioId; if (typeof pollAlertsAndNotifs === 'function') pollAlertsAndNotifs(false); } if (window._lastNotifPfId !== window.activePortfolioId) { window._lastNotifPfId = window.activePortfolioId; if (typeof pollAlertsAndNotifs === 'function') pollAlertsAndNotifs(false); }
  const roBan = document.getElementById('ro-sync-banner');
  if (roBan) {
    roBan.style.display = isRoPf ? 'flex' : 'none';
    const bNames = { trading212: 'Trading 212', binance: 'Binance Spot', ibkr: 'IBKR Flex' };
    const rTit = document.getElementById('ro-sync-title');
    if (rTit && curPf) rTit.textContent = 'Read-Only Sync · ' + (bNames[curPf.broker] || curPf.name);
  }
  if (typeof syncBrokerQuickBtn === 'function') syncBrokerQuickBtn();
  if (curPf) {
    localStorage.removeItem('demo_portfolio_name');
    const pt = document.querySelector('#app-screen strong');
    if (pt) {
      const isPro = typeof isProEnabled === 'function' && isProEnabled();
      pt.innerHTML = escH(curPf.name) + (isPro ? ' <span title="PRO Edition" style="display:inline-flex;align-items:center;margin-left:0.45rem;padding:0.12rem 0.45rem;border-radius:999px;background:linear-gradient(135deg,#0284c7,#2563eb);color:#fff;font-size:0.66rem;font-weight:800;letter-spacing:0.06em;vertical-align:middle">PRO</span>' : '');
    }
  }
  const npBtn = document.getElementById('new-pf-btn');
  if (npBtn) {
    const maxed = window.userPortfolios.length >= 3;
    npBtn.disabled = maxed;
    npBtn.style.opacity = maxed ? '0.5' : '1';
    npBtn.textContent = maxed ? 'Max 3 Portfolios' : '+ New Portfolio (' + window.userPortfolios.length + '/3)';
  }
  if (bar) bar.style.display = stayInDashboard ? 'flex' : 'none';
  if (!stayInDashboard) openCreatePortfolioPage();
  return true;
}

if (localStorage.getItem('owner_pro_preview') === '1') document.documentElement.classList.add('pro-preview-on');
function isOwnerUser() {
  const u = window.currentUserObj;
  return Boolean(u && u.provider !== 'demo' && Number(u.id) === 1);
}
function isProEnabled() { return false; }
function isHideDemoActive() {
  return false;
}
function slideUserMenu(idx) {
  const tr = document.getElementById('udd-track');
  if (tr) tr.style.transform = 'translateX(-' + (idx * 25) + '%)';
  try { sessionStorage.setItem('ui_user_pane', String(idx || 0)); } catch (_) {}
}
(function watchUserDropdownState() {
  const dd = document.getElementById('user-dd');
  if (!dd || dd._uiStateWatched) return;
  dd._uiStateWatched = true;
  new MutationObserver(() => {
    try {
      if (dd.style.display === 'block') sessionStorage.setItem('ui_user_menu', '1');
      else { sessionStorage.removeItem('ui_user_menu'); sessionStorage.removeItem('ui_user_pane'); }
    } catch (_) {}
  }).observe(dd, { attributes: true, attributeFilter: ['style'] });
})();
function syncProModeUi() {
  if (!document.getElementById('pro-gate-style')) {
    const st = document.createElement('style');
    st.id = 'pro-gate-style';
    st.textContent = 'html:not(.pro-preview-on) .pro-only, html:not(.pro-preview-on) [data-pro-only] { display: none !important; }';
    document.head.appendChild(st);
  }
  const owner = isOwnerUser();
  const row = document.getElementById('pro-mode-row');
  if (row) row.style.display = owner ? 'flex' : 'none';
  const on = isProEnabled();
  document.documentElement.classList.toggle('pro-preview-on', on);
  const sw = document.getElementById('pro-mode-sw'), lbl = document.getElementById('pro-mode-lbl');
  if (sw) sw.classList.toggle('on', on);
  if (lbl) lbl.textContent = on ? 'On' : 'Off';
  const tSw = document.getElementById('theme-pill-sw');
  if (tSw) tSw.classList.toggle('on', !document.documentElement.classList.contains('light-theme'));
}
function syncHideDemoUi() {
  syncProModeUi();
}
function toggleProMode() {
  if (!isOwnerUser()) return;
  const next = localStorage.getItem('owner_pro_preview') === '1' ? '0' : '1';
  localStorage.setItem('owner_pro_preview', next);
  syncProModeUi();
  load();
}
function filterDemoPayload(data) {
  if (!isHideDemoActive() || !data) return data;
  const holdings = (data.holdings || []).filter(h => !h.is_demo_sample && h.trigger_dir !== 'DEMO_SAMPLE');
  const closed_trades = (data.closed_trades || []).filter(t => !String(t.close_reason || '').startsWith('DEMO:'));
  const openH = holdings.filter(h => h.status !== 'PENDING');
  const total_market_value = openH.reduce((s, h) => s + Number(h.market_value || 0), 0);
  const total_cost_basis = openH.reduce((s, h) => s + Number(h.cost_basis || 0), 0);
  const total_unrealized_pnl = openH.reduce((s, h) => s + Number(h.unrealized_pnl || 0), 0);
  const total_daily_pnl = openH.reduce((s, h) => s + Number(h.daily_pnl || 0), 0);
  const total_realized_pnl = closed_trades.reduce((s, t) => s + Number(t.converted_pnl ?? t.realized_pnl ?? 0), 0);
  const cashBal = Number(data.cash_balance || 0);
  return Object.assign({}, data, { holdings, closed_trades, total_market_value, total_cost_basis, total_unrealized_pnl, total_daily_pnl, total_realized_pnl, total_account_value: total_market_value + cashBal });
}
async function load() {
  if (document.getElementById('app-screen')?.style.display === 'none') return;
  const pQ = window.activePortfolioId ? '&portfolio_id=' + encodeURIComponent(window.activePortfolioId) : '';
  const res = await fetch('/portfolio/api/portfolio?base=' + encodeURIComponent(baseSel.value) + pQ); if (res.status === 401) {
    const sr = localStorage.getItem('demo_snapshot');
    const rc = document.getElementById('demo-resume-card');
    if (sr && rc) { try { const sp = JSON.parse(sr); document.getElementById('demo-resume-name').textContent = sp.name || 'Demo Portfolio'; rc.style.display = 'block'; } catch (_) {} } initSession(); return; } const data = await res.json();
  const rate = Number(data.eur_usd_rate || 1); window.lastEurUsdRate = rate;
  if (data.instrument_names && typeof data.instrument_names === 'object') {
    window.instNameCache = Object.assign(window.instNameCache || {}, data.instrument_names);
    window.instTitleCache = Object.assign(window.instTitleCache || {}, data.instrument_names);
    try { localStorage.setItem('inst_title_cache_v1', JSON.stringify(window.instTitleCache)); } catch (_) {}
    Object.entries(data.instrument_names).forEach(([k, nm]) => {
      const up = String(k || '').replace(/^[^A-Z0-9]+/i, '').toUpperCase();
      if (up && nm) document.querySelectorAll('tr[data-sym-key="' + CSS.escape(up) + '"] .sym-title').forEach(el => { el.textContent = nm; });
    });
  }
  if (typeof syncFavoritesFromServer === 'function') syncFavoritesFromServer();
  renderPortfolioAnalytics(data);
  renderT212Pies(data.broker_pies || []);
  const hasPf = isDemoUser() ? Boolean(localStorage.getItem('demo_portfolio_name')) : (Array.isArray(window.userPortfolios) && window.userPortfolios.length > 0);
  if (sessionStorage.getItem('onboarding_pending') === '1' || (!window._setupPrompted && !hasPf && Array.isArray(data.holdings) && data.holdings.length === 0)) { window._setupPrompted = true; openOnboardingPage(isDemoUser()); }
  if (typeof updatePsToggleBtn === 'function' && document.getElementById('onboarding-view')?.style.display === 'none' && document.getElementById('marketplace-view')?.style.display !== 'block') updatePsToggleBtn(document.getElementById('create-portfolio-view')?.style.display !== 'none');
  [['total-val','hub-val'],['total-cost','hub-cost'],['total-pnl','hub-pnl'],['total-rpnl','hub-rpnl']].forEach(([a,b]) => {
    const src = document.getElementById(a), dst = document.getElementById(b);
    if (src && dst) { dst.textContent = src.textContent; dst.className = src.className; }
  });
  if (isDemoUser() && ((data.holdings && data.holdings.length) || localStorage.getItem('demo_portfolio_name'))) {
    const topBox = document.getElementById('existing-portfolios-top');
    if (topBox) topBox.style.display = 'block';
  }
  if (isDemoUser()) {
    try {
      const mList = (data.holdings || []).filter(h => !h.is_demo_sample);
      const sList = (data.holdings || []).filter(h => Boolean(h.is_demo_sample));
      const dName = localStorage.getItem('demo_portfolio_name');
      if (dName || mList.length || sList.length) {
        if (window.currentUserId) localStorage.setItem('demo_prev_uid', String(window.currentUserId));
      localStorage.setItem('demo_snapshot', JSON.stringify({ name: dName || 'Demo Portfolio', manual: mList, sample: sList }));
      }
    } catch (_) {}
    window.demoHasSample = Boolean((data.holdings || []).some(h => Boolean(h.is_demo_sample)) || (data.closed_trades || []).some(t => String(t.close_reason || '').startsWith('DEMO:')));
    window.demoHasManual = Boolean((data.holdings || []).some(h => !h.is_demo_sample) || (data.closed_trades || []).some(t => !String(t.close_reason || '').startsWith('DEMO:')));
    const mBox = document.getElementById('hub-manual-box'), mBtn = document.getElementById('hub-man-btn'), mTitle = document.getElementById('hub-man-title'), mPill = document.getElementById('hub-man-pill');
    if (mBox && mBtn) {
      const hasAnyPos = Boolean(window.demoHasManual || (data.holdings && data.holdings.length > 0));
      mBox.classList.toggle('is-locked', hasAnyPos);
      mBox.style.opacity = hasAnyPos ? '0.85' : '1';
      mBox.style.border = hasAnyPos ? '1px dashed #475569' : '1px solid #334155';
      if (mTitle) {
        mTitle.style.color = hasAnyPos ? '#94a3b8' : '#fbbf24';
        mTitle.textContent = hasAnyPos ? 'First Instrument Added' : 'Add Instruments Manually';
      }
      if (mPill) mPill.textContent = hasAnyPos ? 'Completed' : 'Live Search';
      mBtn.disabled = hasAnyPos;
      mBtn.style.cursor = hasAnyPos ? 'not-allowed' : 'pointer';
      mBtn.style.background = hasAnyPos ? '#1e293b' : '#f59e0b';
      mBtn.style.color = hasAnyPos ? '#94a3b8' : '#0f172a';
      mBtn.style.border = hasAnyPos ? '1px dashed #475569' : 'none';
      mBtn.textContent = hasAnyPos ? 'Already Added (Manage on Dashboard)' : 'Add First Instrument →';
    }
    const dTitle = document.getElementById('hub-demo-title'), dPill = document.getElementById('hub-demo-pill'), dBtn = document.getElementById('hub-demo-btn');
    if (dBtn) {
      if (dTitle) dTitle.textContent = window.demoHasSample ? '↻ Reset Demo Content' : 'Add Demo Content';
      if (dPill) dPill.textContent = window.demoHasSample ? 'Sample Active' : '1-Click Sample';
      dBtn.textContent = window.demoHasSample ? '↻ Reset Demo Content →' : 'Add Demo Content →';
    }
    const sb = document.getElementById('demo-sample-btn');
    if (sb) { sb.textContent = window.demoHasSample ? '↻ Reset Sample Data' : '+ Add Sample Data'; sb.style.color = window.demoHasSample ? '#cbd5e1' : '#0284c7'; }
  }
  const pfChanged = window._lastLoadedPfId !== window.activePortfolioId;
  window._lastLoadedPfId = window.activePortfolioId;
  loadEquityCurve(pfChanged);
  const mv = Number(data.total_market_value), cb = Number(data.total_cost_basis), pnl = Number(data.total_unrealized_pnl), rpnl = Number(data.total_realized_pnl || 0);
  const dayPnl = Number(data.total_daily_pnl || 0), divs = Number(data.total_dividends || 0);
  const pnlPct = cb > 0 ? (pnl / cb) * 100 : 0, prevVal = mv - dayPnl, dayPct = prevVal > 0 ? (dayPnl / prevVal) * 100 : 0;
  const ccyCode = baseSel.value === 'EUR' ? 'EUR' : 'USD';
  const ccyTag = '<span style="font-size:0.68em;font-weight:700;letter-spacing:0.03em;opacity:0.9">' + ccyCode + '</span>';
  const subCcyTag = '<span style="font-size:0.86em;font-weight:700;letter-spacing:0.02em">' + ccyCode + '</span>';
  const fmtInt = n => Math.round(Number(n) || 0).toLocaleString('en-US');
  const setH = (id, html) => { const el = document.getElementById(id); if (el && el.innerHTML !== html) el.innerHTML = html; };
  const sgn = pnl >= 0 ? '+' : '-', psgn = pnlPct >= 0 ? '+' : '-', rs = rpnl >= 0 ? '+' : '-', ds = dayPnl >= 0 ? '+' : '-', dps = dayPct >= 0 ? '+' : '-';
  const openCnt = (data.holdings || []).filter(h => h.status === 'OPEN').length;
  const cashBal = Number(data.cash_balance || 0), netDep = Number(data.net_deposits || 0), totAcct = Number(data.total_account_value != null ? data.total_account_value : (mv + cashBal)), twrPct = Number(data.twr_pct || 0);
  window.lastCashSummary = { cashBal, netDep, totAcct, twrPct, ccyCode };
  const totRet = pnl + rpnl + divs, totRetPct = cb > 0 ? (totRet / cb) * 100 : 0, trs = totRet >= 0 ? '+' : '-', trps = totRetPct >= 0 ? '+' : '-', twrs = twrPct >= 0 ? '+' : '-';
  setH('total-val', '<span style="white-space:nowrap">' + fmt(totAcct) + ' ' + ccyTag + '</span>');
  setH('total-cost', '<span style="white-space:nowrap">' + fmt(cb) + ' ' + ccyTag + '</span>');
  const valSubHtml = cashBal !== 0
    ? '<span class="kpi-meta"><span class="kpi-seg">Invested ' + fmt(mv) + '</span><span class="kpi-seg">Cash ' + fmt(cashBal) + ' ' + subCcyTag + '</span><span class="kpi-seg">' + openCnt + ' open</span></span>'
    : ((baseSel.value === 'NATIVE' && rate > 0)
      ? '<span class="kpi-meta"><span class="kpi-seg">≈ ' + fmt(totAcct / rate) + ' <span style="font-size:0.86em;font-weight:700">EUR</span></span><span class="kpi-seg">' + openCnt + ' open</span></span>'
      : '<span class="kpi-seg">' + openCnt + ' open ' + (openCnt === 1 ? 'position' : 'positions') + '</span>');
  const costSubHtml = netDep > 0
    ? '<span class="kpi-meta"><span class="kpi-seg">TWR <span class="' + (twrPct >= 0 ? 'pos' : 'neg') + '">' + twrs + fmt(Math.abs(twrPct)) + '%</span></span><span class="kpi-seg">Net dep ' + fmtInt(netDep) + ' ' + subCcyTag + '</span></span>'
    : '<span class="kpi-meta"><span class="kpi-seg">Total return <span class="' + (totRet >= 0 ? 'pos' : 'neg') + '">' + trs + fmt(Math.abs(totRet)) + ' ' + subCcyTag + '</span></span><span class="kpi-seg ' + (totRetPct >= 0 ? 'pos' : 'neg') + '">' + trps + fmt(Math.abs(totRetPct)) + '%</span></span>';
  setH('total-val-sub', valSubHtml);
  setH('total-cost-sub', costSubHtml);
  setH('total-pnl', '<span style="display:inline-flex;flex-wrap:wrap;align-items:baseline;gap:0.1rem 0.45rem;max-width:100%"><span style="white-space:nowrap">' + sgn + fmt(Math.abs(pnl)) + ' ' + ccyTag + '</span><span style="font-size:0.74em;font-weight:600;opacity:0.88;white-space:nowrap">' + psgn + fmt(Math.abs(pnlPct)) + '%</span></span>');
  setH('total-rpnl', '<span style="white-space:nowrap">' + rs + fmt(Math.abs(rpnl)) + ' ' + ccyTag + '</span>');
  const dayHtml = '<span class="kpi-meta"><span class="kpi-seg">Last day <span class="' + (dayPnl >= 0 ? 'pos' : 'neg') + '">' + ds + fmt(Math.abs(dayPnl)) + ' ' + subCcyTag + '</span></span><span class="kpi-seg ' + (dayPct >= 0 ? 'pos' : 'neg') + '">' + dps + fmt(Math.abs(dayPct)) + '%</span></span>';
  const divHtml = 'Dividends <span style="white-space:nowrap">' + fmt(divs) + ' ' + subCcyTag + '</span>';
  setH('total-day', dayHtml); setH('total-div', divHtml);
  const _isT212Top = String(window.activePortfolioBroker || '').toLowerCase() === 'trading212' || (document.getElementById('broker-ro-label')?.textContent || '').includes('Trading 212') || (document.querySelector('#pf-select option:checked')?.textContent || '').includes('Trading 212');
  document.body.classList.toggle('hide-ml-t212', !!_isT212Top);
  if (_isT212Top && ['Forex', 'Crypto', 'Index'].includes(typeof activePosFilter !== 'undefined' ? activePosFilter : '')) { setPosFilter('ALL'); }
  const isCashMode = String(data.margin_type || document.getElementById('acct-margin-sel')?.value || 'CROSS').toUpperCase() === 'CASH';
  const mReq = x => {
    const q = Number(x.quantity || 0), px = Number(x.avg_buy_price || 0);
    if (x.asset_type === 'Forex') {
      const bC = String(x.symbol || '').slice(0, 3).toUpperCase();
      const notUsd = bC === 'USD' ? (q * 100000) : (bC === 'EUR' && rate > 0 ? (q * 100000 * rate) : (q * 100000 * px));
      const notDisp = (baseSel.value === 'EUR' && rate > 0) ? (notUsd / rate) : notUsd;
      return isCashMode ? notDisp : (notDisp / 30);
    }
    const rawNot = q * px;
    const usdNot = x.currency === 'EUR' && rate > 0 ? rawNot * rate : rawNot;
    const dispNot = (baseSel.value === 'EUR' && rate > 0) ? (usdNot / rate) : usdNot;
    return (!isCashMode && x.asset_type === 'Index') ? dispNot / 20 : dispNot;
  };
  const openHoldings = (data.holdings || []).filter(x => (x.status || 'OPEN') === 'OPEN');
  const usedMargin = openHoldings.reduce((a, x) => a + mReq(x), 0);
  const equityVal = totAcct;
  const marginLvl = usedMargin > 0 ? (equityVal / usedMargin) * 100 : null;
  const locked = (data.holdings || []).filter(x => x.status === 'PENDING').reduce((a, x) => a + mReq(x), 0), freeM = cashBal - locked;
  window._activeBuyingPower = Math.max(0, freeM);
  const mlBtn = document.getElementById('top-ml-btn'), mlDd = document.getElementById('ml-dd');
  const isT212 = !!_isT212Top;
  document.body.classList.toggle('hide-ml-t212', isT212);
  const mlWrap = mlBtn ? mlBtn.closest('.ml-wrap') : null;
  if (mlWrap) mlWrap.style.setProperty('display', isT212 ? 'none' : '', isT212 ? 'important' : '');
  if (mlBtn) {
    mlBtn.style.setProperty('display', isT212 ? 'none' : '', isT212 ? 'important' : '');
    if (isT212 && mlDd) mlDd.style.display = 'none';
    const isCrit = marginLvl !== null && marginLvl <= 100, isWarn = marginLvl !== null && marginLvl > 100 && marginLvl <= 150;
    mlBtn.classList.remove('ml-ok', 'ml-warn', 'ml-crit');
    mlBtn.classList.add(isCrit ? 'ml-crit' : (isWarn ? 'ml-warn' : 'ml-ok'));
    const mlPref = '<span class="ml-desk-lbl">Margin Level </span><span class="ml-mob-lbl">ML </span>'; mlBtn.innerHTML = mlPref + (marginLvl !== null ? (marginLvl.toFixed(0) + '%' + (marginLvl <= 50 ? ' ⚠' : '')) : '∞');
  }
  if (mlDd) {
    const stLbl = marginLvl === null ? 'No Active Margin Used' : (marginLvl <= 50 ? 'STOP-OUT ACTIVE (≤ 50%)' : (marginLvl <= 100 ? 'MARGIN CALL WARNING (≤ 100%)' : (marginLvl <= 150 ? 'Caution Zone (< 150%)' : 'Healthy Margin')));
    mlDd.innerHTML = '<div style="font-size:0.74rem;font-weight:800;text-transform:uppercase;letter-spacing:0.05em;color:#0284c7;margin-bottom:0.35rem">Margin Health (' + (isCashMode ? 'Cash 1:1' : 'Cross') + ')</div>' +
      '<div style="font-size:0.84rem;font-weight:700;margin-bottom:0.55rem">' + stLbl + '</div>' +
      '<div style="display:flex;flex-direction:column;gap:0.35rem;font-size:0.8rem;border-top:1px solid rgba(148,163,184,0.18);padding-top:0.5rem">' +
      '<div style="display:flex;justify-content:space-between"><span style="opacity:0.75">Margin Level</span><strong>' + (marginLvl !== null ? marginLvl.toFixed(1) + '%' : '∞') + '</strong></div>' +
      '<div style="display:flex;justify-content:space-between"><span style="opacity:0.75">Account Equity</span><strong>' + fmt(equityVal) + ' ' + subCcyTag + '</strong></div>' +
      '<div style="display:flex;justify-content:space-between"><span style="opacity:0.75">Used Margin</span><strong>' + fmt(usedMargin) + ' ' + subCcyTag + '</strong></div>' +
      '<div style="display:flex;justify-content:space-between"><span style="opacity:0.75">Free Buying Power</span><strong class="' + (freeM > 0 ? 'pos' : 'neg') + '">' + fmt(Math.max(0, freeM)) + ' ' + subCcyTag + '</strong></div>' +
      '<div style="display:flex;justify-content:space-between"><span style="opacity:0.75">Margin Call / Stop-Out</span><span>100% / 50%</span></div>' +
      '</div>';
  }
  const bpEl = document.getElementById('trade-bp-bar');
  if (bpEl) {
    const mlHtml = '';

    const qsBtns = '<span style="display:inline-flex;align-items:center;gap:0.38rem"><span style="font-size:0.82rem;color:#94a3b8;font-weight:600">Size:</span>' +
      '<button type="button" class="pos-tab" style="padding:0.3rem 0.62rem;font-size:0.8rem" onclick="applyQuickSize(\'add\',0.25)">25%</button>' +
      '<button type="button" class="pos-tab" style="padding:0.3rem 0.62rem;font-size:0.8rem" onclick="applyQuickSize(\'add\',0.50)">50%</button>' +
      '<button type="button" class="pos-tab" style="padding:0.3rem 0.62rem;font-size:0.8rem" onclick="applyQuickSize(\'add\',0.99)">Max</button>' +
      '<button type="button" class="pos-tab" style="padding:0.3rem 0.62rem;font-size:0.8rem" onclick="applyQuickSize(\'add\',\'RISK1\')">1% Risk</button></span>';
    bpEl.innerHTML = ('<span style="font-size:0.92rem"><strong>Buying Power:</strong> <span class="' + (freeM > 0 ? 'pos' : 'neg') + '" style="font-size:0.98rem;font-weight:700">' + fmt(Math.max(0, freeM)) + ' ' + subCcyTag + '</span>' + (locked > 0.005 ? ' <span data-tip="Margin reserved by pending orders — cancel pending orders, close open positions, or deposit funds to free up Buying Power" style="opacity:0.78;font-size:0.84rem;-webkit-user-select:none;user-select:none;cursor:pointer">(Cash ' + fmt(cashBal) + ' · Reserved ' + fmt(locked) + ')</span>' : '') + mlHtml + (freeM < -0.01 ? ' <span class="neg" title="Pending orders exceed available Cash — cancel pending orders or deposit funds" style="font-size:0.8rem;font-weight:700;margin-left:0.3rem;cursor:pointer">⚠ Shortfall -' + fmt(Math.abs(freeM)) + ' ' + subCcyTag + '</span>' : '') + '</span><div class="bp-actions-wrap">' + qsBtns + '<button type="button" class="bp-cash-btn" onclick="openCashModal()">+ Deposit / Cash Ledger</button></div>');
  }
  ['val', 'val-sub', 'cost', 'cost-sub', 'pnl', 'rpnl', 'day', 'div'].forEach(k => setH('hub-' + k, document.getElementById('total-' + k).innerHTML));
  ['total-pnl', 'hub-pnl'].forEach(id => { const el = document.getElementById(id); if (el) el.className = pnl >= 0 ? 'pos' : 'neg'; });
  ['total-rpnl', 'hub-rpnl'].forEach(id => { const el = document.getElementById(id); if (el) el.className = rpnl >= 0 ? 'pos' : 'neg'; });
  const onbEl = document.getElementById('empty-onboard');
  if (onbEl) onbEl.style.display = data.holdings.length === 0 ? 'block' : 'none';
  if (!isDemoUser()) {
    const mBox2 = document.getElementById('hub-manual-box'), mBtn2 = document.getElementById('hub-man-btn'), mTitle2 = document.getElementById('hub-man-title'), mPill2 = document.getElementById('hub-man-pill');
    const hasPos2 = (data.holdings && data.holdings.length > 0);
    if (mBox2 && mBtn2) {
      mBox2.classList.toggle('is-locked', hasPos2);
      mBox2.style.opacity = hasPos2 ? '0.85' : '1';
      mBox2.style.border = hasPos2 ? '1px dashed #475569' : '1px solid #334155';
      if (mTitle2) { mTitle2.style.color = hasPos2 ? '#94a3b8' : '#fbbf24'; mTitle2.textContent = hasPos2 ? 'First Instrument Added' : 'Add Instruments Manually'; }
      if (mPill2) mPill2.textContent = hasPos2 ? 'Completed' : 'Live Search';
      mBtn2.disabled = hasPos2;
      mBtn2.style.cursor = hasPos2 ? 'not-allowed' : 'pointer';
      mBtn2.style.background = hasPos2 ? '#1e293b' : '#f59e0b';
      mBtn2.style.color = hasPos2 ? '#94a3b8' : '#0f172a';
      mBtn2.style.border = hasPos2 ? '1px dashed #475569' : 'none';
      mBtn2.textContent = hasPos2 ? 'Already Added (Manage on Dashboard)' : 'Add First Instrument →';
    }
  }
  const tbody = document.getElementById('rows');
  Object.keys(holdingsMap).forEach(k => { if (!String(k).startsWith('__')) delete holdingsMap[k]; });
  const activeIds = new Set();
  data.holdings.forEach(h => {
    holdingsMap[h.id] = h;
    activeIds.add(String(h.id));
    let tr = tbody.querySelector('tr[data-id="' + h.id + '"]');
    if (!tr) {
      tbody.insertAdjacentHTML('beforeend', renderRowHtml(h).replace('data-id="' + h.id + '"', 'data-id="' + h.id + '" data-sym="' + h.symbol + '"'));
      tr = tbody.querySelector('tr[data-id="' + h.id + '"]');
    }
    tr.dataset.id = h.id;
    tr.dataset.sym = h.symbol;
    tr.dataset.type = h.asset_type;
    tr.onclick = e => { if (!e.target.closest('button')) openDetail(h.id); };
    patchRow(tr, h);
  });
  tbody.querySelectorAll('tr[data-id]').forEach(tr => { if (!activeIds.has(String(tr.dataset.id))) tr.remove(); });
  applyPosFilter();
  if (typeof renderHubMoversAndExposure === 'function') renderHubMoversAndExposure();
  if (typeof loadInvestorHub === 'function') loadInvestorHub(pfChanged);
  if (typeof renderAnalytics === 'function' && document.getElementById('analytics-view')?.style.display !== 'none') renderAnalytics();
  if (typeof loadCashEntries === 'function' && document.getElementById('cash-bg')?.style.display === 'flex') loadCashEntries();
  if (activeHolding && holdingsMap[activeHolding.id]) {
    const prevSt = activeHolding.status;
    activeHolding = holdingsMap[activeHolding.id];
    if (prevSt !== activeHolding.status) { setEditFields(activeHolding); loadHistory(); }
    const h = activeHolding, cs = ccySym(h.asset_type === 'Forex' && h.symbol.length === 6 ? h.symbol.slice(3) : h.currency);
    if (h.current_price != null) {
      const dpH = h.asset_type === 'Forex' ? 3 : 2;
      const pxEl = document.getElementById('d-px'), nextPx = fmtCcy(fmtExactPx(h.current_price, dpH), hCcy(h));
      if (pxEl && pxEl.innerHTML !== nextPx) pxEl.innerHTML = nextPx;
      const curT = document.getElementById('d-cur-txt');
      if (curT) {
        const dp = h.asset_type === 'Forex' ? 3 : 4, lp = Number(h.current_price);
        curT.textContent = lp.toFixed(dp);
        const cb = window.activeChartBounds;
        if (cb && cb.sym === h.symbol && cb.max > cb.min && cb.plotB > cb.plotT) {
          const yFn = v => cb.plotB - ((Math.max(cb.min, Math.min(cb.max, v)) - cb.min) / (cb.max - cb.min)) * (cb.plotB - cb.plotT);
          const cY = yFn(lp), bH2 = (window.innerWidth <= 680 ? 22 : 25) / 2;
          const eY = window.activeEntryY;
          let bY = cY;
          if (eY != null && Math.abs(cY - eY) < 25) {
            const upY = eY - 25, dnY = eY + 25;
            bY = cY <= eY ? (upY >= cb.plotT + 11 ? upY : Math.min(cb.plotB - 11, dnY)) : (dnY <= cb.plotB - 11 ? dnY : Math.max(cb.plotT + 11, upY));
          }
          const ln = document.getElementById('d-cur-line'), rc = document.getElementById('d-cur-rect');
          if (ln) {
            if (ln.tagName.toLowerCase() === 'polyline' && rc) {
              const pX2 = Number(rc.getAttribute('x') || 0);
              ln.setAttribute('points', '6,' + cY.toFixed(1) + ' ' + (pX2 - 6).toFixed(1) + ',' + cY.toFixed(1) + ' ' + pX2.toFixed(1) + ',' + bY.toFixed(1));
            } else {
              ln.setAttribute('y1', cY.toFixed(1)); ln.setAttribute('y2', cY.toFixed(1));
            }
          }
          if (rc) rc.setAttribute('y', (bY - bH2).toFixed(1));
          curT.setAttribute('y', bY.toFixed(1));
        }
      }
      const askT = document.getElementById('d-ask-txt'), bidT = document.getElementById('d-bid-txt');
      if (askT && bidT) {
        const dp = h.asset_type === 'Forex' ? 3 : 2, lp = Number(h.current_price);
        const hs = h.asset_type === 'Forex' ? (h.symbol.endsWith('JPY') ? 0.008 : 0.00008) : (lp * (h.asset_type === 'Crypto' ? 0.0003 : 0.00015));
        const aPx = lp + hs, bPx = Math.max(0, lp - hs);
        askT.textContent = 'BUY | ' + aPx.toFixed(dp); bidT.textContent = 'SELL | ' + bPx.toFixed(dp);
        const cb = window.activeChartBounds;
        if (cb && cb.sym === h.symbol && cb.max > cb.min && cb.plotB > cb.plotT) {
          const yFn = v => cb.plotB - ((Math.max(cb.min, Math.min(cb.max, v)) - cb.min) / (cb.max - cb.min)) * (cb.plotB - cb.plotT);
          const rAY = yFn(aPx), rBY = yFn(bPx), aY = (rBY - rAY) < 24 ? Math.max(cb.plotT + 12, rAY - (24 - (rBY - rAY)) / 2) : rAY, bY = (rBY - rAY) < 24 ? Math.min(cb.plotB - 12, rBY + (24 - (rBY - rAY)) / 2) : rBY;
          const bH2 = (window.innerWidth <= 680 ? 22 : 25) / 2; const mv = (p, yC) => { const ln = document.getElementById(p + '-line'), rc = document.getElementById(p + '-rect'), tx = document.getElementById(p + '-txt'); if (ln) { ln.setAttribute('y1', yC.toFixed(1)); ln.setAttribute('y2', yC.toFixed(1)); } if (rc) rc.setAttribute('y', (yC - bH2).toFixed(1)); if (tx) tx.setAttribute('y', yC.toFixed(1)); };
          mv('d-ask', aY); mv('d-bid', bY);
        }
      } const ce = document.getElementById('d-chg'); if (ce && window.activePrevClose > 0) { const isOp = isT212Port() || ['LIVE', 'REGULAR', 'OPEN', '24/7'].includes(h.market_state || ''); const lp = Number(h.current_price), dPct = isOp ? (((lp - window.activePrevClose) / window.activePrevClose) * 100).toFixed(2) : '0.00'; ce.textContent = 'Today ' + (isOp ? ((lp >= window.activePrevClose ? '+' : '') + dPct + '%') : '0.00%'); ce.className = isOp ? (lp >= window.activePrevClose ? 'pos' : 'neg') : ''; ce.style.color = isOp ? '' : '#94a3b8'; }
    }
    const pnlEl = document.getElementById('d-pos-pnl');
    if (pnlEl && h.status !== 'PENDING') {
      const epW = Number(h.avg_buy_price || 0), curW = Number(h.current_price || epW);
      const isFxW = h.asset_type === 'Forex' || h.asset_type === 'FX';
      const dispW = baseSel.value === 'NATIVE' ? hCcy(h) : baseSel.value;
      const sameLotsW = Object.values(holdingsMap).filter(x => x && x.symbol === h.symbol && !String(x.id).startsWith('__'));
      let pvW = Number(h.valuation?.unrealized_pnl || 0);
      if (sameLotsW.length > 1 && curW > 0 && epW > 0) {
        const sDiffW = h.side === 'SHORT' ? (epW - curW) : (curW - epW);
        const uW = isFxW ? (Number(h.quantity || 0) * 100000) : Number(h.quantity || 0);
        const rFxW = Number(window.lastEurUsdRate || 1) || 1;
        let rawW = sDiffW * uW;
        if (isFxW && h.symbol.length === 6) {
          const bCW = h.symbol.slice(0, 3), qCW = h.symbol.slice(3);
          const usdW = qCW === 'USD' ? rawW : (bCW === 'USD' ? rawW / curW : (bCW === 'EUR' ? (rawW / curW) * rFxW : rawW));
          rawW = dispW === 'EUR' ? usdW / rFxW : usdW;
        } else if (baseSel.value !== 'NATIVE') {
          const usdW = h.currency === 'EUR' ? rawW * rFxW : rawW;
          rawW = dispW === 'EUR' ? usdW / rFxW : usdW;
        }
        pvW = rawW;
      }
      const psW = fmtCcy((pvW >= 0 ? '+' : '-') + fmtPnl(pvW), dispW);
      const pctW = (window.activePortfolioReadOnly && h.valuation && h.valuation.pnl_percent != null) ? Number(h.valuation.pnl_percent) : (epW > 0 ? (((h.side === 'SHORT' ? (epW - curW) : (curW - epW)) / epW) * 100) : 0);
      const pctStrW = (!isFxW && epW > 0) ? '(' + (pctW >= 0 ? '+' : '') + pctW.toFixed(2) + '%)' : '';
      const nxtCls = pvW >= 0 ? 'pos' : 'neg';
      const amtEl = document.getElementById('d-pos-pnl-amt');
      const pctEl = document.getElementById('d-pos-pnl-pct');
      if (amtEl) {
        if (amtEl.innerHTML !== psW) amtEl.innerHTML = psW;
        if (pctEl && pctEl.textContent !== pctStrW) pctEl.textContent = pctStrW;
      } else {
        const fallbackHtml = '<span id="d-pos-pnl-amt" style="white-space:nowrap">' + psW + '</span>' + (pctStrW ? '<span id="d-pos-pnl-pct" style="font-size:0.86em;font-weight:600;opacity:0.9;white-space:nowrap">' + pctStrW + '</span>' : '');
        if (pnlEl.innerHTML !== fallbackHtml) pnlEl.innerHTML = fallbackHtml;
      }
      if (pnlEl.className !== nxtCls) pnlEl.className = nxtCls;
    }
    document.querySelectorAll('#d-pos-list [data-pid]').forEach(el => {
      const x = holdingsMap[el.dataset.pid]; if (!x) return;
      const rEl = el.querySelector('.pid-pnl');
      const nxt = fmtPosRowRight(x, h.current_price || x.current_price);
      if (rEl && rEl.innerHTML !== nxt) rEl.innerHTML = nxt;
    });
  }
}

document.getElementById('asset_type').onchange = e => { document.getElementById('quantity').placeholder = e.target.value === 'Forex' ? 'Volume (Lots)' : 'Quantity'; };
const mobAddBtn = document.getElementById('mob-add-btn'), addForm = document.getElementById('add-form');
mobAddBtn.onclick = () => { const hid = addForm.classList.toggle('mob-hidden'); mobAddBtn.textContent = hid ? '+ Add Instrument' : '✕ Close'; };
document.getElementById('add-form').onsubmit = async e => {
  e.preventDefault(); const errEl = document.getElementById('err-msg'), btn = document.getElementById('add-btn');
  errEl.textContent = ''; btn.disabled = true; btn.textContent = 'Verifying...';
  try {
    if (!buyIn.value) {
      const sr = await fetch('/portfolio/api/search?q=' + encodeURIComponent(symIn.value.trim()));
      if (sr.ok) { const its = await sr.json(); const m = its.find(x => x.symbol === symIn.value.trim().toUpperCase()) || its[0]; if (m && m.price != null) buyIn.value = m.price; }
    }
    if (!cleanDec(buyIn.value)) { errEl.textContent = 'Could not fetch live price — enter an Entry / Limit price.'; return; }
    const addPxNum = Number(cleanDec(buyIn.value)), addQtyNum = Number(cleanDec(document.getElementById('quantity').value));
    const addSlStr = cleanDec(document.getElementById('stop_loss').value), addTpStr = cleanDec(document.getElementById('take_profit').value);
    const addDirErr = checkSlTpDir(document.getElementById('side').value, addPxNum, addSlStr, addTpStr);
    if (addDirErr) { errEl.textContent = addDirErr; return; }
    if (addSlStr && addPxNum > 0 && Math.abs(Number(addSlStr) - addPxNum) / addPxNum > 0.85) { errEl.textContent = 'Stop Loss (' + addSlStr + ') is >85% away from price (' + addPxNum + ') — check decimal separator.'; return; }
    if (addTpStr && addPxNum > 0 && Math.abs(Number(addTpStr) - addPxNum) / addPxNum > 0.85) { errEl.textContent = 'Take Profit (' + addTpStr + ') is >85% away from price (' + addPxNum + ') — check decimal separator.'; return; }
    if (addQtyNum > 0 && addPxNum > 0 && typeof calcOrderMarginAcct === 'function' && typeof getLiveBuyingPower === 'function') {
      const addSym = symIn.value.trim().toUpperCase(), addAt = document.getElementById('asset_type').value;
      const addCcy = window.pickedCurrency || (addAt === 'Forex' && addSym.length === 6 ? addSym.slice(3) : 'USD');
      const addReqM = Number(calcOrderMarginAcct(addAt, addSym, addCcy, addQtyNum, addPxNum) || 0);
      const addAvailBp = Number(getLiveBuyingPower() || 0);
      if (addReqM > addAvailBp + 0.01) { errEl.textContent = 'Insufficient Buying Power: requires ' + fmtCcy(addReqM.toFixed(2), getAcctBpCcy()) + ', available ' + fmtCcy(Math.max(0, addAvailBp).toFixed(2), getAcctBpCcy()) + '.'; return; }
    }
    const otVal = (document.getElementById('order_type')?.value || 'MARKET').toUpperCase();
    const res = await fetch('/portfolio/api/holdings', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ symbol: symIn.value, asset_type: document.getElementById('asset_type').value, side: document.getElementById('side').value, order_type: otVal, quantity: cleanDec(document.getElementById('quantity').value), avg_buy_price: cleanDec(buyIn.value), stop_loss: cleanDec(document.getElementById('stop_loss').value) || null, take_profit: cleanDec(document.getElementById('take_profit').value) || null, currency: window.pickedCurrency || '', portfolio_id: window.activePortfolioId }) });
    if (!res.ok) { errEl.textContent = friendlyError(await res.text(), res.status); return; } setTimeout(() => pollAlertsAndNotifs(false), 150);
    const subSym = symIn.value.trim().toUpperCase(), subAt = document.getElementById('asset_type').value;
    const nxtOpen = getNextMarketOpenInfo(subSym, subAt);
    e.target.reset(); window.pickedCurrency = ''; window._pickedUnitPrice = 0; buyIn.style.color = '';
    const nEl = document.getElementById('add-mkt-notice');
    if (nEl && nxtOpen && (otVal !== 'MARKET' || isMarketClosedNow(subSym, subAt))) {
      nEl.style.display = 'block';
      nEl.textContent = 'Order queued as Pending — executes at market open ' + nxtOpen.openLocal + ' (in ' + nxtOpen.countdown + ').';
    } else { renderMktNotice('add-mkt-notice', null); }
    addForm.classList.add('mob-hidden'); mobAddBtn.textContent = '+ Add Instrument'; load();
  } finally { btn.disabled = false; btn.textContent = 'Add'; }
};
async function closeLotFromDetail(id, btnEl) {
  const x = holdingsMap[id] || holdingsMap[Number(id)] || holdingsMap[String(id)] || Object.values(holdingsMap).find(p => String(p.id) === String(id));
  if (!x) return;
  if (btnEl && btnEl.dataset.armed !== '1') {
    btnEl.dataset.armed = '1';
    const origHtml = btnEl.innerHTML;
    btnEl.innerHTML = '<span style="color:#facc15;font-weight:700">Confirm?</span>';
    clearTimeout(btnEl._armTimer);
    btnEl._armTimer = setTimeout(() => { btnEl.dataset.armed = ''; btnEl.innerHTML = origHtml; }, 4000);
    return;
  }
  if (btnEl) { btnEl.dataset.armed = ''; clearTimeout(btnEl._armTimer); btnEl.disabled = true; }
  const msgEl = document.getElementById('edit-msg');
  if (msgEl) msgEl.textContent = '';
  if (x.status === 'PENDING') {
    await deleteOneId(x.id);
  } else {
    const cur = x.current_price ?? activeHolding?.current_price;
    const payload = (cur != null && Number(cur) > 0) ? { exit_price: String(cur) } : {};
    const r = await fetch('/portfolio/api/holdings/' + x.id + '/close', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
    if (!r.ok) { if (msgEl) msgEl.textContent = await r.text(); return; }
    pollAlertsAndNotifs(false);
  }
  const sym = x.symbol;
  const prevChartObj = (activeHolding && String(activeHolding.id).startsWith('__')) ? { ...activeHolding } : null;
  window._skipNextChartFetch = true;
  pollAlertsAndNotifs(false);
  await load();
  if (prevChartObj) holdingsMap[prevChartObj.id] = prevChartObj;
  const rem = Object.values(holdingsMap).filter(p => p.symbol === sym && !String(p.id).startsWith('__'));
  if (rem.length > 0) await openDetail(rem[0].id);
  else if (prevChartObj) await openDetail(prevChartObj.id);
  else closeDetail();
  window._skipNextChartFetch = false;
  if (typeof renderInstrumentsCatalog === 'function' && document.getElementById('instruments-view')?.style.display !== 'none') renderInstrumentsCatalog();
}
async function closeOneId(id) {
  const cur = holdingsMap[id]?.current_price;
  const payload = (cur != null && Number(cur) > 0) ? { exit_price: String(cur) } : {};
  const r = await fetch('/portfolio/api/holdings/' + id + '/close', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
  if (!r.ok) { alert(await r.text()); return; }
  await pollAlertsAndNotifs(false);
}
async function deleteOneId(id) {
  const prevObj = (activeHolding && String(activeHolding.id).startsWith('__')) ? { ...activeHolding } : null;
  window._skipNextChartFetch = true;
  await fetch('/portfolio/api/holdings/' + id, { method: 'DELETE' });
  pollAlertsAndNotifs(false);
  await load();
  if (prevObj) { holdingsMap[prevObj.id] = prevObj; if (document.getElementById('detail-bg')?.classList.contains('open')) await openDetail(prevObj.id); }
  window._skipNextChartFetch = false;
  if (typeof renderInstrumentsCatalog === 'function' && document.getElementById('instruments-view')?.style.display !== 'none') renderInstrumentsCatalog();
}
async function closeAllSym(sym) {
  closeSheet();
  const list = Object.values(holdingsMap).filter(x => x.symbol === sym);
  for (const x of list) await (Number(x.quantity || 0) === 0 ? deleteOneId(x.id) : closeOneId(x.id));
  await load();
}
async function del(id) {
  const h = holdingsMap[id]; if (!h) return;
  if (Number(h.quantity || 0) === 0) { await deleteOneId(h.id); await load(); return; }
  const list = Object.values(holdingsMap).filter(x => x.symbol === h.symbol);
  const dp = h.asset_type === 'Forex' ? 3 : 2;
  const rows = list.map(x => {
    const xp = Number(x.valuation?.unrealized_pnl || 0);
    const xCode = baseSel.value === 'NATIVE' ? hCcy(x) : baseSel.value;
    const isPend = x.status === 'PENDING';
    const stTxt = isPend ? '<span class="pill pend" style="margin:0">PENDING</span>' : '<span class="' + (xp >= 0 ? 'pos' : 'neg') + '">' + fmtCcy((xp >= 0 ? '+' : '-') + fmtPnl(xp), xCode) + '</span>';
    const act = isPend ? ('deleteOneId(' + x.id + ').then(load)') : ('closeOneId(' + x.id + ').then(load)');
    const rowBtn = list.length > 1 ? '<button type="button" class="del" style="width:auto;padding:0.35rem 0.75rem;font-size:0.78rem" onclick="closeSheet();' + act + '">' + (isPend ? 'Cancel' : 'Close') + '</button>' : '';
    return '<div style="display:flex;justify-content:space-between;align-items:center;gap:0.4rem;padding:0.55rem 0.65rem;background:#0f172a;border:1px solid #334155;border-radius:0.5rem;margin-bottom:0.4rem">' +
      '<div style="font-size:0.86rem;flex:1"><strong>' + fmtSideLbl(x.side || 'LONG') + '</strong> | ' + x.quantity + ' @ ' + fmtCcy(Number(x.avg_buy_price).toFixed(dp), hCcy(x)) + ' | ' + stTxt + '</div>' + rowBtn + '</div>';
  }).join('');
  const cta = list.length === 1 ? (list[0].status === 'PENDING' ? 'Cancel Order' : 'Close Position') : ('Close All ' + list.length + ' Positions');
  sheetBox.innerHTML = '<div style="font-weight:700;margin-bottom:0.55rem">Close ' + h.symbol + ' (' + list.length + (list.length === 1 ? ' position)' : ' positions)') + '</div>' + rows +
    '<button type="button" style="width:100%;background:#dc2626;color:#fff;border:none;font-weight:700;margin-top:0.25rem" data-sym="' + h.symbol + '" onclick="closeAllSym(this.dataset.sym)">' + cta + '</button>';
  sheetBg.classList.add('open');
}
function connectWS() {
  const ws = new WebSocket((location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/portfolio/ws/prices');
  const badge = document.getElementById('ws-status');
  ws.onopen = () => { if (badge) { badge.classList.add('ok'); badge.title = 'Live WS Connected'; badge.style.background = 'rgba(16,185,129,0.16)'; badge.style.color = '#10b981'; } };
  let lastWsLoad = 0; ws.onmessage = async () => { const ae = document.activeElement; const typing = ae && /^(INPUT|SELECT|TEXTAREA)$/.test(ae.tagName); if (document.hidden || typing || Date.now() - lastWsLoad < 5000) return; lastWsLoad = Date.now(); await load(); const b = window.activeChartBounds; if (b && activeHolding && activeHolding.symbol === b.sym && activeHolding.current_price != null) { const cp = Number(activeHolding.current_price); if (cp > b.max || cp < b.min) loadHistory(); } };
  ws.onclose = () => { if (badge) { badge.classList.remove('ok'); badge.title = 'Reconnecting WS...'; badge.style.background = 'rgba(239,68,68,0.16)'; badge.style.color = '#ef4444'; } setTimeout(connectWS, 3000); };
}
const userBtn = document.getElementById('user-btn'), userDd = document.getElementById('user-dd');
userBtn.onclick = e => { e.stopPropagation(); slideUserMenu(0); if (typeof syncHideDemoUi === 'function') syncHideDemoUi(); const nd = document.getElementById('notif-dd'); if (nd) nd.style.display = 'none'; userDd.style.display = userDd.style.display === 'block' ? 'none' : 'block'; };
document.addEventListener('click', e => { if (!e.target.closest('.user-menu')) userDd.style.display = 'none'; });
let authMode = 'login';
function checkPwComplexity(pw) {
  return pw.length >= 8 && /[A-Z]/.test(pw) && /[a-z]/.test(pw) && /[0-9]/.test(pw);
}
function animateAuthSlide(toReg) {
  const gl = document.getElementById('auth-tab-glider');
  if (gl) gl.style.transform = toReg ? 'translateX(100%)' : 'translateX(0)';
  const fm = document.getElementById('auth-form');
  if (fm) {
    fm.style.opacity = '0.25';
    fm.style.transform = toReg ? 'translateX(14px)' : 'translateX(-14px)';
    requestAnimationFrame(() => {
      fm.style.opacity = '1';
      fm.style.transform = 'translateX(0)';
    });
  }
}
document.getElementById('tab-login').onclick = () => {
  authMode = 'login';
  animateAuthSlide(false);
  document.getElementById('tab-login').classList.add('active');
  document.getElementById('tab-reg').classList.remove('active');
  document.getElementById('auth-name').style.display = 'none';
  document.getElementById('auth-pass2').style.display = 'none';
  document.getElementById('auth-pass2').required = false;
  document.getElementById('pw-rules').style.display = 'none';
  const mw = document.getElementById('demo-migrate-wrap'); if (mw) mw.style.display = (authMode === 'register' && Boolean(localStorage.getItem('demo_snapshot'))) ? 'block' : 'none';
  document.getElementById('auth-pass').autocomplete = 'current-password';
  document.getElementById('auth-submit').textContent = 'Sign In';
  document.getElementById('auth-err').textContent = '';
};
document.getElementById('tab-reg').onclick = () => {
  authMode = 'register';
  animateAuthSlide(true);
  document.getElementById('tab-reg').classList.add('active');
  document.getElementById('tab-login').classList.remove('active');
  document.getElementById('auth-name').style.display = 'block';
  document.getElementById('auth-pass2').style.display = 'block';
  document.getElementById('auth-pass2').required = true;
  document.getElementById('pw-rules').style.display = 'block';
  const mw = document.getElementById('demo-migrate-wrap'); if (mw) mw.style.display = Boolean(localStorage.getItem('demo_snapshot')) ? 'flex' : 'none';
  document.getElementById('auth-pass').autocomplete = 'new-password';
  document.getElementById('auth-submit').textContent = 'Create Account';
  document.getElementById('auth-err').textContent = '';
};
document.getElementById('auth-form').onsubmit = async e => {
  e.preventDefault();
  const errEl = document.getElementById('auth-err'); errEl.textContent = '';
  const pw = document.getElementById('auth-pass').value;
  if (authMode === 'register') {
    const pw2 = document.getElementById('auth-pass2').value;
    if (!checkPwComplexity(pw)) {
      errEl.textContent = 'Password must be 8+ chars with uppercase, lowercase, and a number.';
      return;
    }
    if (pw !== pw2) {
      errEl.textContent = 'Passwords do not match.';
      return;
    }
  }
  const url = authMode === 'register' ? '/portfolio/api/auth/register' : '/portfolio/api/auth/login';
  const body = { email: document.getElementById('auth-email').value, password: pw };
  if (authMode === 'register') body.name = document.getElementById('auth-name').value;
  const res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  if (!res.ok) { errEl.textContent = await res.text(); return; }
  const snapRaw = localStorage.getItem('demo_snapshot');
  const migMode = document.getElementById('demo-migrate-mode')?.value || 'none';
  if (authMode === 'register' && snapRaw && migMode !== 'none') {
    try {
      const snap = JSON.parse(snapRaw);
      const pr = await fetch('/portfolio/api/portfolios', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: snap.name || 'My Portfolio' }) });
      if (pr.ok) {
        const pf = await pr.json();
        const pick = migMode === 'all' ? [...(snap.manual || []), ...(snap.sample || [])] : (migMode === 'manual' ? (snap.manual || []) : []);
        if (pick.length) {
          const rows = pick.map(h => ({ symbol: h.symbol, asset_type: h.asset_type, side: h.side || 'LONG', quantity: String(h.quantity), avg_buy_price: String(h.avg_buy_price), stop_loss: h.stop_loss != null ? String(h.stop_loss) : null, take_profit: h.take_profit != null ? String(h.take_profit) : null, currency: h.currency || 'USD' }));
          await fetch('/portfolio/api/import/holdings', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ skip_duplicates: false, items: rows, portfolio_id: pf.id }) });
        }
        try {
          const dSyms = JSON.parse(localStorage.getItem('fav_symbols') || '[]');
          const dMeta = JSON.parse(localStorage.getItem('fav_meta') || '{}') || {};
          for (const sym of dSyms) {
            const m = dMeta[sym] || { symbol: sym, name: sym, asset_type: 'Stock', currency: 'USD', price: null };
            await fetch('/portfolio/api/favorites', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ portfolio_id: pf.id, symbol: sym, name: m.name || sym, asset_type: m.asset_type || 'Stock', currency: m.currency || 'USD', price: m.price ?? null, remove: false })
            });
          }
          localStorage.setItem('fav_symbols_' + pf.id, JSON.stringify(dSyms));
          localStorage.setItem('fav_meta_' + pf.id, JSON.stringify(dMeta));
        } catch (_) {}
        localStorage.setItem('active_portfolio_id', String(pf.id));
        sessionStorage.setItem('ui_view', 'dashboard');
      }
    } catch (_) {}
  }
  localStorage.removeItem('fav_symbols');
  localStorage.removeItem('fav_meta');
  localStorage.removeItem('demo_snapshot');
  localStorage.removeItem('demo_portfolio_name');
  window.location.replace('/portfolio');
};
function downloadCsvFile(filename, rows) {
  const esc = v => '"' + String(v ?? '').replace(/"/g, '""') + '"';
  const csv = '\uFEFF' + rows.map(r => r.map(esc).join(',')).join('\r\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  a.click();
}
function exportHoldingsCsv() {
  const list = Object.values(holdingsMap || {});
  if (!list.length) return;
  const dt = new Date().toISOString().slice(0, 10);
  const valCcy = baseSel.value === 'NATIVE' ? 'NATIVE' : (window.lastPortfolioData?.base_currency || baseSel.value);
  const header = ['Symbol', 'Asset Type', 'Side', 'Status', 'Quantity', 'Entry Price', 'Instrument Currency', 'Live Price', 'Market Value', 'Unrealized P&L', 'Unrealized P&L %', 'Valuation Currency', 'Stop Loss', 'Take Profit'];
  const rows = list.map(h => {
    const dp = h.asset_type === 'Forex' ? 3 : 2;
    const isPend = (h.status || 'OPEN') === 'PENDING';
    return [
      h.symbol, h.asset_type, h.side || 'LONG', h.status || 'OPEN',
      Number(h.quantity), Number(h.avg_buy_price).toFixed(dp), h.currency,
      h.current_price != null ? Number(h.current_price).toFixed(dp) : '',
      (!isPend && h.valuation) ? Number(h.valuation.market_value).toFixed(2) : '',
      (!isPend && h.valuation) ? Number(h.valuation.unrealized_pnl).toFixed(2) : '',
      (!isPend && h.valuation) ? Number(h.valuation.pnl_percent).toFixed(2) : '',
      valCcy === 'NATIVE' ? h.currency : valCcy,
      h.stop_loss != null ? Number(h.stop_loss).toFixed(dp) : '',
      h.take_profit != null ? Number(h.take_profit).toFixed(dp) : ''
    ];
  });
  downloadCsvFile('portfolio-positions-' + dt + '.csv', [header, ...rows]);
}
async function exportClosedTradesCsv() {
  const r = await fetch('/portfolio/api/trades?base=' + encodeURIComponent(baseSel.value));
  if (!r.ok) return;
  const rawList = await r.json();
  const list = isHideDemoActive() ? rawList.filter(t => !String(t.close_reason || '').startsWith('DEMO:')) : rawList;
  if (!list.length) return;
  const dt = new Date().toISOString().slice(0, 10);
  const header = ['Symbol', 'Asset Type', 'Side', 'Close Reason', 'Quantity', 'Entry Price', 'Exit Price', 'Instrument Currency', 'Realized P&L', 'Valuation Currency', 'Closed Date'];
  const rows = list.map(t => {
    const dp = t.asset_type === 'Forex' ? 3 : 2;
    const closedStr = new Date((t.closed_at || 0) * 1000).toLocaleString('en-GB', { year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false }).replace(',', '');
    return [
      t.symbol, t.asset_type, t.side || 'LONG', t.close_reason || 'MANUAL',
      Number(t.quantity), Number(t.entry_price).toFixed(dp), Number(t.exit_price).toFixed(dp),
      t.currency, Number(t.converted_pnl ?? t.realized_pnl).toFixed(2),
      t.display_currency || t.currency, closedStr
    ];
  });
  downloadCsvFile('portfolio-closed-trades-' + dt + '.csv', [header, ...rows]);
}

let searchAllTab = 'ALL';
function openSearchAllModal() {
  const bg = document.getElementById('srch-all-bg');
  if (!bg) return;
  searchAllTab = 'ALL';
  document.querySelectorAll('[data-srch-tab]').forEach(el => el.classList.toggle('active', el.dataset.srchTab === 'ALL'));
  const flt = document.getElementById('srch-all-filter');
  if (flt) flt.value = '';
  document.getElementById('srch-all-title').textContent = 'Results for "' + (window.lastSearchQuery || '') + '"';
  renderSearchAllRows();
  bg.style.visibility = 'visible';
  bg.style.pointerEvents = 'auto';
  bg.style.transform = 'translateX(0)';
  document.body.style.overflow = 'hidden';
}
function closeSearchAllModal() {
  const bg = document.getElementById('srch-all-bg');
  if (!bg) return;
  bg.style.transform = 'translateX(100%)';
  bg.style.visibility = 'hidden';
  bg.style.pointerEvents = 'none';
  document.body.style.overflow = '';
}
function setSearchAllTab(t) {
  searchAllTab = t;
  document.querySelectorAll('[data-srch-tab]').forEach(el => el.classList.toggle('active', el.dataset.srchTab === t));
  renderSearchAllRows();
}
function renderSearchAllRows() {
  const listEl = document.getElementById('srch-all-list');
  const cntEl = document.getElementById('srch-all-count');
  const qFlt = (document.getElementById('srch-all-filter')?.value || '').trim().toUpperCase();
  const all = window.lastSearchItems || [];
  const filtered = all.filter(it => {
    const [mkt, title] = it.name.includes('|') ? it.name.split('|', 2) : ['', it.name];
    const upT = title.toUpperCase();
    const isEtp = /(-?[2345]X)|\b(ETF|ETP|UCITS|LEVERAGE|ULTRA|DAILY|SHORT|BEAR|BULL|INVERSE|YIELDMAX|YIELDBOOST|WEEKLYPAY|KURV)\b/.test(upT);
    if (searchAllTab === 'STOCK' && (it.asset_type !== 'Stock' || isEtp)) return false;
    if (searchAllTab === 'ETP' && (it.asset_type !== 'Stock' || !isEtp)) return false;
    if (searchAllTab === 'CRYPTO' && it.asset_type !== 'Crypto') return false;
    if (searchAllTab === 'FOREX' && it.asset_type !== 'Forex') return false;
    if (searchAllTab === 'INDEX' && it.asset_type !== 'Index') return false;
    if (qFlt && !it.symbol.toUpperCase().includes(qFlt) && !upT.includes(qFlt) && !mkt.toUpperCase().includes(qFlt)) return false;
    return true;
  });
  if (cntEl) cntEl.textContent = filtered.length + ' of ' + all.length + ' instruments';
  if (!filtered.length) {
    listEl.innerHTML = '<div style="padding:1.5rem;text-align:center;color:#94a3b8;background:#1e293b;border-radius:.75rem;border:1px solid #334155">No instruments match this filter.</div>';
    return;
  }
  listEl.innerHTML = filtered.map(it => {
    const idx = all.indexOf(it);
    const [mkt, title] = it.name.includes('|') ? it.name.split('|', 2) : ['', it.name];
    const tag = (mkt && mkt !== 'INTL' && mkt !== 'GLOBAL') ? mkt : it.asset_type;
    const upT = title.toUpperCase();
    const baseS = String(it.symbol || '').replace(/^[^A-Z0-9]+/i, '').toUpperCase().split('.').at(0); const isPref = /\b(?:PREFERRED|DEPOSITARY|CONVERTIBLE)\b/.test(upT); const clsM = isPref ? null : (upT.match(/\b(?:CLASS|CL)\s+([A-Z0-9]+)\b/) || baseS.match(/-([ABC])$/)); const clsTag = isPref ? '<span class="pill cnt" style="background:rgba(245,158,11,0.15);color:#fbbf24;border-color:rgba(245,158,11,.45)">PREFERRED</span>' : (clsM ? '<span class="pill mkt" style="background:rgba(2,132,199,0.15);color:#38bdf8;border-color:rgba(2,132,199,.45)">CLASS ' + clsM.at(1) + '</span>' : ''); const levM = upT.match(/(-?\d+(?:\.\d+)?X)/);
    const isSh = /\b(SHORT|BEAR|INVERSE)\b/.test(upT) || (levM && levM[1].startsWith('-'));
    const isLg = !isSh && (/\b(LONG|BULL|ULTRA)\b/.test(upT) || Boolean(levM));
    const dirTag = (levM || isSh || isLg)
      ? '<span class="pill ' + (isSh ? 'short' : 'long') + '" style="' + (isSh ? 'background:rgba(239,68,68,0.14);color:#f87171;border-color:rgba(239,68,68,.45)' : 'background:rgba(34,197,94,0.14);color:#4ade80;border-color:rgba(34,197,94,.45)') + '">' + (levM ? levM[1].replace('-', '') + ' ' : '') + (isSh ? 'SHORT' : 'LONG') + '</span>'
      : '';
    const isRowEtp = it.asset_type === 'Stock' && (/\b(ETF|ETP|ETN|ETC|LEVERAGE|GRANITESHARES|WISDOMTREE|DIREXION|PROSHARES|YIELDMAX|T-REX|DEFIANCE|TRADR|ROUNDHILL|2X|3X|4X|5X|-1X|-2X|-3X|DAILY|SHORT|LONG|BULL|BEAR|ULTRA|INVERSE|STRATEGY|INCOME|WEEKLYPAY)\b/.test(upT) || /^[0-9]+L?[A-Z]{2,4}\./.test(baseS));
    const kindLbl = isRowEtp ? 'ETP' : it.asset_type;
    const isLt = document.documentElement.classList.contains('light-theme');
    const rowBg = isLt ? '#f8fafc' : '#1e293b';
    const rowBd = isLt ? '#cbd5e1' : '#334155';
    const rowFg = isLt ? '#0f172a' : '#f8fafc';
    const rowSub = isLt ? '#334155' : '#cbd5e1';
    const px = it.price != null ? fmtCcy(it.price, it.currency) : '—';
    return '<div onclick="applyPick(window.lastSearchItems[' + idx + ']);closeSearchAllModal()" style="display:flex;justify-content:space-between;align-items:center;gap:1rem;padding:.78rem .95rem;background:' + rowBg + ';border:1px solid ' + rowBd + ';border-radius:.68rem;cursor:pointer" >' +
      '<div style="min-width:0;flex:1">' +
        '<div style="display:flex;align-items:center;gap:.45rem;flex-wrap:wrap">' +
          '<strong style="font-size:.98rem;color:' + rowFg + ';font-family:var(--font-mono)">' + String(it.symbol || '').replace(/^[^A-Z0-9]+/i, '') + '</strong>' +
          '<span class="pill mkt" style="background:rgba(2,132,199,0.15);color:#38bdf8;border-color:rgba(2,132,199,.4)">' + tag + '</span>' +
          (tag !== kindLbl ? '<span class="pill kind">' + kindLbl + '</span>' : '') +
          clsTag + dirTag +
        '</div>' +
        '<div style="font-size:.84rem;color:' + rowSub + ';margin-top:.22rem;white-space:normal;line-height:1.35">' + title + '</div>' +
      '</div>' +
      '<div style="text-align:right;flex-shrink:0">' +
        '<strong style="font-size:1rem;color:' + rowFg + ';font-family:var(--font-mono)">' + px + '</strong>' +
        '<div style="font-size:.72rem;color:#64748b;margin-top:.12rem">' + (it.currency || '') + ' | Tap to select</div>' +
      '</div>' +
    '</div>';
  }).join('');
}
function closeHist() { document.getElementById('hist-bg').classList.remove('open'); document.body.style.overflow = ''; }
document.getElementById('hist-btn').onclick = async () => {
  userDd.style.display = 'none';
  document.getElementById('hist-bg').classList.add('open'); document.body.style.overflow = 'hidden';
  document.body.style.overflow = 'hidden';
  const reqBase = baseSel.value === 'NATIVE' ? 'EUR' : baseSel.value;
  const pQ = window.activePortfolioId ? '&portfolio_id=' + encodeURIComponent(window.activePortfolioId) : '';
  const r = await fetch('/portfolio/api/trades?base=' + encodeURIComponent(reqBase) + pQ);
  const rawList = r.ok ? await r.json() : [];
  const list = isHideDemoActive() ? rawList.filter(t => !String(t.close_reason || '').startsWith('DEMO:')) : rawList;
  window._histTradesCache = Array.isArray(list) ? list : [];
  window._histBaseCode = reqBase;
  window._histTab = 'TRADES';
  window._histTradesVis = 5;
  window._histAlertsVis = 5;
  window._histNotifsCache = [];
  renderHistoryView();
  const npQ = window.activePortfolioId ? ('?portfolio_id=' + encodeURIComponent(window.activePortfolioId)) : '';
  fetch('/portfolio/api/notifications' + npQ).then(r => r.ok ? r.json() : []).then(d => { window._histNotifsCache = d; renderHistoryView(); }).catch(() => {});
};
function switchHistTab(tab) {
  window._histTab = tab;
  renderHistoryView();
}
function stepHistVis(delta) {
  if (window._histTab === 'ALERTS') {
    window._histAlertsVis = delta === 0 ? 5 : Math.min(window._histNotifsCache.length, (window._histAlertsVis || 5) + delta);
  } else {
    window._histTradesVis = delta === 0 ? 5 : Math.min(window._histTradesCache.length, (window._histTradesVis || 5) + delta);
  }
  renderHistoryView();
}
function renderHistoryView() {
  const list = window._histTradesCache || [], nList = window._histNotifsCache || [], reqBase = window._histBaseCode || 'EUR';
  const tab = window._histTab || 'TRADES';
  const tBtn = document.getElementById('hist-tab-trades'), aBtn = document.getElementById('hist-tab-alerts'), csvBtn = document.getElementById('hist-csv-btn');
  if (tBtn) { tBtn.textContent = 'Closed Trades (' + list.length + ')'; tBtn.classList.toggle('active', tab === 'TRADES'); }
  if (aBtn) { aBtn.textContent = 'Alerts & Executions (' + nList.length + ')'; aBtn.classList.toggle('active', tab === 'ALERTS'); }
  if (csvBtn) csvBtn.style.display = tab === 'TRADES' ? '' : 'none';
  const box = document.getElementById('hist-list');
  if (!box) return;
  if (tab === 'ALERTS') {
    const vis = window._histAlertsVis || 5, shown = nList.slice(0, vis);
    if (!nList.length) { box.innerHTML = '<div style="color:#94a3b8;padding:1rem 0">No alert or order execution logs yet.</div>'; return; }
    const rows = shown.map(n => {
      const isCcy = n.kind === 'TRANSFER' || n.symbol === 'USD' || n.symbol === 'EUR';
      const lbl = isCcy ? n.symbol : fmtInstrumentLabel(n.symbol);
      const t = escH(isCcy ? String(n.title || '') : String(n.title || '').replace(n.symbol, lbl));
      const bd = escH(isCcy ? String(n.body || '') : String(n.body || '').replace(n.symbol, lbl));
      const dt = new Date((n.created_at || 0) * 1000).toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
      return '<div class="hist-log-card"><div class="hist-log-hdr"><strong class="hist-log-title">' + t + '</strong><span class="hist-log-ts">' + dt + '</span></div><div class="notif-dd-sub">' + bd + '</div></div>';
    }).join('');
    const rem = nList.length - shown.length;
    const pager = nList.length > 5 ? '<div class="hist-more-bar">' + (rem > 0 ? '<button type="button" class="nd-act-btn" onclick="stepHistVis(15)">Show more (+' + Math.min(15, rem) + ')</button>' : '') + (vis > 5 ? '<button type="button" class="nd-del-btn" onclick="stepHistVis(0)">Show less</button>' : '') + '</div>' : '';
    box.innerHTML = rows + pager;
    return;
  }
  window._lastClosedTrades = list;
  if (!list.length) { box.innerHTML = '<div style="color:#94a3b8;padding:1rem 0">No closed trades yet.</div>'; return; }
  const totPnl = list.reduce((s, t) => s + Number(t.converted_pnl ?? t.realized_pnl ?? 0), 0);
  const wins = list.filter(t => Number(t.converted_pnl ?? t.realized_pnl ?? 0) > 0).length;
  const hCode = (list[0] && list[0].display_currency) || reqBase;
  const sumCard = '<div style="display:grid;grid-template-columns:repeat(3,1fr);gap:0.45rem;margin-bottom:0.35rem">' +
    '<div class="d-stat"><small>Net Realized P&amp;L</small><strong class="' + (totPnl >= 0 ? 'pos' : 'neg') + '">' + fmtCcy((totPnl >= 0 ? '+' : '-') + fmt(Math.abs(totPnl)), hCode) + '</strong></div>' +
    '<div class="d-stat"><small>Closed Trades</small><strong>' + list.length + '</strong></div>' +
    '<div class="d-stat"><small>Win Rate</small><strong>' + Math.round((wins / list.length) * 100) + '%</strong></div></div>';
  const vis = window._histTradesVis || 5, shown = list.slice(0, vis);
  const rows = shown.map(t => {
    const p = Number(t.converted_pnl ?? t.realized_pnl), dCode = t.display_currency || reqBase, qCode = t.currency || 'USD';
    const dp = t.asset_type === 'Forex' ? 3 : 2;
    const dt = new Date(t.closed_at * 1000).toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
    const qtyLbl = t.quantity + (t.asset_type === 'Forex' ? ' lots' : '');
    const pxLbl = fmtCcy(Number(t.entry_price).toFixed(dp), qCode) + ' → ' + fmtCcy(Number(t.exit_price).toFixed(dp), qCode);
    const jBtn = (typeof isProEnabled === 'function' && isProEnabled())
      ? '<button type="button" class="nd-act-btn" onclick="reviewClosedTradeInJournal(' + Number(t.id || 0) + ')">✎ + Journal</button>'
      : '';
    return '<div class="hist-log-card">' +
      '<div class="hist-log-hdr">' +
        '<div style="display:flex;align-items:center;gap:0.35rem;flex-wrap:wrap;min-width:0"><strong class="hist-log-title">' + escH(fmtInstrumentLabel(t.symbol)) + '</strong><span class="pill ' + (t.side === 'SHORT' ? 'short' : 'long') + '" style="margin:0">' + escH(t.side) + '</span><span class="pill" style="margin:0">' + escH(t.close_reason) + '</span></div>' +
        '<div style="display:flex;align-items:center;gap:0.55rem;flex-shrink:0"><strong class="hist-log-val ' + (p >= 0 ? 'pos' : 'neg') + '">' + fmtCcy((p >= 0 ? '+' : '-') + fmt(Math.abs(p)), dCode) + '</strong><span class="hist-log-ts">' + dt + '</span></div>' +
      '</div>' +
      '<div class="notif-dd-sub" style="display:flex;justify-content:space-between;align-items:center;gap:0.5rem;flex-wrap:wrap">' +
        '<span>Size: ' + escH(qtyLbl) + ' · Open → Close: ' + pxLbl + '</span>' +
        jBtn +
      '</div></div>';
  }).join('');
  const rem = list.length - shown.length;
  const pager = list.length > 5 ? '<div class="hist-more-bar">' + (rem > 0 ? '<button type="button" class="nd-act-btn" onclick="stepHistVis(15)">Show more (+' + Math.min(15, rem) + ')</button>' : '') + (vis > 5 ? '<button type="button" class="nd-del-btn" onclick="stepHistVis(0)">Show less</button>' : '') + '</div>' : '';
  box.innerHTML = sumCard + rows + pager;
}
document.getElementById('logout-btn').onclick = async () => {
  if (isDemoUser()) {
    try {
      const allPos = Object.values(holdingsMap || {});
      const manual = allPos.filter(h => !h.is_demo_sample);
      const sample = allPos.filter(h => Boolean(h.is_demo_sample));
      const dName = localStorage.getItem('demo_portfolio_name') || document.getElementById('app-top-title')?.textContent?.trim() || 'Demo Portfolio';
      localStorage.setItem('demo_snapshot', JSON.stringify({ name: dName, manual, sample }));
    } catch (_) {}
  } else {
    localStorage.removeItem('demo_snapshot');
  }
  await fetch('/portfolio/api/auth/logout', { method: 'POST' });
  localStorage.removeItem('demo_portfolio_name');
  sessionStorage.removeItem('ui_view');
  sessionStorage.removeItem('onboarding_pending');
  window.location.replace('/portfolio');
};
async function initSession() {
  if (sessionStorage.getItem('onboarding_pending') === '1') { const tb = document.getElementById('app-top-bar'); if (tb) tb.style.display = 'none'; const dm = document.getElementById('dashboard-main'); if (dm) dm.style.display = 'none'; const cv = document.getElementById('create-portfolio-view'); if (cv) cv.style.display = 'none'; }
  const boot = document.getElementById('boot-screen');
  let res;
  const ac = new AbortController();
  const tid = setTimeout(() => ac.abort(), 3500);
  try {
    res = await fetch('/portfolio/api/auth/me', { credentials: 'same-origin', signal: ac.signal, cache: 'no-store' });
  } catch (_) {
    if (boot) boot.style.display = 'none';
    document.getElementById('auth-screen').style.display = 'block';
    return;
  } finally {
    clearTimeout(tid);
  }
  if (boot) boot.style.display = 'none';
  if (res.status === 401) {
    document.getElementById('app-screen').style.display = 'none';
    document.getElementById('auth-screen').style.display = 'block';
    return;
  }
  const u = await res.json();
  window.currentUserObj = u; if (typeof syncProModeUi === 'function') syncProModeUi();
  const _isD = Boolean(u && u.provider === 'demo');
  document.documentElement.classList.toggle('demo-mode', _isD);
  if (_isD) {
    const dCcy = sessionStorage.getItem('demo_base_ccy') || 'USD';
    baseSel.value = dCcy;
    const dEl = document.getElementById('desk-base-ccy'); if (dEl) dEl.value = dCcy;
    const aEl = document.getElementById('acct-ccy-sel'); if (aEl) aEl.value = dCcy;
  }
  if (typeof syncBrokerQuickBtn === 'function') syncBrokerQuickBtn();
  if (u && u.provider !== 'demo') { trackPageView(sessionStorage.getItem('ui_view') || 'Trade'); fetch('/portfolio/api/account').then(r=>r.ok?r.json():null).then(ac=>{ if(ac && ac.display_currency && ac.display_currency !== baseSel.value){ baseSel.value = ac.display_currency; localStorage.setItem('base_ccy', ac.display_currency); const d=document.getElementById('desk-base-ccy'); if(d) d.value=ac.display_currency; load(); } }).catch(()=>{}); }
  const rawLbl = (u.name || u.email || 'U').trim(); document.getElementById('user-pill').textContent = rawLbl.charAt(0).toUpperCase(); setUserMenuLabel(u.name, u.email);
  document.getElementById('auth-screen').style.display = 'none';
  document.getElementById('app-screen').style.display = 'block';
  if (sessionStorage.getItem('onboarding_pending') === '1') { openOnboardingPage(u.provider === 'demo'); return; }
  const restoreOverlayState = () => {
    try {
      const rawDet = sessionStorage.getItem('ui_detail');
      if (rawDet) {
        const d = JSON.parse(rawDet);
        if (d && d.id != null) {
          if (!holdingsMap[d.id] && String(d.id).startsWith('__')) {
            holdingsMap[d.id] = { id: d.id, symbol: d.symbol, name: d.name || d.symbol, asset_type: d.asset_type || 'Stock', currency: d.currency || 'USD', current_price: d.current_price, quantity: 0, avg_buy_price: Number(d.current_price) || 0, status: 'WATCH', side: 'LONG' };
          }
          if (holdingsMap[d.id]) openDetail(d.id);
        }
      }
      if (sessionStorage.getItem('ui_user_menu') === '1') {
        const dd = document.getElementById('user-dd');
        if (dd) {
          dd.style.display = 'flex';
          slideUserMenu(Number(sessionStorage.getItem('ui_user_pane') || 0));
        }
      }
    } catch (_) {}
  };
  const savedView = sessionStorage.getItem('ui_view');
  if (savedView === 'account') { await openAccountSettingsPage(); restoreOverlayState(); const g = document.getElementById('boot-view-guard'); if (g) g.remove(); return; }
  if (savedView === 'analytics') { await syncPortfolios(true); await openAnalyticsSection(); restoreOverlayState(); const g = document.getElementById('boot-view-guard'); if (g) g.remove(); return; }
  if (savedView === 'marketplace') { await syncPortfolios(true); await openMarketplaceNewsSection(); restoreOverlayState(); const g = document.getElementById('boot-view-guard'); if (g) g.remove(); return; }
  if (savedView === 'docs') { await syncPortfolios(true); openDocsSection(); restoreOverlayState(); const g = document.getElementById('boot-view-guard'); if (g) g.remove(); return; }
  const ready = await syncPortfolios(savedView === 'dashboard');
  if (ready) await load();
  restoreOverlayState();
  const g = document.getElementById('boot-view-guard'); if (g) g.remove();
}
initSession(); connectWS();

window.instTitleCache = window.instTitleCache || (() => {
  try { return JSON.parse(localStorage.getItem('inst_title_cache_v1') || '{}'); } catch (_) { return {}; }
})();
window._instTitlePending = window._instTitlePending || new Set();
function isFxOrCryptoSym(s) {
  const up = String(s || '').trim().replace(/^[^A-Z0-9]+/i, '').toUpperCase();
  return /^[A-Z]{6}(=X)?$/.test(up) || up.endsWith('-USD') || up.endsWith('-EUR') || up.endsWith('-USDT');
}
function queueInstrumentTitleResolve(rawSym) {
  const orig = String(rawSym || '').trim();
  const up = orig.replace(/^[^A-Z0-9]+/i, '').toUpperCase();
  if (!up || up === 'MARKET' || isFxOrCryptoSym(up) || window.instTitleCache[up] || window._instTitlePending.has(orig)) return;
  window._instTitlePending.add(orig);
  fetch('/portfolio/api/instrument?symbol=' + encodeURIComponent(orig)).then(r => r.ok ? r.json() : null).then(d => {
    if (d && d.title && d.title.trim() && d.title.trim().toUpperCase() !== up) {
      window.instTitleCache[up] = d.title.trim();
      try { localStorage.setItem('inst_title_cache_v1', JSON.stringify(window.instTitleCache)); } catch (_) {}
      if (document.getElementById('marketplace-view')?.style.display !== 'none') renderMarketplaceFeed(); if (typeof renderHubDividendList === 'function') renderHubDividendList(); if (typeof renderHubMoversList === 'function') renderHubMoversList();
      document.querySelectorAll('tr[data-sym-key="' + CSS.escape(up) + '"] .sym-title').forEach(el => { el.textContent = d.title.trim(); });
    }
  }).catch(() => {}).finally(() => window._instTitlePending.delete(orig));
}
function fmtInstrumentLabel(rawSym, explicitName) {
  const orig = String(rawSym || '').trim();
  if (orig.includes(',')) {
    return orig.split(',').map(part => fmtInstrumentLabel(part.trim(), '')).filter(Boolean).join(', ');
  }
  const clean = orig.replace(/^[^A-Z0-9]+/i, '');
  if (!clean) return explicitName || '';
  const up = clean.toUpperCase();
  if (isFxOrCryptoSym(up)) return clean;
  if (explicitName && explicitName.trim().toUpperCase().replace(/^[^A-Z0-9]+/i, '') !== up) return explicitName.trim();
  if (window.instTitleCache[up]) return window.instTitleCache[up];
  const spec = window.instSpecCache && (window.instSpecCache[orig] || window.instSpecCache[clean] || window.instSpecCache[up]);
  if (spec && spec.title && spec.title.trim().toUpperCase() !== up) { window.instTitleCache[up] = spec.title.trim(); return spec.title.trim(); }
  const held = Object.values(holdingsMap || {}).find(x => x && String(x.symbol || '').toUpperCase().replace(/^[^A-Z0-9]+/i, '') === up);
  if (held && held.name && held.name.trim().toUpperCase().replace(/^[^A-Z0-9]+/i, '') !== up) { window.instTitleCache[up] = held.name.trim(); return held.name.trim(); }
  queueInstrumentTitleResolve(orig);
  return clean;
}

function fmtNewsPublisher(s, u) {
  let d = ''; try { if (u) d = new URL(u).hostname.replace(/^www\./i, '').toLowerCase(); } catch (_) {}
  const k = (d + ' ' + String(s || d || 'Market Wire')).toLowerCase();
  if (k.includes('yahoo')) return k.includes('news.yahoo') ? 'Yahoo News' : 'Yahoo Finance';
  if (k.includes('reuters')) return 'Reuters'; if (k.includes('bloomberg')) return 'Bloomberg';
  if (k.includes('cnbc')) return 'CNBC'; if (k.includes('marketwatch')) return 'MarketWatch';
  if (k.includes('wsj')) return 'WSJ'; if (k.includes('ft.com')) return 'Financial Times';
  const raw = String(s || d || 'Market Wire').trim();
  return /^[a-z0-9.-]+\.[a-z]{2,}$/i.test(raw) ? raw.split('.')[0].replace(/^./, c => c.toUpperCase()) : raw;
}
function sortNewsByDate(arr) { return (Array.isArray(arr) ? [...arr] : []).sort((a, b) => (Date.parse(b && b.pub_date || '') || 0) - (Date.parse(a && a.pub_date || '') || 0)); }
function fmtAgo(dStr) {
  const ms = Date.parse(dStr || '');
  if (!ms) return '';
  const s = Math.max(1, Math.floor((Date.now() - ms) / 1000));
  if (s < 3600) return Math.floor(s / 60) + 'm ago';
  if (s < 86400) return Math.floor(s / 3600) + 'h ago';
  return Math.floor(s / 86400) + 'd ago';
}
const newsPages = {};
function renderNewsItems(el, items, page) {
  if (!el) return;
  if (items) { newsPages[el.id] = { items, page: page || 1 }; }
  const st = newsPages[el.id] || { items: [], page: 1 };
  const all = st.items || [];
  if (!all.length) { el.innerHTML = '<div class="news-empty" style="font-size:0.96rem;font-weight:500;color:#f1f5f9;background:#0f172a;border:1px solid #334155;border-radius:0.65rem;padding:1rem 1.15rem;line-height:1.5">No recent headlines available for this instrument right now.</div>'; return; }
  const perPage = el.id === 'news-modal-list' ? 6 : 3, totalPages = Math.max(1, Math.ceil(all.length / perPage));
  const cur = Math.min(Math.max(1, page || st.page || 1), totalPages);
  st.page = cur;
  const slice = all.slice((cur - 1) * perPage, cur * perPage);
  const cards = slice.map((n, cIdx) => {
    const rawSnip = String(n.summary || '').replace(/<[^>]*>/g, '').trim();
    const isWide = window.innerWidth >= 640;
    const tLow = String(n.title || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
    const sLow = rawSnip.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
    let cleanSnip = (rawSnip && tLow && !sLow.startsWith(tLow)) ? rawSnip : '';
    if (!isWide && cleanSnip.length > 155) {
      let cut = cleanSnip.slice(0, 152);
      const sp = cut.lastIndexOf(' ');
      if (sp > 90) cut = cut.slice(0, sp);
      cleanSnip = cut.replace(/[,;:\-\s]+$/, '') + '…';
    }
    const snip = cleanSnip;
    const imgHtml = n.image
      ? '<div class="news-thumb" style="width:108px;height:108px;flex-shrink:0;overflow:hidden;border-radius:0.55rem;border:1px solid #334155"><img src="' + n.image + '" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.parentNode.remove()" style="width:108px;height:108px;max-width:108px;max-height:108px;object-fit:cover;display:block"></div>'
      : '';
    const agoTxt = n.pub_date ? fmtAgo(n.pub_date) : '';
    const pubName = fmtNewsPublisher(n.publisher || n.source || 'Market Wire', n.link);
    return '<a href="' + n.link + '" target="_blank" rel="noopener noreferrer" style="display:flex;gap:0.85rem;align-items:flex-start;padding:0.8rem 0.9rem;background:#0f172a;border:1px solid #334155;border-radius:0.65rem;text-decoration:none;color:#f8fafc">' +
      imgHtml +
      '<div style="min-width:0;flex:1">' +
        '<div style="font-size:0.98rem;font-weight:700;line-height:1.38;margin-bottom:0.35rem;color:#f8fafc">' + n.title + '</div>' +
        (snip ? '<div class="news-snip" style="font-size:0.89rem;font-weight:400;color:#e2e8f0;line-height:1.52;margin-bottom:0.48rem">' + snip + '</div>' : '') +
        '<div style="display:flex;align-items:center;justify-content:space-between;gap:0.5rem;border-top:1px solid rgba(51,65,85,0.65);padding-top:0.38rem">' +
          '<span style="font-size:0.8rem;font-weight:700;color:#38bdf8">' + escH(pubName) + ' ↗</span>' +
          (agoTxt ? '<span class="news-time-lbl" style="font-size:0.8rem;font-weight:600;white-space:nowrap">' + escH(agoTxt) + '</span>' : '') +
        '</div>' +
      '</div>' +
    '</a>';
  }).join('');
  const nav = all.length > 0
    ? '<div style="display:flex;justify-content:flex-end;align-items:center;gap:0.55rem;margin-top:0.65rem;padding-top:0.45rem">' +
        '<button type="button" onclick="' + (cur <= 1 ? 'return false;' : 'renderNewsItems(document.getElementById(\'' + el.id + '\'),null,' + (cur - 1) + ')') + '" style="width:auto;padding:0.36rem 0.72rem;font-size:0.76rem;background:#0f172a;color:' + (cur <= 1 ? '#475569;opacity:0.45;cursor:default;pointer-events:none' : '#cbd5e1;cursor:pointer') + ';border:1px solid #334155;border-radius:0.45rem">‹ Prev</button>' +
        '<span style="font-size:0.74rem;color:#94a3b8;min-width:2.6rem;text-align:center">' + cur + ' / ' + totalPages + '</span>' +
        '<button type="button" onclick="' + (cur >= totalPages ? 'return false;' : 'renderNewsItems(document.getElementById(\'' + el.id + '\'),null,' + (cur + 1) + ')') + '" style="width:auto;padding:0.36rem 0.72rem;font-size:0.76rem;background:#0f172a;color:' + (cur >= totalPages ? '#475569;opacity:0.45;cursor:default;pointer-events:none' : '#cbd5e1;cursor:pointer') + ';border:1px solid #334155;border-radius:0.45rem">Next ›</button>' +
      '</div>'
    : '';
  el.innerHTML = cards + nav;
}
let lastNewsSym = '';
function updateNewsPinBtn() {
  const hidden = localStorage.getItem('hide_macro_news') === '1';
  const pin = document.getElementById('news-pin-btn');
  if (pin) pin.style.display = hidden ? 'inline-flex' : 'none';
}
function toggleMacroNews(show) {
  const wrap = document.getElementById('macro-news-wrap');
  const rest = document.getElementById('macro-news-restore');
  if (!wrap) return;
  const next = show !== undefined ? show : wrap.style.display === 'none';
  wrap.style.display = next ? 'block' : 'none';
  if (rest) rest.style.display = next ? 'none' : 'block';
  localStorage.setItem('hide_macro_news', next ? '0' : '1');
  updateNewsPinBtn();
  if (next) loadMacroNews();
}
function closeNewsModal() {
  const nb = document.getElementById('news-bg');
  if (nb) { nb.style.transform = 'translateX(100%)'; nb.style.visibility = 'hidden'; nb.style.pointerEvents = 'none'; }
  document.body.style.overflow = '';
}
async function loadNewsModal() {
  const el = document.getElementById('news-modal-list');
  if (el && !el.children.length) el.textContent = 'Loading market headlines...';
  const r = await fetch('/portfolio/api/news');
  if (r.ok) renderNewsItems(el, await r.json());
}
document.getElementById('news-menu-btn').onclick = () => {
  userDd.style.display = 'none';
  updateNewsPinBtn();
  const nb = document.getElementById('news-bg');
  if (nb) { nb.style.transform = 'translateX(0)'; nb.style.visibility = 'visible'; nb.style.pointerEvents = 'auto'; }
  document.body.style.overflow = 'hidden';
  loadNewsModal();
};
async function loadMacroNews() {
  const wrap = document.getElementById('macro-news-wrap');
  if (!wrap || wrap.style.display === 'none') return;
  const r = await fetch('/portfolio/api/news');
  if (r.ok) renderNewsItems(document.getElementById('macro-news-list'), await r.json());
}
if (localStorage.getItem('hide_macro_news') === '1') {
  const w = document.getElementById('macro-news-wrap'); if (w) w.style.display = 'none';
  const r = document.getElementById('macro-news-restore'); if (r) r.style.display = 'block';
} else if (document.getElementById('macro-news-wrap')) {
  loadMacroNews();
}
setInterval(() => {
  if (document.hidden) return;
  loadMacroNews();
}, 900000);

const SAMPLE_T212_INVEST_CSV = `Action,Time,ISIN,Ticker,Name,No. of shares,Price / share,Currency (Price / share),Exchange rate,Result,Total
Market buy,2026-11-18 15:31:10,US0378331005,AAPL,Apple Inc.,3.0,226.40,USD,1.08,0.00,679.20
Limit buy,2026-11-21 16:05:22,US0378331005,AAPL,Apple Inc.,2.0,231.10,USD,1.08,0.00,462.20
Market buy,2026-11-19 14:40:05,US67066G1040,NVDA,NVIDIA Corporation,4.5,142.80,USD,1.08,0.00,642.60
Market buy,2026-11-22 10:12:44,NL0010273215,ASML.AS,ASML Holding N.V.,0.5,658.00,EUR,1.00,0.00,329.00
Market buy,2026-11-24 17:15:00,US5949181045,MSFT,Microsoft Corporation,1.5,418.50,USD,1.08,0.00,627.75`;

const SAMPLE_T212_CFD_CSV = `Action,Time,Instrument,Ticker,Direction,Quantity,Open price,Stop loss,Take profit,Currency (Open price),Result
Open position,2026-11-25 09:15:00,EUR/USD,EURUSD,Buy,0.05,1.0920,1.0600,1.1400,USD,0.00
Open position,2026-11-25 11:20:00,USD/JPY,USDJPY,Sell,0.04,159.800,164.000,152.000,JPY,0.00
Open position,2026-11-26 14:05:00,Bitcoin,BTC/USD,Buy,0.015,61200.00,55000.00,72000.00,USD,0.00
Open position,2026-11-26 16:30:00,USA 500,US500,Buy,1.0,7050.00,6500.00,7800.00,USD,0.00`;

let parsedCsvRows = [];
let lastSampleKind = 'invest';

window.handleBrokerOrCsvBtn = function() {
  if (typeof isDemoUser === 'function' && isDemoUser()) {
    if (typeof exitDemoToRegister === 'function') exitDemoToRegister();
    return;
  }
  openBrokerSyncModal();
};
window.openBrokerSyncModal = function() {
  if (typeof isDemoUser === 'function' && isDemoUser()) return;
  const dd = document.getElementById('user-dd'); if (dd) dd.style.display = 'none';
  const slot = document.getElementById('bsync-modal-slot');
  const bCard = document.getElementById('acct-bsync-card');
  if (slot && bCard) {
    if (!bCard._origParent) { bCard._origParent = bCard.parentNode; bCard._origNext = bCard.nextSibling; }
    bCard.style.display = '';
    slot.appendChild(bCard);
  }
  if (typeof onBrokerSyncChange === 'function') onBrokerSyncChange();
  if (typeof loadBrokerConnections === 'function') loadBrokerConnections();
  const el = document.getElementById('bsync-modal-bg');
  if (el) { el.style.visibility = 'visible'; el.style.pointerEvents = 'auto'; el.style.transform = 'translateX(0)'; }
};
window.closeBrokerSyncModal = function() {
  const el = document.getElementById('bsync-modal-bg');
  if (el) { el.style.transform = 'translateX(100%)'; el.style.visibility = 'hidden'; el.style.pointerEvents = 'none'; }
  const bCard = document.getElementById('acct-bsync-card');
  if (bCard && bCard._origParent) {
    bCard._origParent.insertBefore(bCard, bCard._origNext || null);
  }
};
window.syncBrokerQuickBtn = function(hasBroker) {
  const btn = document.getElementById('mob-csv-btn');
  if (!btn) return;
  if (typeof isDemoUser === 'function' && isDemoUser()) {
    btn.style.display = '';
    btn.textContent = '↑ Import CSV (Trading 212 / Broker)';
    return;
  }
  const hasAny = Boolean(hasBroker) || Boolean(window._hasBrokerSyncConnected) || (Array.isArray(window.userPortfolios) && window.userPortfolios.some(pf => Boolean(pf && pf.broker)));
  btn.style.display = hasAny ? 'none' : '';
  btn.textContent = '⇄ Connect Read-Only Broker API';
};
function openCsvModal() {
  if (document.documentElement.classList.contains('demo-mode')) return;
  const dd = document.getElementById('user-dd'); if (dd) dd.style.display = 'none';
  const el = document.getElementById('csv-bg');
  el.style.visibility = 'visible'; el.style.pointerEvents = 'auto'; el.style.transform = 'translateX(0)';
  const bCard = document.getElementById('acct-bsync-card'); if (bCard) bCard.style.display = isDemoUser() ? 'none' : ''; if (!isDemoUser() && typeof loadBrokerConnections === 'function') loadBrokerConnections();
}
function onBrokerSyncChange() {
  const b = document.getElementById('bsync-broker')?.value || 'trading212';
  const k = document.getElementById('bsync-key');
  const s = document.getElementById('bsync-secret');
  if (!k || !s) return;
  if (b === 'trading212') { k.placeholder = 'Trading 212 Read-Only API Key'; s.placeholder = 'Trading 212 API Secret (optional)'; s.style.display = ''; }
  else if (b === 'binance') { k.placeholder = 'Binance Read-Only API Key'; s.placeholder = 'Binance Read-Only API Secret'; s.style.display = ''; }
  else { k.placeholder = 'IBKR Flex Web Service Token'; s.placeholder = 'IBKR Flex Query ID'; s.style.display = ''; }
}
async function loadBrokerConnections() {
  const box = document.getElementById('bsync-list');
  if (!box) return;
  try {
    const r = await fetch('/portfolio/api/broker-sync');
    if (!r.ok) return;
    const list = await r.json();
    const arrList = Array.isArray(list) ? list : [];
    if (typeof syncBrokerQuickBtn === 'function') syncBrokerQuickBtn(arrList.length > 0);
    const names = { trading212: 'Trading 212', binance: 'Binance Spot', ibkr: 'IBKR Flex' };
    box.innerHTML = (Array.isArray(list) ? list : []).map(c => {
      const ts = c.last_synced_at ? new Date(c.last_synced_at * 1000).toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }) : '';
      return '<div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:.45rem;padding:.45rem .65rem;background:#0f172a;border:1px solid #334155;border-radius:.5rem;font-size:.78rem">' +
        '<div><strong>' + escH(names[c.broker] || c.broker) + '</strong> <span style="opacity:.7">(' + escH(c.masked_key) + ' · ' + escH(c.portfolio_name || '') + ')</span> · <span style="color:#38bdf8">' + escH(c.last_status || 'Connected') + '</span>' + (ts ? ' <span style="opacity:.6">· ' + escH(ts) + '</span>' : '') + '</div>' +
        '<div style="display:flex;gap:.35rem">' +
          '<button type="button" onclick="triggerBrokerSync(' + Number(c.id) + ',this)" style="width:auto;padding:.28rem .6rem;font-size:.74rem;background:#10b981;color:#052e16;border:none;border-radius:.4rem;font-weight:700">Sync Now</button>' +
          '<button type="button" onclick="disconnectBrokerSync(' + Number(c.id) + ')" style="width:auto;padding:.28rem .55rem;font-size:.74rem;background:transparent;color:#f87171;border:1px solid rgba(248,113,113,.4);border-radius:.4rem">Disconnect</button>' +
        '</div></div>';
    }).join('');
  } catch (_) {}
}
async function submitBrokerConnect() {
  const broker = document.getElementById('bsync-broker')?.value || 'trading212';
  const api_key = (document.getElementById('bsync-key')?.value || '').trim();
  const api_secret = (document.getElementById('bsync-secret')?.value || '').trim();
  const msg = document.getElementById('bsync-msg'), btn = document.getElementById('bsync-save-btn');
  if (msg) msg.textContent = '';
  if (!api_key) { if (msg) { msg.style.color = '#f59e0b'; msg.textContent = 'Enter your Read-Only API Key / Token first.'; } return; }
  if (btn) { btn.disabled = true; btn.textContent = 'Syncing...'; }
  try {
    const r = await fetch('/portfolio/api/broker-sync/connect', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ broker, api_key, api_secret }) });
    if (!r.ok) { if (msg) { msg.style.color = '#ef4444'; msg.textContent = await r.text(); } await loadBrokerConnections(); return; }
    const d = await r.json();
    document.getElementById('bsync-key').value = '';
    document.getElementById('bsync-secret').value = '';
    window._hasBrokerSyncConnected = true;
    if (typeof syncBrokerQuickBtn === 'function') syncBrokerQuickBtn(true);
    if (d.portfolio_id) { window.activePortfolioId = Number(d.portfolio_id); localStorage.setItem('active_portfolio_id', String(window.activePortfolioId)); }
    if (msg) { msg.style.color = '#10b981'; msg.textContent = 'Synced ' + d.imported + ' new, ' + d.skipped_duplicates + ' updated in Read-Only portfolio.'; }
    await loadBrokerConnections(); await syncPortfolios(true); await load();
  } finally { if (btn) { btn.disabled = false; btn.textContent = 'Save & Sync'; } }
}
async function triggerActivePortfolioSync(btn) { await triggerBrokerSync(null, btn); }
async function triggerBrokerSync(id, btn) {
  const msg = document.getElementById('bsync-msg'), orig = btn ? btn.textContent : 'Sync Now';
  if (btn) { btn.disabled = true; btn.textContent = 'Syncing...'; }
  try {
    const body = id != null ? { connection_id: id } : { portfolio_id: window.activePortfolioId };
    const r = await fetch('/portfolio/api/broker-sync/run', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    if (!r.ok) { if (msg) { msg.style.color = '#ef4444'; msg.textContent = await r.text(); } }
    else { const d = await r.json(); if (msg) { msg.style.color = '#10b981'; msg.textContent = 'Synced ' + d.imported + ' new, ' + d.skipped_duplicates + ' updated.'; } await load(); }
    await loadBrokerConnections();
  } finally { if (btn) { btn.disabled = false; btn.textContent = orig; } }
}
async function disconnectBrokerSync(id) { await fetch('/portfolio/api/broker-sync/' + id, { method: 'DELETE' }); await loadBrokerConnections(); }
function closeCsvModal() { if (window.acctCsvReturn) { window.acctCsvReturn = false; openAccountSettingsPage(); }
  const el = document.getElementById('csv-bg');
  el.style.transform = 'translateX(100%)'; el.style.pointerEvents = 'none';
  setTimeout(() => { if (el.style.pointerEvents === 'none') el.style.visibility = 'hidden'; }, 260);
}
const csvMenuBtn = document.getElementById('csv-menu-btn'); if (csvMenuBtn) csvMenuBtn.onclick = openCsvModal;
const csvOpenBtn = document.getElementById('csv-open-btn'); if (csvOpenBtn) csvOpenBtn.onclick = openCsvModal;

function loadSampleCsv(kind) {
  lastSampleKind = kind || 'invest';
  document.getElementById('csv-raw-input').value = lastSampleKind === 'cfd' ? SAMPLE_T212_CFD_CSV : SAMPLE_T212_INVEST_CSV;
  parseCsvPreview();
}
function downloadSampleT212Csv() {
  const txt = document.getElementById('csv-raw-input').value.trim() || (lastSampleKind === 'cfd' ? SAMPLE_T212_CFD_CSV : SAMPLE_T212_INVEST_CSV);
  const blob = new Blob([txt], { type: 'text/csv;charset=utf-8;' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = lastSampleKind === 'cfd' ? 'trading212-cfd-sample.csv' : 'trading212-invest-sample.csv';
  a.click();
}
const csvFileInput = document.getElementById('csv-file-input');
if (csvFileInput) {
  csvFileInput.onchange = e => {
    const f = e.target.files && e.target.files;
    if (!f) return;
    const reader = new FileReader();
    reader.onload = ev => { document.getElementById('csv-raw-input').value = String(ev.target.result || ''); parseCsvPreview(); };
    reader.readAsText(f);
  };
}

function splitCsvLine(line) {
  const out = []; let cur = '', inQ = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') { inQ = !inQ; }
    else if (ch === ',' && !inQ) { out.push(cur.trim()); cur = ''; }
    else { cur += ch; }
  }
  out.push(cur.trim());
  return out;
}

const FX_CCYS = new Set(['USD','EUR','GBP','JPY','CHF','AUD','CAD','NZD','SEK','NOK','PLN','CZK','HUF','TRY','ZAR','MXN']);
const CRYPTO_BASES = new Set(['BTC','ETH','SOL','XRP','ADA','DOGE','DOT','AVAX','LINK','LTC','BNB','MATIC','UNI','ATOM']);
const CRYPTO_NAMES = { 'BITCOIN': 'BTC', 'ETHEREUM': 'ETH', 'SOLANA': 'SOL', 'RIPPLE': 'XRP', 'CARDANO': 'ADA', 'DOGECOIN': 'DOGE' };
const INDEX_MAP = {
  'US500': '^GSPC', 'USA500': '^GSPC', 'SPX500': '^GSPC', 'SP500': '^GSPC',
  'USTEC': '^NDX', 'US100': '^NDX', 'NAS100': '^NDX', 'NDX100': '^NDX',
  'US30': '^DJI', 'WALLST30': '^DJI', 'DJ30': '^DJI',
  'UK100': '^FTSE', 'FTSE100': '^FTSE',
  'DE40': '^GDAXI', 'GER40': '^GDAXI', 'DAX40': '^GDAXI',
  'FR40': '^FCHI', 'EU50': '^STOXX50E', 'JP225': '^N225'
};

function normalizeSymbolAndType(rawSym, rawType, rawCcy) {
  let sym = String(rawSym || '').toUpperCase().trim().replace(/\s+/g, '');
  if (CRYPTO_NAMES[sym]) sym = CRYPTO_NAMES[sym] + '-' + (String(rawCcy || 'USD').toUpperCase().trim() || 'USD');
  let ccy = String(rawCcy || 'USD').toUpperCase().trim();
  if (ccy === 'GBX') ccy = 'GBP';
  const rt = String(rawType || '').trim().toLowerCase();

  if (INDEX_MAP[sym]) return { symbol: INDEX_MAP[sym], asset_type: 'Index', currency: ccy || 'USD' };
  if (sym.startsWith('^') || rt === 'index' || rt === 'indices') return { symbol: sym, asset_type: 'Index', currency: ccy || 'USD' };

  const parts = sym.split(/[\/-]/);
  if (parts.length === 2 && CRYPTO_BASES.has(parts.at(0))) {
    const q = parts.at(1) || ccy || 'USD';
    return { symbol: parts.at(0) + '-' + q, asset_type: 'Crypto', currency: q };
  }
  for (const base of CRYPTO_BASES) {
    if (sym.startsWith(base) && sym.length > base.length && FX_CCYS.has(sym.slice(base.length))) {
      const q = sym.slice(base.length);
      return { symbol: base + '-' + q, asset_type: 'Crypto', currency: q };
    }
  }
  if (rt === 'crypto' || rt === 'cryptocurrency') {
    const s = sym.includes('-') ? sym : (sym + '-' + (ccy || 'USD'));
    return { symbol: s, asset_type: 'Crypto', currency: ccy || 'USD' };
  }

  const cleanFx = sym.replace(/[\/-]/g, '');
  if (cleanFx.length === 6 && FX_CCYS.has(cleanFx.slice(0, 3)) && FX_CCYS.has(cleanFx.slice(3))) {
    return { symbol: cleanFx, asset_type: 'Forex', currency: cleanFx.slice(3) };
  }
  if (rt === 'forex' || rt === 'fx' || rt === 'cash') {
    return { symbol: cleanFx, asset_type: 'Forex', currency: cleanFx.length === 6 ? cleanFx.slice(3) : (ccy || 'USD') };
  }

  return { symbol: sym, asset_type: 'Stock', currency: ccy || 'USD' };
}

function parseCsvPreview() {
  const raw = (document.getElementById('csv-raw-input').value || '').trim();
  const stat = document.getElementById('csv-parse-stat');
  const wrap = document.getElementById('csv-preview-wrap');
  const msg = document.getElementById('csv-import-msg');
  msg.textContent = '';
  if (!raw) { stat.textContent = 'Paste or upload a CSV file first.'; wrap.style.display = 'none'; return; }
  const lines = raw.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
  if (lines.length < 2) { stat.textContent = 'CSV needs a header row and at least 1 data row.'; wrap.style.display = 'none'; return; }

  const headers = splitCsvLine(lines[0]).map(h => h.toLowerCase());
  const idxOf = (...names) => headers.findIndex(h => names.some(n => h === n || h.includes(n)));

  const hasAction = headers.some(h => h === 'action');
  const hasDirection = headers.some(h => h === 'direction');
  const isT212Cfd = hasAction && hasDirection;
  const isT212Invest = hasAction && !hasDirection && headers.some(h => h.includes('ticker'));
  const t212Net = {};
  const out = [];

  if (isT212Invest) {
    const iAct = idxOf('action'), iTick = idxOf('ticker'), iQty = idxOf('no. of shares', 'shares', 'quantity'),
          iPx = idxOf('price / share', 'price'), iCcy = idxOf('currency (price / share)', 'currency');
    for (let r = 1; r < lines.length; r++) {
      const cols = splitCsvLine(lines[r]);
      const act = (cols[iAct] || '').toLowerCase();
      if (!act.includes('buy') && !act.includes('sell')) continue;
      const qty = Math.abs(parseFloat((cols[iQty] || '0').replace(/,/g, '')));
      const px = Math.abs(parseFloat((cols[iPx] || '0').replace(/,/g, '')));
      const norm = normalizeSymbolAndType(cols[iTick], '', cols[iCcy]);
      if (!norm.symbol || !(qty > 0) || !(px > 0)) continue;
      const key = norm.symbol + '|' + norm.currency;
      if (!t212Net[key]) t212Net[key] = { ...norm, qty: 0, cost: 0 };
      if (act.includes('buy')) { t212Net[key].qty += qty; t212Net[key].cost += qty * px; }
      else {
        const avg = t212Net[key].qty > 0 ? t212Net[key].cost / t212Net[key].qty : px;
        t212Net[key].qty = Math.max(0, t212Net[key].qty - qty);
        t212Net[key].cost = t212Net[key].qty * avg;
      }
    }
    Object.values(t212Net).forEach(p => {
      if (p.qty > 0.000001) {
        out.push({
          symbol: p.symbol, asset_type: p.asset_type, side: 'LONG',
          quantity: Number(p.qty.toFixed(6)).toString(),
          avg_buy_price: Number((p.cost / p.qty).toFixed(4)).toString(),
          currency: p.currency, stop_loss: null, take_profit: null,
          source: 'T212 Invest', checked: true
        });
      }
    });
  } else {
    const iSym = headers.indexOf('ticker') >= 0 ? headers.indexOf('ticker') : (headers.indexOf('symbol') >= 0 ? headers.indexOf('symbol') : idxOf('instrument')), iType = idxOf('asset_type', 'type', 'assetcategory'),
          iSide = idxOf('direction', 'side', 'buy/sell'), iQty = idxOf('quantity', 'qty', 'shares', 'volume'),
          iPx = idxOf('open price', 'avg_buy_price', 'entry', 'costbasisprice', 'tradeprice', 'price'),
          iCcy = idxOf('currency (open price)', 'currency', 'currencyprimary', 'ccy'),
          iSl = idxOf('stop loss', 'stop_loss', 'sl'), iTp = idxOf('take profit', 'take_profit', 'tp'),
          iAct = idxOf('action');
    for (let r = 1; r < lines.length; r++) {
      const cols = splitCsvLine(lines[r]);
      if (iAct >= 0) {
        const act = (cols[iAct] || '').toLowerCase();
        if (act && act.includes('close')) continue;
      }
      const rawSym = cols[iSym >= 0 ? iSym : 0] || '';
      const qty = Math.abs(parseFloat((cols[iQty >= 0 ? iQty : 1] || '0').replace(/,/g, '')));
      const px = Math.abs(parseFloat((cols[iPx >= 0 ? iPx : 2] || '0').replace(/,/g, '')));
      if (!rawSym || !(qty > 0) || !(px > 0)) continue;
      const rawSide = (iSide >= 0 ? cols[iSide] : 'LONG').toUpperCase();
      const side = (rawSide.includes('SHORT') || rawSide.includes('SELL')) ? 'SHORT' : 'LONG';
      const norm = normalizeSymbolAndType(rawSym, iType >= 0 ? cols[iType] : '', iCcy >= 0 ? cols[iCcy] : 'USD');
      const slVal = iSl >= 0 && cols[iSl] ? parseFloat(cols[iSl].replace(/,/g, '')) : NaN;
      const tpVal = iTp >= 0 && cols[iTp] ? parseFloat(cols[iTp].replace(/,/g, '')) : NaN;
      out.push({
        symbol: norm.symbol, asset_type: norm.asset_type, side,
        quantity: Number(qty.toFixed(6)).toString(),
        avg_buy_price: Number(px.toFixed(5)).toString(),
        currency: norm.currency,
        stop_loss: slVal > 0 ? slVal.toString() : null,
        take_profit: tpVal > 0 ? tpVal.toString() : null,
        source: isT212Cfd ? 'T212 CFD' : 'Broker CSV',
        checked: true
      });
    }
  }

  parsedCsvRows = out;
  if (!out.length) {
    stat.textContent = 'No valid open/buy positions detected. Check column headers.';
    wrap.style.display = 'none';
    return;
  }
  const label = isT212Invest ? 'Trading 212 Invest' : (isT212Cfd ? 'Trading 212 CFD' : 'Multi-Broker CSV');
  stat.textContent = 'Ready: ' + out.length + ' position(s) parsed (' + label + '). Edit any cell before importing.';
  renderCsvPreviewTable();
  wrap.style.display = 'block';
}

function toggleAllCsvRows(v) {
  parsedCsvRows.forEach(r => { r.checked = v; });
  renderCsvPreviewTable();
}

function renderCsvPreviewTable() {
  const tbody = document.getElementById('csv-preview-rows');
  tbody.innerHTML = parsedCsvRows.map((r, idx) => `<tr style="border-bottom:1px solid #334155">
    <td style="padding:.35rem"><input type="checkbox" ${r.checked ? 'checked' : ''} onchange="parsedCsvRows[${idx}].checked=this.checked" style="width:auto"></td>
    <td style="padding:.35rem"><input value="${r.symbol}" onchange="parsedCsvRows[${idx}].symbol=this.value.trim().toUpperCase()" style="width:88px;padding:.22rem .35rem;font-size:.78rem;font-weight:700"></td>
    <td style="padding:.35rem"><select onchange="parsedCsvRows[${idx}].asset_type=this.value" style="width:84px;padding:.22rem .3rem;font-size:.76rem">
      <option ${r.asset_type==='Stock'?'selected':''}>Stock</option>
      <option ${r.asset_type==='Forex'?'selected':''}>Forex</option>
      <option ${r.asset_type==='Crypto'?'selected':''}>Crypto</option>
      <option ${r.asset_type==='Index'?'selected':''}>Index</option>
    </select></td>
    <td style="padding:.35rem"><select onchange="parsedCsvRows[${idx}].side=this.value" style="width:78px;padding:.22rem .3rem;font-size:.76rem;color:${r.side==='SHORT'?'#ef4444':'#34d399'}">
      <option value="LONG" ${r.side==='LONG'?'selected':''}>LONG</option>
      <option value="SHORT" ${r.side==='SHORT'?'selected':''}>SHORT</option>
    </select></td>
    <td style="padding:.35rem"><input value="${r.quantity}" onchange="parsedCsvRows[${idx}].quantity=this.value.trim()" style="width:74px;padding:.22rem .35rem;font-size:.78rem"></td>
    <td style="padding:.35rem"><input value="${r.avg_buy_price}" onchange="parsedCsvRows[${idx}].avg_buy_price=this.value.trim()" style="width:84px;padding:.22rem .35rem;font-size:.78rem"></td>
    <td style="padding:.35rem"><input value="${r.stop_loss || ''}" placeholder="-" onchange="parsedCsvRows[${idx}].stop_loss=this.value.trim()||null" style="width:72px;padding:.22rem .35rem;font-size:.76rem"></td>
    <td style="padding:.35rem"><input value="${r.take_profit || ''}" placeholder="-" onchange="parsedCsvRows[${idx}].take_profit=this.value.trim()||null" style="width:72px;padding:.22rem .35rem;font-size:.76rem"></td>
    <td style="padding:.35rem"><input value="${r.currency}" onchange="parsedCsvRows[${idx}].currency=this.value.trim().toUpperCase()" style="width:52px;padding:.22rem .35rem;font-size:.76rem"></td>
    <td style="padding:.35rem;color:#94a3b8;font-size:.74rem">${r.source}</td>
  </tr>`).join('');
}

async function submitCsvImport() {
  const selected = parsedCsvRows.filter(r => r.checked).map(({ source, checked, ...rest }) => rest);
  const msg = document.getElementById('csv-import-msg');
  const btn = document.getElementById('csv-submit-btn');
  if (!selected.length) { msg.style.color = '#fbbf24'; msg.textContent = 'Select at least one row to import.'; return; }
  btn.disabled = true; btn.textContent = 'Importing...';
  try {
    const res = await fetch('/portfolio/api/import/holdings', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        items: selected,
        portfolio_id: window.activePortfolioId,
        skip_duplicates: document.getElementById('csv-skip-dups').checked
      })
    });
    if (!res.ok) {
      msg.className = 'csv-err'; msg.style.removeProperty('color');
      msg.textContent = await res.text();
      return;
    }
    syncHideDemoUi();
  const data = filterDemoPayload(await res.json());
    const summary = `Imported ${data.imported} position(s)` + (data.skipped_duplicates ? `, skipped ${data.skipped_duplicates} duplicate(s)` : '') + (data.errors?.length ? ` | ${data.errors.join(' | ')}` : '.');
    msg.className = data.errors?.length ? 'csv-err' : (data.imported > 0 ? 'csv-ok' : 'csv-warn'); msg.style.removeProperty('color');
    msg.textContent = summary;
    if (data.imported > 0) {
      activePosFilter = 'ALL';
      posExpanded = true;
      document.querySelectorAll('#pos-tabs .pos-tab').forEach(b => b.classList.toggle('active', b.dataset.filter === 'ALL'));
      await load();
      const errEl = document.getElementById('err-msg');
      if (errEl) { errEl.className = 'ok-banner'; errEl.style.removeProperty('color'); errEl.textContent = '✓ ' + summary; setTimeout(() => { errEl.textContent = ''; errEl.className = ''; }, 7000); }
      if (!(data.errors && data.errors.length)) {
        closeCsvModal();
      }
    }
  } finally {
    btn.disabled = false; btn.textContent = 'Import Selected Positions';
  }
}

let activePosFilter = 'ALL';
let posExpanded = false;
const POS_PAGE_LIMIT = 8;

function setPosFilter(f) {
  activePosFilter = f;
  posExpanded = false;
  document.querySelectorAll('#pos-tabs .pos-tab').forEach(b => b.classList.toggle('active', b.dataset.filter === f));
  applyPosFilter();
  if (f === 'FAV' && typeof syncFavoritesFromServer === 'function') syncFavoritesFromServer();
}

function togglePosExpand() {
  posExpanded = !posExpanded;
  applyPosFilter();
}

function fmtWatchPx(rawPx, nativeCcy, dp) {
  const n = Number(rawPx);
  if (!Number.isFinite(n) || n <= 0) return '—';
  const nat = String(nativeCcy || 'USD').toUpperCase();
  return fmtCcy(fmtExactPx(n, dp || 2), nat);
}
function fmtMktBadge(sym, assetType) {
  const utcSt = typeof getInstrumentUtcSession === 'function' ? getInstrumentUtcSession(sym, assetType || 'Stock') : '';
  const stCls = (utcSt === 'LIVE' || utcSt === 'REGULAR' || utcSt === '24/7') ? 'pill live' : 'pill closed';
  const stTxt = (utcSt === 'CLOSED' || utcSt === 'HOLIDAY') ? 'MKT CLOSED'
    : (utcSt === 'PRE' || utcSt === 'PREPRE') ? 'PRE-MKT'
    : (utcSt === 'POST' || utcSt === 'POSTPOST') ? 'AFTER-HRS'
    : (utcSt === 'REGULAR' || utcSt === 'LIVE' ? 'OPEN' : 'MKT CLOSED');
  return '<span class="' + stCls + '">' + stTxt + '</span>';
}
function applyPosFilter() {
  const tbody = document.getElementById('rows');
  if (tbody) tbody.querySelectorAll('tr.fav-watch-row, tr.pie-slice-row').forEach(r => r.remove());
  const rows = Array.from(document.querySelectorAll('#rows tr[data-sym]'));
  const q = (document.getElementById('pos-search')?.value || '').trim().toUpperCase();
  const selPie = window._activePieId != null ? (window.lastBrokerPies || []).find(p => p.id === window._activePieId) : null;
  const selPieSyms = selPie ? new Set((selPie.slices || []).map(s => String(s.symbol || '').toUpperCase())) : null;
  const favSet = getFavSyms();
  const favMeta = getFavMeta();
  const activeFavSyms = new Set();
  const counts = { FAV: 0, ALL: 0, Stock: 0, Forex: 0, Crypto: 0, Index: 0 };
  rows.forEach(tr => {
    const normSym = String(tr.dataset.sym || '').replace(/^[^A-Z0-9]+/i, '').toUpperCase();
    const inPie = !selPieSyms || selPieSyms.has(normSym);
    if (favSet.has(normSym)) {
      activeFavSyms.add(normSym);
      const h = holdingsMap[tr.dataset.id];
      if (h) saveFavMeta(normSym, h);
      if (inPie) counts.FAV++;
    }
    if (inPie) {
      counts.ALL++;
      if (counts[tr.dataset.type] !== undefined) counts[tr.dataset.type]++;
    }
  });

  const watchSyms = Array.from(favSet).filter(sym => !activeFavSyms.has(sym) && (!selPieSyms || selPieSyms.has(sym)));
  counts.FAV += watchSyms.length;

  if (selPie && Array.isArray(selPie.slices)) {
    const heldSyms = new Set(rows.map(tr => String(tr.dataset.sym || '').replace(/^[^A-Z0-9]+/i, '').toUpperCase()));
    const watchSet = new Set(watchSyms);
    selPie.slices.forEach(sl => {
      const sym = String(sl.symbol || '').toUpperCase();
      if (!sym || heldSyms.has(sym)) return;
      counts.ALL++;
      counts.Stock++;
    });
  }

  Object.entries(counts).forEach(([k, v]) => {
    const el = document.getElementById(k === 'ALL' ? 'cnt-all' : 'cnt-' + k);
    if (el) el.textContent = v > 0 ? '| ' + v : '';
  });

  if (tbody && activePosFilter === 'FAV' && watchSyms.length) {
    watchSyms.forEach(sym => {
      const info = favMeta[sym] || { symbol: sym, name: sym, asset_type: 'Stock', currency: 'USD', price: null };
      const cleanTitle = String(info.name || sym).includes('|') ? String(info.name).split('|', 2).at(1) : String(info.name || sym);
      const pxTxt = fmtWatchPx(info.price, info.currency || 'USD', info.asset_type === 'Forex' ? 3 : 2);
      const wTr = document.createElement('tr');
      wTr.className = 'fav-watch-row';
      wTr.dataset.id = 'watch-' + sym;
      wTr.dataset.sym = sym;
      wTr.dataset.type = info.asset_type || 'Stock';
      wTr.style.cursor = 'pointer';
      const openWatchDetail = () => {
        const wid = '__watch_' + sym;
        holdingsMap[wid] = { id: wid, symbol: sym, name: cleanTitle, asset_type: info.asset_type || 'Stock', currency: info.currency || 'USD', side: 'LONG', status: 'WATCH', quantity: '0', avg_buy_price: '0', current_price: info.price ?? null };
        if (typeof openDetail === 'function') openDetail(wid);
      };
      const wid = 'w_' + sym.replace(/[^A-Z0-9]/gi, '_');
      wTr.onclick = (e) => { if (!e.target.closest('button,.row-dots-dd')) (window.activePortfolioReadOnly ? openWatchDetail() : quickAddFavSym(sym)); };
      wTr.innerHTML =
        '<td class="sym-cell"><span class="cell-flex"><strong class="sym-title" data-full-name="' + escH(cleanTitle) + '">' + escH(cleanTitle) + '</strong></span>' +
          '<span class="sub">' + escH(sym) + '</span></td>' +
        '<td>' + escH(info.asset_type || 'Stock') + '</td>' +
        '<td>—</td>' +
        '<td class="avg-cell">—</td>' +
        '<td class="px-cell">' + pxTxt + '</td>' +
        '<td class="st-cell">' + fmtMktBadge(sym, info.asset_type || 'Stock') + '</td>' +
        '<td class="mv-cell">—</td><td class="pnl-cell">—</td>' +
        '<td class="act-cell"><div class="row-dots-wrap"><button type="button" class="row-dots-btn" title="Actions" onclick="event.stopPropagation();toggleRowDotsMenu(event,\'' + wid + '\')">⋮</button><div id="row-dd-' + wid + '" class="row-dots-dd" style="display:none">' +
          (window.activePortfolioReadOnly ? '' : '<button type="button" onclick="event.stopPropagation();closeRowDotsMenus();quickAddFavSym(\'' + sym + '\')">+ Buy / Open Order</button>') +
          '<button type="button" onclick="event.stopPropagation();closeRowDotsMenus();openTraderNotebook({symbol:\'' + sym + '\',title:\'' + sym + ' Watchlist Note\',tags:\'' + sym + '\'})">Open in Journal</button>' +
          '<button type="button" class="row-dd-del" onclick="event.stopPropagation();closeRowDotsMenus();removeFavSym(\'' + sym + '\')">Remove Favorite</button>' +
        '</div></div></td>';
      tbody.appendChild(wTr);
    });
  }

  if (tbody && selPie && Array.isArray(selPie.slices)) {
    const existingSyms = new Set(
      Array.from(tbody.querySelectorAll('tr[data-sym]')).map(tr => String(tr.dataset.sym || '').replace(/^[^A-Z0-9]+/i, '').toUpperCase())
    );
    const pieCcy = selPie.currency || 'EUR';
    selPie.slices.forEach(sl => {
      const sym = String(sl.symbol || '').toUpperCase();
      if (!sym || existingSyms.has(sym)) return;
      const compName = String(sl.name || sym).trim();
      const sCcy = String(sl.currency || pieCcy || 'USD').toUpperCase();
      const pctTxt = Number(sl.share_pct || 0).toFixed(Number(sl.share_pct || 0) % 1 === 0 ? 0 : 1) + '%';
      const valNum = Number(sl.value || 0);
      const valTxt = fmtCcy(fmt(valNum), pieCcy);
      const cachedPx = window.instSpecCache?.[sym]?.price ?? (window.livePrices?.[sym] ? Number(window.livePrices[sym]) : null);
      const pxTxt = fmtWatchPx(cachedPx, sCcy, 2);
      const rFxSl = Number(window.lastEurUsdRate || 1.08) || 1.08;
      const valUsd = pieCcy === 'EUR' ? valNum * rFxSl : valNum;
      const invNum = Number(sl.invested || 0), invUsd = pieCcy === 'EUR' ? invNum * rFxSl : invNum;
      const rawQty = Number(sl.quantity || 0);
      const estQty = rawQty > 0 ? rawQty : (cachedPx && cachedPx > 0 && valUsd > 0 ? (valUsd / cachedPx) : 0);
      const slQtyTxt = estQty > 0 ? Number(estQty.toFixed(6)).toString() : '—';
      const estAvg = (estQty > 0 && invUsd > 0) ? (invUsd / estQty) : 0;
      const slAvgTxt = estAvg > 0 ? (estAvg.toFixed(2) + ' ' + sCcy) : '—';
      const slPnl = Number(sl.pnl || 0), slPnlPct = Number(sl.pnl_pct || 0);
      const slPnlHtml = (valNum > 0 || invNum > 0 || slPnl !== 0)
        ? ('<span class="' + (slPnl >= 0 ? 'pos' : 'neg') + '">' + (slPnl >= 0 ? '+' : '') + fmt(slPnl) + ' ' + pieCcy + '<br><span style="font-size:0.74rem">' + (slPnlPct >= 0 ? '+' : '') + slPnlPct.toFixed(2) + '%</span></span>')
        : '—';
      const wid = '__chart_' + sym;
      holdingsMap[wid] = { id: wid, symbol: sym, name: compName, asset_type: 'Stock', currency: sCcy, side: 'LONG', status: 'WATCH', quantity: '0', avg_buy_price: '0', current_price: cachedPx };
      const isF = isFavSym(sym);
      const pTr = document.createElement('tr');
      pTr.className = 'pie-slice-row';
      pTr.dataset.id = wid;
      pTr.dataset.sym = sym;
      pTr.dataset.type = 'Stock';
      pTr.style.cursor = 'pointer';
      pTr.onclick = (e) => {
        if (e.target.closest('button')) return;
        if (typeof openDetail === 'function') openDetail(wid);
      };
      const titleLine = compName && compName.toUpperCase() !== sym ? compName : sym;
      const subLine = (compName && compName.toUpperCase() !== sym ? (sym + ' · ') : '') + String(selPie.name || 'Pie').replace(/</g, '&lt;') + ' (' + pctTxt + ')';
      pTr.innerHTML =
        '<td class="sym-cell"><span class="cell-flex"><strong>' + titleLine.replace(/</g, '&lt;') + '</strong></span>' +
          '<span class="sub">' + subLine + '</span></td>' +
        '<td>Stock</td>' +
        '<td>' + escH(slQtyTxt) + '</td>' +
        '<td class="avg-cell">' + escH(slAvgTxt) + '</td>' +
        '<td class="px-cell">' + pxTxt + '</td>' +
        '<td class="st-cell">' + fmtMktBadge(sym, 'Stock') + '</td>' +
        '<td class="mv-cell">' + valTxt + '</td>' +
        '<td class="pnl-cell">' + slPnlHtml + '</td>' +
        '<td><div class="row-act-wrap"><button type="button" class="row-fav-btn' + (isF ? ' active' : '') + '" title="' + (isF ? 'Remove from Favorites' : 'Add to Favorites') + '" onclick="event.stopPropagation();toggleRowFav(\'' + wid + '\')">' + (isF ? '★' : '☆') + '</button></div></td>';
      tbody.appendChild(pTr);
      if (pxTxt === '—' && !window._piePxFetching?.[sym]) {
        window._piePxFetching = window._piePxFetching || {};
        window._piePxFetching[sym] = true;
        fetch('/portfolio/api/history?symbol=' + encodeURIComponent(sym) + '&asset_type=Stock&range=1mo&name=' + encodeURIComponent(compName))
          .then(r => r.ok ? r.json() : null)
          .then(d => {
            if (!d) return;
            const pts = d.points || [];
            const lp = d.price != null ? Number(d.price) : (pts.length ? Number(pts[pts.length - 1].close) : null);
            if (lp != null && Number.isFinite(lp) && lp > 0) {
              window.instSpecCache = window.instSpecCache || {};
              window.instSpecCache[sym] = Object.assign({}, window.instSpecCache[sym] || {}, { price: lp, currency: d.currency || sCcy });
              if (holdingsMap[wid]) holdingsMap[wid].current_price = lp;
              const cell = pTr.querySelector('.px-cell');
              if (cell) cell.innerHTML = fmtWatchPx(lp, d.currency || sCcy, 2);
            }
          })
          .catch(() => {});
      }
    });
  }

  const allDisplayRows = Array.from(document.querySelectorAll('#rows tr[data-sym]'));
  const matched = allDisplayRows.filter(tr => {
    const okType = activePosFilter === 'ALL' || (activePosFilter === 'FAV' ? (tr.classList.contains('fav-watch-row') || isFavSym(tr.dataset.sym)) : tr.dataset.type === activePosFilter);
    const activePie = window._activePieId != null ? (window.lastBrokerPies || []).find(p => p.id === window._activePieId) : null;
    const pieSyms = activePie ? new Set((activePie.slices || []).map(s => String(s.symbol || '').toUpperCase())) : null;
    const okPie = !pieSyms || tr.classList.contains('pie-slice-row') || pieSyms.has(String(tr.dataset.sym || '').replace(/^[^A-Z0-9]+/i, '').toUpperCase());
    const okSym = (!q || (tr.dataset.sym || '').includes(q)) && okPie;
    return okType && okSym;
  });

  const matchSet = new Set(matched);
  let shown = 0;
  allDisplayRows.forEach(tr => {
    if (!matchSet.has(tr)) {
      tr.style.display = 'none';
    } else if (!posExpanded && shown >= POS_PAGE_LIMIT) {
      tr.style.display = 'none';
      shown++;
    } else {
      tr.style.display = '';
      shown++;
    }
  });

  const moreWrap = document.getElementById('pos-more-wrap');
  const moreBtn = document.getElementById('pos-more-btn');
  if (moreWrap && moreBtn) {
    if (matched.length > POS_PAGE_LIMIT) {
      moreWrap.style.display = 'block';
      moreBtn.textContent = posExpanded
        ? 'Show fewer positions ▴'
        : 'Show all ' + matched.length + ' positions ▾';
    } else {
      moreWrap.style.display = 'none';
    }
  }
}

async function startDemoMode() {
  localStorage.removeItem('demo_portfolio_name'); localStorage.removeItem('demo_snapshot'); sessionStorage.removeItem('ui_view');
  const btn = document.getElementById('demo-launch-btn');
  const err = document.getElementById('auth-err');
  if (btn) { btn.disabled = true; btn.textContent = 'Preparing Live Demo Sandbox...'; }
  if (err) err.textContent = '';
  try {
    const res = await fetch('/portfolio/api/auth/demo', { method: 'POST' });
    if (!res.ok) {
      if (err) err.textContent = await res.text();
      return;
    }
    sessionStorage.setItem('onboarding_pending', '1'); window._setupPrompted = false;
    window.location.replace('/portfolio');
  } finally {
    if (btn) { btn.disabled = false; btn.textContent = 'Try Live Demo (No Sign-Up Needed)'; }
  }
}

window.demoHasSample = false;
async function toggleDemoSampleData() {
  const b = document.getElementById('demo-sample-btn'); if (b) b.disabled = true;
  await fetch(window.demoHasSample ? '/portfolio/api/auth/demo/clear' : '/portfolio/api/auth/demo/reset', { method: 'POST' });
  await load(); if (b) b.disabled = false;
}

async function exitDemoToRegister() {
  try {
    const allPos = Object.values(holdingsMap || {});
    const manual = allPos.filter(h => !h.is_demo_sample);
    const sample = allPos.filter(h => Boolean(h.is_demo_sample));
    const dName = localStorage.getItem('demo_portfolio_name') || document.getElementById('app-top-title')?.textContent?.trim() || 'Demo Portfolio';
    localStorage.setItem('demo_snapshot', JSON.stringify({ name: dName, manual, sample }));
  } catch (_) {}
  await fetch('/portfolio/api/auth/logout', { method: 'POST' });
  try { ['ui_detail','ui_user_menu','ui_user_pane','ui_view'].forEach(k => sessionStorage.removeItem(k)); } catch (_) {}
  localStorage.setItem('prefer_register_tab', '1');
  location.reload();
}

(async function syncDemoUi() {
  try {
    const res = await fetch('/portfolio/api/auth/me');
    if (res.ok) {
      const u = await res.json();
      const isDemo = u && u.provider === 'demo';
      const db = document.getElementById('demo-banner');
      const cpv = document.getElementById('create-portfolio-view');
      const onStep1 = cpv && cpv.style.display !== 'none';
      if (typeof updatePsToggleBtn === 'function' && document.getElementById('marketplace-view')?.style.display !== 'block') updatePsToggleBtn(onStep1);
      if (db) db.style.display = 'none';
      const cBtn = document.getElementById('csv-open-btn');
      if (cBtn) cBtn.style.display = isDemo ? 'none' : '';
      document.documentElement.classList.toggle('demo-mode', isDemo);
      const mcBtn = document.getElementById('mob-csv-btn');
      if (mcBtn) { mcBtn.style.removeProperty('display'); mcBtn.disabled = false; mcBtn.style.opacity = isDemo ? '0.45' : '1'; mcBtn.style.cursor = isDemo ? 'not-allowed' : 'pointer'; mcBtn.textContent = isDemo ? '↑ Import CSV & up to 3 portfolios (Registered Users) — Register →' : '↑ Import CSV (Trading 212 / Broker)'; }
      const cMenu = null;
      if (cMenu) {
        cMenu.style.display = 'flex';
        if (isDemo) {
          cMenu.style.opacity = '0.45';
          cMenu.style.color = '#cbd5e1';
          cMenu.style.borderStyle = 'dashed';
          cMenu.textContent = 'Import CSV (Register)';
          cMenu.disabled = true; cMenu.style.cursor = 'not-allowed';
        }
      const oCard = document.getElementById('onb-csv-card');
      const oBtn = document.getElementById('onb-csv-btn');
      if (oCard && oBtn && isDemo) {
        oCard.style.opacity = '0.48';
        oCard.style.borderStyle = 'dashed';
        oBtn.style.background = '#1e293b';
        oBtn.style.color = '#94a3b8';
        oBtn.style.border = '1px dashed #475569';
        oBtn.textContent = 'Register to Import CSV →';
        oBtn.onclick = () => exitDemoToRegister();
      }
      }
    } else if (localStorage.getItem('prefer_register_tab') === '1') {
      localStorage.removeItem('prefer_register_tab');
      const regTab = document.getElementById('tab-reg');
      if (regTab) regTab.click();
    }
  } catch (_) {}
})();

if (typeof syncFavoritesFromServer === 'function') setTimeout(syncFavoritesFromServer, 250);

function escH(s) {
  return String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function fmtUtcSpan(st, en) {
  if (!st || !en) return '';
  const f = t => new Date(t * 1000).toISOString().slice(11, 16);
  return f(st) + ' – ' + f(en) + ' UTC';
}

function closeInstrumentInfo() {
  const bg = document.getElementById('inst-info-bg');
  if (bg) bg.style.display = 'none';
  document.body.style.overflow = '';
}

async function openInstrumentInfo() {
  const sym = activeHolding && activeHolding.symbol;
  if (!sym) return;
  const bg = document.getElementById('inst-info-bg');
  const titleEl = document.getElementById('ii-title');
  const badgeEl = document.getElementById('ii-badge');
  const subEl = document.getElementById('ii-sub');
  const bodyEl = document.getElementById('ii-body');
  if (!bg || !bodyEl) return;

  const cleanSym = String(sym).replace(/^[^A-Z0-9]+/i, '');
  titleEl.textContent = activeHolding.name || cleanSym;
  if (badgeEl) badgeEl.textContent = activeHolding.asset_type || '';
  subEl.textContent = cleanSym;
  bodyEl.innerHTML = '<div style="padding:2rem;text-align:center;color:#94a3b8;font-size:0.86rem">Loading market specifications…</div>';
  bg.style.display = 'flex';
  document.body.style.overflow = 'hidden';

  try {
    const base = (typeof API === 'string' && API) ? API : '/portfolio/api';
    const url = base + '/instrument?symbol=' + encodeURIComponent(sym) + '&asset_type=' + encodeURIComponent(activeHolding.asset_type || '');
    const res = await fetch(url);
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const d = await res.json();

    const cleanApiSym = window.cleanDisplaySymbol(d.symbol || sym);
    titleEl.textContent = window.cleanInstrumentText(d.title || activeHolding.name || cleanApiSym, d.symbol || sym);
    if (badgeEl) badgeEl.textContent = d.asset_type || activeHolding.asset_type || '';
    subEl.textContent = [cleanApiSym, d.exchange, d.currency].filter(Boolean).join(' · ');

    let html = '';

    if (d.about) {
      html += '<div class="ii-sec"><div class="ii-sec-lbl">Overview</div><p class="ii-about">' + escH(window.cleanInstrumentText(d.about, d.symbol || sym)) + '</p></div>';
    }

    if (Array.isArray(d.essentials) && d.essentials.length) {
      html += '<div class="ii-sec"><div class="ii-sec-lbl">Market & Trading Specifications</div><div class="ii-spec-grid">'
        + d.essentials.map(row => '<div class="ii-spec-item"><span class="ii-spec-k">' + escH(row.label) + '</span><span class="ii-spec-v">' + escH(String(row.value || '').replace(/\s*\|\s*/g, '\n')) + '</span></div>').join('')
        + '</div></div>';
    }

    const validReturns = Array.isArray(d.returns) ? d.returns.filter(r => r.pct != null && !isNaN(Number(r.pct))) : [];
    if (validReturns.length) {
      html += '<div class="ii-sec"><div class="ii-sec-lbl">Historical Performance</div><div class="ii-perf-grid">'
        + validReturns.map(r => {
            const val = Number(r.pct);
            const col = val >= 0 ? '#10b981' : '#ef4444';
            const sign = val >= 0 ? '+' : '';
            return '<div class="ii-perf-cell"><div class="ii-perf-lbl">' + escH(r.label) + '</div>'
              + '<div class="ii-perf-val" style="color:' + col + '">' + sign + val.toFixed(2) + '%</div></div>';
          }).join('')
        + '</div></div>';
    }

    if (Array.isArray(d.periods) && d.periods.length && d.asset_type !== 'Crypto') {
      const validPeriods = d.periods.filter(p => p.start_ts && p.end_ts && (p.end_ts - p.start_ts) >= 60);
      const sessHtml = validPeriods.map(p => {
        const lbl = (d.asset_type === 'Forex' && validPeriods.length === 1) ? '24/5 Interbank Session' : p.label;
        return '<div class="ii-sess-pill"><strong>' + escH(lbl) + '</strong><span>' + escH(fmtUtcSpan(p.start_ts, p.end_ts)) + '</span></div>';
      }).join('');
      if (sessHtml) {
        html += '<div class="ii-sec"><div class="ii-sec-lbl">Trading Sessions</div><div class="ii-sess-list">' + sessHtml + '</div></div>';
      }
    }

    bodyEl.innerHTML = html || '<div style="padding:1rem;color:#94a3b8;font-size:0.85rem">No additional specifications available.</div>';
  } catch (e) {
    bodyEl.innerHTML = '<div style="padding:1rem;color:#ef4444;font-size:0.85rem">Could not load specifications: ' + escH(e.message || String(e)) + '</div>';
  }
}

async function toggleCashTransferDst() {
  const t = document.getElementById('cash-type'), dst = document.getElementById('cash-dst');
  if (!t || !dst) return;
  if (t.value !== 'TRANSFER') { dst.style.display = 'none'; return; }
  dst.style.display = 'block';
  const r = await fetch('/portfolio/api/portfolios');
  if (!r.ok) return;
  const d = await r.json();
  const all = Array.isArray(d) ? d : (d.portfolios || []);
  const selVal = (document.getElementById('portfolio-select') || {}).value;
  const curId = Number(window.activePortfolioId || selVal || (all.length ? all.at(0).id : 0));
  const list = all.filter(p => Number(p.id) !== curId && p.mode !== 'broker_sync');
  dst.innerHTML = list.length
    ? list.map(p => '<option value="' + p.id + '">To: ' + escH(p.name) + '</option>').join('')
    : '<option value="">Create a 2nd portfolio first</option>';
}
async function openCashModal() {
  trackPageView('Cash Ledger');
  const bg = document.getElementById('cash-bg');
  if (!bg) return;
  bg.style.display = 'flex';
  if (!window.lastCashSummary || !window.lastCashSummary.totAcct) await load();
  const dInp = document.getElementById('cash-date');
  if (dInp && !dInp.value) dInp.value = new Date().toISOString().slice(0, 10);
  const demo = isDemoUser(), dn = document.getElementById('cash-demo-note'), sb = document.querySelector('#cash-box .cash-submit');
  if (dn) dn.style.display = demo ? 'block' : 'none';
  if (sb) { sb.disabled = demo; sb.style.opacity = demo ? '0.55' : '1'; sb.style.cursor = demo ? 'not-allowed' : 'pointer'; }
  const isSecondary = Array.isArray(window.userPortfolios) && window.userPortfolios.length > 1 && Number(window.activePortfolioId) !== Number(window.userPortfolios[0].id);
  const ctSel = document.getElementById('cash-type');
  if (ctSel) {
    Array.from(ctSel.options).forEach(opt => { opt.disabled = false; });
    if (isSecondary) ctSel.value = 'TRANSFER';
  }
  await toggleCashTransferDst();
  syncCashModalCards();
  await loadCashEntries();
}
function closeCashModal() {
  const bg = document.getElementById('cash-bg');
  if (bg) bg.style.display = 'none';
}
function syncCashModalCards() {
  const s = window.lastCashSummary || { cashBal: 0, netDep: 0, totAcct: 0, twrPct: 0, ccyCode: 'USD' };
  const setT = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
  setT('cash-bal', fmt(s.cashBal) + ' ' + s.ccyCode);
  setT('cash-dep', fmt(s.netDep) + ' ' + s.ccyCode);
  setT('cash-tot', fmt(s.totAcct) + ' ' + s.ccyCode);
  const twrEl = document.getElementById('cash-twr');
  if (twrEl) {
    twrEl.textContent = (s.twrPct >= 0 ? '+' : '-') + fmt(Math.abs(s.twrPct)) + '%';
    twrEl.style.color = s.twrPct >= 0 ? '#10b981' : '#ef4444';
  }
}
async function loadCashEntries() {
  const tb = document.getElementById('cash-rows');
  if (!tb) return;
  const pid = window.activePortfolioId ? ('?portfolio_id=' + encodeURIComponent(window.activePortfolioId)) : '';
  const r = await fetch('/portfolio/api/cash' + pid);
  if (!r.ok) return;
  const d = await r.json();
  const list = d.entries || [];
  if (d.cash_balance != null && Number(d.total_account_value || 0) > 0) {
    window.lastCashSummary = {
      cashBal: Number(d.cash_balance || 0),
      netDep: Number(d.net_deposits || 0),
      totAcct: Number(d.total_account_value || 0),
      twrPct: Number(d.twr_pct || 0),
      ccyCode: d.currency || (window.lastCashSummary || {}).ccyCode || 'USD'
    };
  } else if (list.length > 0 && window.lastCashSummary && Number(window.lastCashSummary.netDep || 0) === 0) {
    const fxR = Number(window.lastEurUsdRate || 1.08);
    const dispCcy = window.lastCashSummary.ccyCode || 'USD';
    let netUsd = 0;
    list.forEach(e => {
      const a = Math.abs(Number(e.amount || 0));
      const u = e.currency === 'EUR' ? a * fxR : a;
      if (e.entry_type === 'DEPOSIT') netUsd += u;
      else if (e.entry_type === 'WITHDRAWAL') netUsd -= u;
    });
    window.lastCashSummary.netDep = dispCcy === 'EUR' ? (netUsd / fxR) : netUsd;
  }
  syncCashModalCards();
  if (!list.length) {
    tb.innerHTML = '<tr><td colspan="5" style="padding:0.85rem;color:#94a3b8;text-align:center">No cash deposits or withdrawals logged yet.</td></tr>';
    return;
  }
  tb.innerHTML = list.map(e => {
    const dt = new Date(Number(e.occurred_at) * 1000).toLocaleDateString();
    const isPlus = e.entry_type === 'DEPOSIT' || e.entry_type === 'DIVIDEND' || e.entry_type === 'TRANSFER_IN';
    const col = isPlus ? '#10b981' : '#ef4444';
    return '<tr>'
      + '<td>' + escH(dt) + '</td>'
      + '<td style="font-weight:700">' + escH(e.entry_type) + '</td>'
      + '<td style="font-weight:700;color:' + col + '">' + (isPlus ? '+' : '-') + fmt(Math.abs(Number(e.amount || 0))) + ' ' + escH(e.currency) + '</td>'
      + '<td style="opacity:0.86">' + escH((e.note || '—').replace(/^Reversal #(\d+) \((.*)\)$/, 'Rev #$1 · $2').replace(/\s*\[DIV:[^\]]+\]/g, '')) + (String(e.note || '').includes('FX fee') ? ' <span style="display:inline-block;margin-left:0.3rem;padding:1px 6px;border-radius:4px;font-size:0.68rem;font-weight:700;background:rgba(2,132,199,0.14);color:#0284c7">FX Fee Transparency</span>' : '') + '</td>'
      + '<td style="text-align:right">' + ((isDemoUser() || String(e.note || '') === 'Demo Initial Capital' || window.activePortfolioReadOnly || String(e.note || '').startsWith('T212')) ? '<span style="font-size:0.72rem;opacity:0.65">Synced</span>' : (String(e.note || '').startsWith('Reversal #') ? '<span style="font-size:0.72rem;opacity:0.65">Reversed</span>' : '<button type="button" class="cash-del" data-rev="0" onclick="reverseCashEntry(this,' + e.id + ')">Reverse</button>')) + '</td>'
      + '</tr>';
  }).join('');
}
async function submitCashEntry(ev) {
  if (ev && typeof ev.preventDefault === 'function') ev.preventDefault();
  const errEl = document.getElementById('cash-err');
  if (errEl) errEl.textContent = '';
  const entry_type = document.getElementById('cash-type').value;
  const amount = document.getElementById('cash-amt').value.trim();
  const numAmt = Number(amount);
  if (!amount || amount.startsWith('+') || !Number.isFinite(numAmt) || numAmt <= 0) {
    if (errEl) errEl.textContent = 'Enter a valid positive number (no + or - sign).';
    return;
  }
  const currency = document.getElementById('cash-ccy').value;
  const sCcy = (window.lastCashSummary || {}).ccyCode || 'USD';
  const fxR = Number(window.lastEurUsdRate || 1.08);
  const availCash = Number((window.lastCashSummary || {}).cashBal || 0);
  const reqInDispCcy = (currency === sCcy) ? numAmt : (currency === 'EUR' && sCcy === 'USD' ? numAmt * fxR : numAmt / fxR);
  if ((entry_type === 'WITHDRAWAL' || entry_type === 'TRANSFER') && reqInDispCcy > availCash + 0.02) {
    if (errEl) errEl.textContent = 'Insufficient uninvested cash balance (' + availCash.toFixed(2) + ' ' + sCcy + ' available).';
    return;
  }
  const subBtn = document.querySelector('#cash-box .cash-submit');
  if (subBtn && subBtn.dataset.armed !== '1') {
    subBtn.dataset.armed = '1';
    subBtn.textContent = entry_type === 'TRANSFER' ? 'Confirm Transfer?' : (entry_type === 'DEPOSIT' ? 'Confirm Deposit?' : 'Confirm ' + entry_type + '?');
    clearTimeout(subBtn._armTmr);
    subBtn._armTmr = setTimeout(() => { subBtn.dataset.armed = ''; subBtn.textContent = 'Add Entry'; }, 4000);
    return;
  }
  if (subBtn) { subBtn.dataset.armed = ''; clearTimeout(subBtn._armTmr); subBtn.textContent = 'Add Entry'; }
  const note = document.getElementById('cash-note').value.trim();
  const dStr = document.getElementById('cash-date').value;
  const occurred_at = dStr ? Math.floor(new Date(dStr + 'T12:00:00Z').getTime() / 1000) : null;
  const r = await fetch('/portfolio/api/cash', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ portfolio_id: window.activePortfolioId || null, target_portfolio_id: Number((document.getElementById('cash-dst') || {}).value) || null, entry_type, amount, currency, note, occurred_at })
  });
  if (!r.ok) {
    if (errEl) { errEl.style.color = '#dc2626'; errEl.textContent = await r.text(); }
    return;
  }
  document.getElementById('cash-amt').value = '';
  document.getElementById('cash-note').value = '';
  await load();
  syncCashModalCards();
  await loadCashEntries();
  if (errEl) { errEl.style.color = '#10b981'; errEl.textContent = 'Entry added.'; setTimeout(() => { if (errEl.textContent === 'Entry added.') errEl.textContent = ''; }, 2500); }
}
async function reverseCashEntry(btn, id) {
  if (btn && btn.dataset.rev !== '1') {
    btn.dataset.rev = '1';
    btn.textContent = 'Confirm?';
    setTimeout(() => { if (btn && btn.dataset.rev === '1') { btn.dataset.rev = '0'; btn.textContent = 'Reverse'; } }, 3000);
    return;
  }
  const errEl = document.getElementById('cash-err');
  const r = await fetch('/portfolio/api/cash/' + id + '/reverse', { method: 'POST' });
  if (r.ok) {
    await load();
    syncCashModalCards();
    await loadCashEntries();
    if (errEl) { errEl.style.color = '#10b981'; errEl.textContent = 'Reversal recorded.'; setTimeout(() => { if (errEl.textContent === 'Reversal recorded.') errEl.textContent = ''; }, 2500); }
  } else if (errEl) {
    errEl.style.color = '#dc2626';
    errEl.textContent = await r.text();
  }
}

window.curMarketHubTab = 'div';
function openOnboardingPage(isDemo) {
  resetAllTopViews();
  sessionStorage.setItem('onboarding_pending', '1');
  const tb = document.getElementById('app-top-bar'); if (tb) tb.style.display = 'none';
  const ob = document.getElementById('onboarding-view');
  const hub = document.getElementById('create-portfolio-view');
  const dash = document.getElementById('dashboard-main');
  if (!ob) return;
  ob.style.display = 'block';
  if (hub) hub.style.display = 'none';
  if (dash) dash.style.display = 'none';
  document.getElementById('onb-heading').textContent = isDemo ? 'Set Up Live Demo Sandbox' : 'Set Up Your Portfolio';
  document.getElementById('onb-pf-name').value = isDemo ? 'Demo Portfolio' : 'My Portfolio';
  const csvOpt = document.getElementById('onb-opt-csv');
  const csvInp = csvOpt && csvOpt.querySelector('input');
  if (csvInp) { csvInp.disabled = isDemo; csvOpt.style.opacity = isDemo ? '0.5' : '1'; }
  document.getElementById('onb-csv-lbl').textContent = isDemo ? 'Import Broker CSV (Registered Users Only)' : 'Import Broker CSV (Trading 212 / IBKR / Generic)';
  ob.style.display = 'block';
  const h = document.getElementById('nav-hub-tab'), t = document.getElementById('nav-trk-tab');
  if (h) h.classList.remove('active');
  if (t) t.classList.remove('active');
}
async function submitOnboardingSetup() {
  const name = (document.getElementById('onb-pf-name').value || '').trim() || 'My Portfolio';
  const choice = (document.querySelector('input[name="onb-src"]:checked') || {}).value || 'sample';
  const btn = document.getElementById('onb-submit-btn');
  if (btn) { btn.disabled = true; btn.textContent = 'Setting up...'; }
  try {
    if (isDemoUser()) {
      localStorage.setItem('demo_portfolio_name', name);
    } else {
      const lr = await fetch('/portfolio/api/portfolios');
      const existing = lr.ok ? ((await lr.json()) || []) : [];
      if (existing.length > 0) {
        window.activePortfolioId = existing[0].id;
        localStorage.setItem('active_portfolio_id', String(existing[0].id));
        await fetch('/portfolio/api/portfolios/' + existing[0].id, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name }) }).catch(() => {});
      } else {
        const r = await fetch('/portfolio/api/portfolios', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name }) });
        if (r.ok) { const p = await r.json(); if (p && p.id) { window.activePortfolioId = p.id; localStorage.setItem('active_portfolio_id', String(p.id)); } }
      }
      await syncPortfolios(true);
    }
    sessionStorage.removeItem('onboarding_pending');
    const tb = document.getElementById('app-top-bar'); if (tb) tb.style.display = 'flex';
    document.getElementById('onboarding-view').style.display = 'none';
    closeCreatePortfolioPage();
    if (choice === 'sample') {
      await fetch('/portfolio/api/auth/demo/reset', { method: 'POST' });
    }
    await load();
    if (choice === 'csv' && !isDemoUser()) openCsvModal();
    if (choice === 'manual') {
      if (isDemoUser()) {
        await fetch('/portfolio/api/auth/demo/clear', { method: 'POST' });
        await load();
      } else {
        const pr = await fetch('/portfolio/api/portfolio' + (window.activePortfolioId ? ('?portfolio_id=' + window.activePortfolioId) : ''));
        if (pr.ok) {
          const pd = await pr.json();
          if (Number(pd.cash_balance || 0) === 0 && Number(pd.net_deposits || 0) === 0 && (!pd.holdings || pd.holdings.length === 0)) {
            await fetch('/portfolio/api/cash', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ portfolio_id: window.activePortfolioId, entry_type: 'DEPOSIT', amount: '50000', currency: 'USD', note: 'Starter Virtual Balance' }) });
            await load();
          }
        }
      }
      const s = document.getElementById('symbol') || document.getElementById('sym-search'); if (s) s.focus();
    }
  } finally {
    if (btn) { btn.disabled = false; btn.textContent = 'Continue to Tracker →'; }
  }
}

async function sendEmailVerifyCode() {
  const msg = document.getElementById('acct-verify-msg');
  const btn = document.getElementById('acct-send-code-btn');
  if (msg) msg.textContent = '';
  if (btn) { btn.disabled = true; btn.textContent = 'Sending...'; }
  try {
    const r = await fetch('/portfolio/api/account/email/send-code', { method: 'POST' });
    if (!r.ok) {
      if (msg) { msg.style.color = '#ef4444'; msg.textContent = await r.text(); }
      return;
    }
    if (msg) { msg.style.color = '#3b82f6'; msg.textContent = 'Verification code sent (valid 10 min).'; }
  } finally {
    if (btn) { btn.disabled = false; btn.textContent = 'Send 6-Digit Code'; }
  }
}
async function submitEmailVerifyCode() {
  const msg = document.getElementById('acct-verify-msg');
  const code = (document.getElementById('acct-verify-inp')?.value || '').trim();
  if (code.length !== 6) { if (msg) { msg.style.color = '#ef4444'; msg.textContent = 'Enter the 6-digit code.'; } return; }
  const r = await fetch('/portfolio/api/account/email/verify', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ code }),
  });
  if (!r.ok) {
    if (msg) { msg.style.color = '#ef4444'; msg.textContent = await r.text(); }
    return;
  }
  if (msg) { msg.style.color = '#10b981'; msg.textContent = 'Email verified.'; }
  await loadAccountSummary();
}

async function checkWeeklySwapBanner() {
  try {
    let el = document.getElementById('weekly-swap-warn-banner');
    const authScr = document.getElementById('auth-screen');
    if ((authScr && authScr.style.display !== 'none') || isDemoUser() || sessionStorage.getItem('dismiss_swap_banner') === '1') {
      if (el) el.remove();
      return;
    }
    const r = await fetch('/portfolio/api/swap-status');
    if (!r.ok) return;
    const st = await r.json();
    if (Number(st.count || 0) > 0 && st.needs_weekly_update) {
      if (!el) {
        el = document.createElement('div');
        el.id = 'weekly-swap-warn-banner';
        el.className = 'swap-warn-bar';
        const host = document.querySelector('.container') || document.body;
        host.insertBefore(el, host.firstChild);
      }
      el.innerHTML = '<div style="display:flex;align-items:center;gap:0.55rem;flex:1;min-width:200px"><span style="width:7px;height:7px;border-radius:50%;background:#0284c7;flex-shrink:0"></span><span>Weekly XTB Swap Points Table update due (Friday 00:00 cycle) — upload the new PDF to keep swap rates exact.</span></div>' +
        '<div style="display:flex;align-items:center;gap:0.4rem;flex-shrink:0">' +
          '<button type="button" class="swap-warn-btn" onclick="sessionStorage.setItem(\'dismiss_swap_banner\',\'1\');document.getElementById(\'weekly-swap-warn-banner\')?.remove();openAccountSettingsPage()">Upload XTB PDF</button>' +
          '<button type="button" class="swap-warn-x" aria-label="Dismiss" onclick="sessionStorage.setItem(\'dismiss_swap_banner\',\'1\');document.getElementById(\'weekly-swap-warn-banner\')?.remove()">✕</button>' +
        '</div>';
    } else if (el) {
      el.remove();
    }
  } catch (_) {}
}

async function loadAdminApiKeys() {
  const card = document.getElementById('acct-admin-card');
  if (!card) return;
  const r = await fetch('/portfolio/api/admin/api-keys');
  if (!r.ok) { card.style.display = 'none'; return; }
  const d = await r.json();
  card.style.display = 'flex';
  const fmt = (st) => st && st.configured ? (st.masked + (st.source === 'env' ? ' (.env)' : ' (Saved)')) : 'Not configured';
  document.getElementById('adm-fh-st').textContent = fmt(d.finnhub);
  document.getElementById('adm-fmp-st').textContent = fmt(d.fmp);
  document.getElementById('adm-eo-st').textContent = fmt(d.eodhd);
  const setSt = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = fmt(v); };
  setSt('adm-gcid-st', d.google_client_id);
  setSt('adm-gsec-st', d.google_client_secret);
  setSt('adm-acid-st', d.apple_client_id);
  setSt('adm-atid-st', d.apple_team_id);
  setSt('adm-akid-st', d.apple_key_id);
  setSt('adm-apem-st', d.apple_private_key);
  const swapCard = document.getElementById('acct-swap-card');
  if (swapCard) { swapCard.dataset.allowed = '1'; swapCard.style.display = 'flex'; }
  await refreshSwapStatusBadge();
    await checkWeeklySwapBanner();
}
function handleSwapDrop(ev) {
  ev.preventDefault();
  const bar = document.querySelector('.swap-file-bar');
  if (bar) bar.classList.remove('dragover');
  const inp = document.getElementById('adm-swap-file');
  if (inp && ev.dataTransfer && ev.dataTransfer.files && ev.dataTransfer.files.length) {
    inp.files = ev.dataTransfer.files;
    onSwapFilePicked(inp);
  }
}
function onSwapFilePicked(inp) {
  const fnEl = document.getElementById('adm-swap-fname');
  const bar = document.querySelector('.swap-file-bar');
  const msg = document.getElementById('adm-swap-msg');
  if (msg) msg.textContent = '';
  const f = inp && inp.files && inp.files[0];
  if (bar) bar.classList.toggle('has-file', Boolean(f));
  if (fnEl) {
    fnEl.textContent = f ? (f.name + ' (' + (f.size / 1024).toFixed(1) + ' KB)') : 'No file selected (.pdf, .csv, .txt)';
  }
}
async function refreshSwapStatusBadge() {
  const el = document.getElementById('adm-swap-st');
  if (!el) return;
  try {
    const sr = await fetch('/portfolio/api/swap-status');
    if (!sr.ok) return;
    const st = await sr.json();
    if (st.count <= 0) {
      el.style.color = '#f59e0b';
      el.style.borderColor = 'rgba(245,158,11,0.45)';
      el.textContent = 'Not uploaded · Using live market estimates';
    } else if (st.needs_weekly_update) {
      el.style.color = '#f59e0b';
      el.style.borderColor = 'rgba(245,158,11,0.45)';
      el.textContent = 'Weekly Update Due (' + st.age_days + 'd old · ' + st.count + ' pairs)';
    } else {
      const dtTxt = st.last_updated ? new Date(st.last_updated * 1000).toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }) : '';
      el.style.color = '#10b981';
      el.style.borderColor = 'rgba(16,185,129,0.45)';
      el.textContent = 'Active · ' + st.count + ' pairs' + (dtTxt ? ' (' + dtTxt + ')' : '');
    }
  } catch (_) {}
}
async function clearWeeklySwaps() {
  const msg = document.getElementById('adm-swap-msg');
  const btn = document.getElementById('adm-swap-clr-btn');
  if (btn) btn.disabled = true;
  try {
    const r = await fetch('/portfolio/api/swap-clear', { method: 'POST' });
    if (r.ok) {
      window.instSpecCache = {};
      window.fxSwapCache = {};
      if (msg) { msg.style.color = '#3b82f6'; msg.textContent = 'Cleared broker overrides — reverted to live market swap rates.'; }
      await refreshSwapStatusBadge();
    await checkWeeklySwapBanner();
    }
  } finally {
    if (btn) btn.disabled = false;
  }
}
async function uploadWeeklySwapPdf() {
  const inp = document.getElementById('adm-swap-file');
  const msg = document.getElementById('adm-swap-msg');
  const btn = document.getElementById('adm-swap-btn');
  if (!inp || !inp.files || !inp.files[0]) {
    if (msg) { msg.style.color = '#f59e0b'; msg.textContent = 'Click "Choose XTB PDF..." to select your Swap Points Table PDF first.'; }
    return;
  }
  const file = inp.files[0];
  if (btn) { btn.disabled = true; btn.textContent = 'Importing PDF...'; }
  if (msg) msg.textContent = '';
  try {
    const dataUrl = await new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsDataURL(file); });
    const r = await fetch('/portfolio/api/swap-import', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ pdf_base64: dataUrl })
    });
    if (!r.ok) {
      if (msg) { msg.style.color = '#ef4444'; msg.textContent = await r.text(); }
      return;
    }
    const d = await r.json();
    window.instSpecCache = {};
    window.fxSwapCache = {};
    if (msg) { msg.style.color = '#10b981'; msg.textContent = 'Applied ' + d.imported + ' swap rates from ' + file.name + '!'; }
    inp.value = '';
    onSwapFilePicked(inp);
    await refreshSwapStatusBadge();
    await checkWeeklySwapBanner();
  } finally {
    if (btn) btn.disabled = false;
    btn.textContent = 'Upload & Apply Swaps';
  }
}
async function saveAdminApiKeys() {
  const msg = document.getElementById('adm-keys-msg');
  const btn = document.getElementById('adm-keys-save-btn');
  if (msg) msg.textContent = '';
  if (btn) { btn.disabled = true; btn.textContent = 'Saving...'; }
  try {
    const gv = (id) => (document.getElementById(id)?.value || '').trim() || null;
    const body = {
      finnhub_api_key: gv('adm-fh-inp'),
      fmp_api_key: gv('adm-fmp-inp'),
      eodhd_api_key: gv('adm-eo-inp'),
      google_client_id: gv('adm-gcid-inp'),
      google_client_secret: gv('adm-gsec-inp'),
      apple_client_id: gv('adm-acid-inp'),
      apple_team_id: gv('adm-atid-inp'),
      apple_key_id: gv('adm-akid-inp'),
      apple_private_key: gv('adm-apem-inp'),
    };
    const r = await fetch('/portfolio/api/admin/api-keys', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    if (!r.ok) {
      if (msg) { msg.style.color = '#ef4444'; msg.textContent = await r.text(); }
      return;
    }
    ['adm-fh-inp', 'adm-fmp-inp', 'adm-eo-inp', 'adm-gcid-inp', 'adm-gsec-inp', 'adm-acid-inp', 'adm-atid-inp', 'adm-akid-inp', 'adm-apem-inp'].forEach(id => { const el = document.getElementById(id); if (el) el.value = ''; });
    if (msg) { msg.style.color = '#10b981'; msg.textContent = 'API keys saved and active immediately.'; }
    await loadAdminApiKeys();
  } finally {
    if (btn) { btn.disabled = false; btn.textContent = 'Save API Keys'; }
  }
}
async function clearAdminApiKeys() {
  const msg = document.getElementById('adm-keys-msg');
  await fetch('/portfolio/api/admin/api-keys', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ finnhub_api_key: '__CLEAR__', fmp_api_key: '__CLEAR__', eodhd_api_key: '__CLEAR__', google_client_id: '__CLEAR__', google_client_secret: '__CLEAR__', apple_client_id: '__CLEAR__', apple_team_id: '__CLEAR__', apple_key_id: '__CLEAR__', apple_private_key: '__CLEAR__' }),
  });
  if (msg) { msg.style.color = '#3b82f6'; msg.textContent = 'Reverted to .env defaults.'; }
  await loadAdminApiKeys();
}

let activeIntelTab = 'news';
function refreshActiveIntelTab() {
  if (activeIntelTab === 'news') loadNewsModal();
  else loadMarketIntel(activeIntelTab);
}
function switchIntelTab(tab) {
  activeIntelTab = tab;
  document.querySelectorAll('.intel-tab').forEach(b => {
    const on = b.dataset.tab === tab;
    b.style.background = on ? '#3b82f6' : '#1e293b';
    b.style.color = on ? '#fff' : '#cbd5e1';
    b.style.border = on ? 'none' : '1px solid #334155';
  });
  const nl = document.getElementById('news-modal-list'), il = document.getElementById('intel-modal-list');
  if (!nl || !il) return;
  if (tab === 'news') { nl.style.display = 'flex'; il.style.display = 'none'; loadNewsModal(); }
  else { nl.style.display = 'none'; il.style.display = 'flex'; loadMarketIntel(tab); }
}
window.instCalCache = {};
function parseNumUnit(str) {
  const m = String(str || '').match(/(-?\d+(?:\.\d+)?)\s*(%|K|M|B)?/i);
  return m ? { val: parseFloat(m[1]), unit: m[2] || '' } : null;
}
function buildCatalystMetricsGrid(e) {
  let forecastVal = '—', prevVal = '—', actualVal = 'Pending', deltaTxt = '—', deltaCol = '#94a3b8';
  if (typeof e.eps_est === 'number') {
    forecastVal = '$' + e.eps_est.toFixed(2);
    if (typeof e.eps_act === 'number') {
      actualVal = '$' + e.eps_act.toFixed(2);
      const diff = e.eps_act - e.eps_est;
      const pct = e.eps_est !== 0 ? ((diff / Math.abs(e.eps_est)) * 100) : 0;
      deltaTxt = (diff >= 0 ? '+' : '') + pct.toFixed(1) + '%';
      deltaCol = diff >= 0 ? '#10b981' : '#ef4444';
    }
  } else {
    const rawEst = String(e.consensus || '');
    const rawPrev = String(e.previous || '');
    prevVal = rawPrev.replace(/^Prev\s*/i, '') || '—';
    if (/^Act\s*/i.test(rawEst)) {
      actualVal = rawEst.replace(/^Act\s*/i, '');
      forecastVal = prevVal;
    } else {
      forecastVal = rawEst.replace(/^Est\s*/i, '') || '—';
    }
    const nBase = parseNumUnit(actualVal !== 'Pending' ? actualVal : forecastVal);
    const nPrev = parseNumUnit(prevVal);
    if (nBase && nPrev && nPrev.val !== 0) {
      const diff = nBase.val - nPrev.val;
      const pct = (diff / Math.abs(nPrev.val)) * 100;
      deltaTxt = (diff >= 0 ? '+' : '') + pct.toFixed(2) + '%';
      deltaCol = diff >= 0 ? '#10b981' : '#ef4444';
    }
  }
  return '<div style="display:grid;grid-template-columns:repeat(3,1fr);gap:0.45rem;margin-bottom:0.6rem">' +
    '<div class="tv-perf-cell" style="padding:0.55rem 0.5rem"><div style="font-size:0.66rem;text-transform:uppercase;opacity:0.7">Forecast</div><strong style="font-size:0.9rem;display:block;margin-top:0.15rem">' + escH(forecastVal) + '</strong></div>' +
    '<div class="tv-perf-cell" style="padding:0.55rem 0.5rem"><div style="font-size:0.66rem;text-transform:uppercase;opacity:0.7">Previous</div><strong style="font-size:0.9rem;display:block;margin-top:0.15rem">' + escH(prevVal) + '</strong></div>' +
    '<div class="tv-perf-cell" style="padding:0.55rem 0.5rem"><div style="font-size:0.66rem;text-transform:uppercase;opacity:0.7">' + (actualVal !== 'Pending' ? 'Actual / Δ%' : 'Est vs Prev') + '</div><strong style="font-size:0.9rem;display:block;margin-top:0.15rem;color:' + deltaCol + '">' + escH(actualVal !== 'Pending' ? (actualVal + ' (' + deltaTxt + ')') : deltaTxt) + '</strong></div>' +
  '</div>';
}
window.lastCatalystEvents = [];
function openCatalystSummary(idx) {
  const e = window.lastCatalystEvents[idx];
  if (!e || !sheetBox || !sheetBg) return;
  const dt = fmtCatalystDateTime(e.date, e.time_eet);
  const ccy = String(e.ccy || e.instrument || '').toUpperCase();
  const tLow = String(e.title || '').toLowerCase();
  let summary = 'Scheduled high-impact release tracked for ' + (e.instrument || ccy) + '. Market participants watch surprises relative to consensus for immediate repricing in rates, yields, and spot liquidity.';
  let reaction = 'Stronger-than-expected data typically supports ' + ccy + ' via higher front-end rate expectations; softer readings tend to weigh on ' + ccy + '.';
  if (tLow.includes('capital spending')) {
    summary = 'Measures quarterly annualized capital expenditure by Japanese non-financial corporations — a key gauge of business investment and GDP revision momentum in Japan.';
    reaction = 'Firm CapEx reinforces Bank of Japan (BoJ) wage-and-investment normalization expectations, supporting JPY; weaker spending cools tightening bets.';
  } else if (tLow.includes('ism manufacturing') || tLow.includes('s&p global manufacturing')) {
    summary = 'Tracks US factory activity, new orders, employment, and Prices Paid (a leading inflation sub-index). Readings above 50 indicate expansion; below 50 indicate contraction.';
    reaction = 'An upside surprise in headline PMI or Prices Paid lifts US Treasury yields and USD/JPY; a miss below forecast pressures the US dollar.';
  } else if (tLow.includes('ism services')) {
    summary = 'Covers the dominant US services sector (~75% of US GDP), focusing on business activity, new orders, and service-sector price pressures.';
    reaction = 'Resilient services growth reduces Fed rate-cut pricing and supports USD; a sharper slowdown weighs on US yields.';
  } else if (tLow.includes('non-farm payrolls') || tLow.includes('adp')) {
    summary = 'Measures monthly US private/non-farm job creation alongside the Unemployment Rate and Average Hourly Earnings — the primary labor-market input for Federal Reserve policy.';
    reaction = 'Hotter job growth or wage inflation sparks immediate USD volatility and higher yields; weak payrolls boost dovish Fed expectations.';
  } else if (tLow.includes('cpi') || tLow.includes('inflation') || tLow.includes('hicp')) {
    summary = 'Tracks headline and core consumer price inflation (YoY & MoM), directly driving central bank real-rate expectations and bond yield spreads.';
    reaction = 'Sticky or above-consensus Core CPI strengthens ' + ccy + '; softer disinflationary prints pressure ' + ccy + '.';
  } else if (tLow.includes('boj') || tLow.includes('bank of japan')) {
    summary = 'Bank of Japan Monetary Policy Statement, policy rate decision, and Governor Ueda press conference guiding yield-curve policy and rate normalization pace.';
    reaction = 'Any hawkish shift or rate-hike signal triggers sharp JPY appreciation (downward pressure on USD/JPY); dovish hold weakens JPY.';
  } else if (tLow.includes('fomc') || tLow.includes('fed')) {
    summary = 'Federal Reserve policy rate decision, FOMC statement, and Chair Powell press conference shaping the US rate path and global dollar liquidity.';
    reaction = 'Higher-for-longer rate guidance lifts US yields and USD; dovish guidance or faster cut projections weigh on USD.';
  } else if (tLow.includes('ecb') || tLow.includes('boe') || tLow.includes('snb') || tLow.includes('rba') || tLow.includes('bank of canada')) {
    summary = 'Central bank policy rate decision and forward guidance statement determining domestic interest-rate differentials.';
    reaction = 'Hawkish guidance or a rate hold above expectations supports ' + ccy + '; dovish cuts weaken ' + ccy + '.';
  } else if (tLow.includes('earnings')) {
    summary = 'Quarterly corporate financial results covering Diluted EPS, Revenue, operating margins, and forward management guidance.';
    reaction = 'An EPS & revenue beat paired with raised guidance typically drives post-market/next-session upside; a guide-down triggers multiple compression.';
  }
  sheetBox.innerHTML =
    '<div style="display:flex;justify-content:space-between;align-items:flex-start;gap:0.75rem;margin-bottom:0.65rem">' +
      '<div style="flex:1;min-width:0">' +
        '<div style="display:flex;align-items:center;gap:0.4rem;flex-wrap:wrap;margin-bottom:0.28rem">' +
          ccyPillHtml(ccy, e.impact) +
          '<span style="font-size:0.74rem;opacity:0.75">' + escH(dt.label) + '</span>' +
        '</div>' +
        '<strong style="display:block;font-size:0.98rem;line-height:1.35;word-break:break-word">' + escH(e.title || '') + '</strong>' +
      '</div>' +
      '<button type="button" class="del" style="width:auto;min-width:2rem;height:2rem;padding:0 0.55rem;background:#334155;color:#f8fafc;flex-shrink:0;margin:0" onclick="closeSheet()">✕</button>' +
    '</div>' +
    buildCatalystMetricsGrid(e) +
    '<div class="tv-perf-cell" style="text-align:left;padding:0.65rem 0.75rem;margin-bottom:0.55rem">' +
      '<div style="font-size:0.7rem;font-weight:700;text-transform:uppercase;opacity:0.7;margin-bottom:0.22rem">Event Summary</div>' +
      '<div style="font-size:0.82rem;line-height:1.45">' + escH(summary) + '</div>' +
    '</div>' +
    '<div class="tv-perf-cell" style="text-align:left;padding:0.65rem 0.75rem">' +
      '<div style="font-size:0.7rem;font-weight:700;text-transform:uppercase;opacity:0.7;margin-bottom:0.22rem">Market Impact (' + escH(e.instrument || ccy) + ')</div>' +
      '<div style="font-size:0.82rem;line-height:1.45">' + escH(reaction) + '</div>' +
    '</div>';
  sheetBg.classList.add('open');
}

function fmtCatalystDateTime(dtStr, timeEet) {
  if (!dtStr) return { label: '', isToday: false, passed: false };
  const now = new Date();
  const todayStr = now.getFullYear() + '-' + String(now.getMonth() + 1).padStart(2, '0') + '-' + String(now.getDate()).padStart(2, '0');
  const tom = new Date(now.getTime() + 86400000);
  const tomStr = tom.getFullYear() + '-' + String(tom.getMonth() + 1).padStart(2, '0') + '-' + String(tom.getDate()).padStart(2, '0');
  const tPart = timeEet ? (' · ' + timeEet + ' EET') : '';
  if (dtStr === todayStr) {
    let passed = false;
    if (timeEet && timeEet.includes(':')) {
      const [hh, mm] = timeEet.split(':').map(Number);
      const evMins = hh * 60 + mm;
      const nowMins = now.getHours() * 60 + now.getMinutes();
      passed = evMins <= nowMins;
    }
    return { label: 'Today' + tPart, isToday: true, passed };
  }
  if (dtStr === tomStr) return { label: 'Tomorrow' + tPart, isToday: false, passed: false };
  const dObj = new Date(dtStr + 'T12:00:00Z');
  const nice = isNaN(dObj) ? dtStr : dObj.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
  return { label: nice + tPart, isToday: false, passed: dtStr < todayStr };
}
function ccyPillHtml(ccy, imp) {
  const c = String(ccy || '').toUpperCase();
  const upImp = String(imp || '').toUpperCase();
  const dot = upImp === 'HIGH' ? '<span style="color:#d97706;margin-left:4px">●</span>' : (upImp === 'MED' || upImp === 'MEDIUM' ? '<span style="color:#0284c7;margin-left:4px">●</span>' : '');
  return `<span class="pill inst-ccy-pill" style="margin:0;padding:0.12rem 0.45rem;font-size:0.68rem;font-weight:700;letter-spacing:0.03em">${escH(c || 'EARN')}${dot}</span>`;
}

async function loadMarketIntel(tab) {
  const el = document.getElementById('intel-modal-list');
  if (!el) return;
  el.innerHTML = '<div style="padding:1rem;color:#94a3b8;text-align:left">Loading global market data...</div>';
  const syms = [...new Set(Object.values(holdingsMap || {}).map(h => (h.symbol || '').trim().toUpperCase()).filter(Boolean))].slice(0, 10).join(',');
  const r = await fetch('/portfolio/api/market-intel?symbols=' + encodeURIComponent(syms));
  if (!r.ok) { el.innerHTML = '<div style="padding:1rem;color:#ef4444;text-align:left">Unable to load market intelligence.</div>'; return; }
  const d = await r.json();
  el.innerHTML = '';
  const isLt = document.documentElement.classList.contains('light-theme');
  const rowBg = isLt ? '#ffffff' : '#1e293b';
  const rowBd = isLt ? '#cbd5e1' : '#334155';
  const fgCol = isLt ? '#0f172a' : '#f8fafc';
  const subCol = isLt ? '#475569' : '#94a3b8';

  if (tab === 'dividends') {
    const rows = d.dividends || [];
    if (!rows.length) { el.innerHTML = `<div style="padding:1rem;background:${rowBg};border:1px solid ${rowBd};border-radius:0.65rem;color:${subCol};text-align:left">No upcoming dividends found for your tickers (configure FMP or EODHD key in Admin Settings).</div>`; return; }
    rows.forEach(x => {
      const card = document.createElement('div');
      card.style.cssText = `padding:0.75rem 1rem;background:${rowBg};border:1px solid ${rowBd};border-radius:0.65rem;display:flex;justify-content:space-between;align-items:center;text-align:left;gap:0.75rem`;
      card.innerHTML = `<div><strong style="color:${fgCol};font-size:0.95rem">${escH(x.symbol || '')}</strong><div style="font-size:0.78rem;color:${subCol};margin-top:0.2rem">Ex-Dividend: <strong>${escH(x.date || '-')}</strong> · Payment: <strong>${escH(x.paymentDate || '-')}</strong></div></div><div style="color:#10b981;font-weight:800;font-size:0.95rem;white-space:nowrap">${escH(String(x.dividend ?? '-'))} ${escH(x.currency || '')}</div>`;
      el.appendChild(card);
    });
  } else if (tab === 'macro') {
    const rows = d.macro_events || [];
    if (!rows.length) { el.innerHTML = `<div style="padding:1rem;background:${rowBg};border:1px solid ${rowBd};border-radius:0.65rem;color:${subCol};text-align:left">Add positions to your portfolio to see targeted earnings and currency macro events.</div>`; return; }
    el.innerHTML = `<div style="background:${rowBg};border:1px solid ${rowBd};border-radius:0.65rem;overflow-x:auto"><table class="cash-tbl" style="width:100%;font-size:0.82rem;text-align:left"><thead><tr><th>Instrument</th><th>Catalyst / Release</th><th>Date</th><th style="text-align:right">Consensus / Impact</th></tr></thead><tbody>` +
      rows.map(x => {
        const hasEst = typeof x.eps_est === 'number';
        const hasAct = typeof x.eps_act === 'number';
        const rightTxt = hasEst
          ? (`EPS Est $${x.eps_est.toFixed(2)}` + (hasAct ? ` · Act $${x.eps_act.toFixed(2)}` : ''))
          : `<span style="color:${x.impact === 'HIGH' ? '#f59e0b' : '#38bdf8'};font-weight:700">${escH(x.category || '')} · ${escH(x.impact || '')}</span>`;
        return `<tr><td><strong>${escH(x.instrument || '')}</strong></td><td>${escH(x.title || '')}</td><td style="white-space:nowrap">${escH(x.date || '')}</td><td style="text-align:right;white-space:nowrap">${rightTxt}</td></tr>`;
      }).join('') + '</tbody></table></div>';
  } else if (tab === 'transcripts') {
    const rows = d.transcripts || [];
    if (!rows.length) { el.innerHTML = `<div style="padding:1rem;background:${rowBg};border:1px solid ${rowBd};border-radius:0.65rem;color:${subCol};text-align:left">No earnings call transcripts found for your held stocks (configure FMP key in Admin Settings).</div>`; return; }
    rows.forEach(x => {
      const card = document.createElement('div');
      card.style.cssText = `padding:0.8rem 1rem;background:${rowBg};border:1px solid ${rowBd};border-radius:0.65rem;text-align:left`;
      card.innerHTML = `<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:0.35rem"><strong style="color:${fgCol}">${escH(x.symbol || '')} — Q${escH(String(x.quarter ?? ''))} ${escH(String(x.year ?? ''))} Call</strong><span style="font-size:0.78rem;color:${subCol}">${escH(x.date || '')}</span></div><div style="font-size:0.84rem;color:${subCol};line-height:1.5">${escH(x.snippet || '')}...</div>`;
      el.appendChild(card);
    });
  }
}

let heroSlideIdx = 0;
function setHeroSlide(idx) {
  heroSlideIdx = ((idx % 5) + 5) % 5;
  const tr = document.getElementById('hero-slide-track');
  if (tr) tr.style.transform = 'translateX(-' + (heroSlideIdx * 100) + '%)';
  document.querySelectorAll('.hero-pill-btn').forEach(b => b.classList.toggle('active', Number(b.dataset.hslide) === heroSlideIdx));
  document.querySelectorAll('.hero-dot').forEach(d => {
    const on = Number(d.dataset.hdot) === heroSlideIdx;
    d.style.width = on ? '18px' : '7px';
    d.style.background = on ? '#0284c7' : 'rgba(148,163,184,0.4)';
  });
}
function stepHeroSlide(delta) { setHeroSlide(heroSlideIdx + delta); }
setInterval(() => {
  const scr = document.getElementById('auth-screen');
  if (!document.hidden && !window.heroHover && scr && scr.style.display !== 'none') stepHeroSlide(1);
}, 9500);

window.hubLoadedTs = 0;
const PULSE_BENCHMARKS = [
  { sym: '^GSPC', label: 'S&P 500', asset_type: 'Index', ccy: 'USD' },
  { sym: '^NDX', label: 'NASDAQ 100', asset_type: 'Index', ccy: 'USD' },
  { sym: '^GDAXI', label: 'DAX 40', asset_type: 'Index', ccy: 'EUR' },
  { sym: '^VIX', label: 'VIX Fear', asset_type: 'Index', ccy: 'USD' },
  { sym: '^TNX', label: 'US 10Y Yield', asset_type: 'Index', ccy: 'USD' },
  { sym: 'GC=F', label: 'Gold', asset_type: 'Index', ccy: 'USD' },
  { sym: 'EURUSD=X', label: 'EUR / USD', asset_type: 'Forex', ccy: 'USD' },
  { sym: 'BTC-USD', label: 'Bitcoin', asset_type: 'Crypto', ccy: 'USD' }
];
async function loadInvestorHub(force) {
  const pulseEl = document.getElementById('hub-pulse-grid');
  if (!pulseEl) return;
  const curHubPf = String(window.activePortfolioId || 'default');
  if (!force && window.hubLoadedPfId === curHubPf && (Date.now() - window.hubLoadedTs) < 300000) return;
  window.hubLoadedPfId = curHubPf;
  window.hubLoadedTs = Date.now();
  renderHubMoversAndExposure();
  Promise.all(PULSE_BENCHMARKS.map(async b => {
    try {
      const r = await fetch('/portfolio/api/history?symbol=' + encodeURIComponent(b.sym) + '&range=1mo');
      const d = r.ok ? await r.json() : null;
      const pts = (d && d.points) || [];
      const last = pts.length ? pts[pts.length - 1].close : null;
      const prev = pts.length > 1 ? pts[pts.length - 2].close : last;
      const chg = (last && prev && prev !== 0) ? ((last - prev) / prev) * 100 : 0;
      return { ...b, last, chg };
    } catch (_) { return { ...b, last: null, chg: 0 }; }
  })).then(items => {
    pulseEl.innerHTML = items.map(it => {
      const pxStr = it.last == null ? '—' : (it.sym === '^TNX' ? it.last.toFixed(2) + '%' : ((it.asset_type === 'Forex' ? it.last.toFixed(4) : it.last.toLocaleString(undefined, { maximumFractionDigits: 2 })) + ' ' + it.ccy));
      const cls = (it.sym === '^VIX' ? (it.last > 22 ? 'neg' : 'pos') : (it.chg >= 0 ? 'pos' : 'neg'));
      const sign = it.chg >= 0 ? '+' : '';
      return '<div class="pulse-tile" onclick="openHubInstrument(\'' + escH(it.sym) + '\',\'' + escH(it.label) + '\',\'' + escH(it.asset_type) + '\',\'' + escH(it.ccy) + '\',' + (it.last || 0) + ')"><div style="display:flex;justify-content:space-between;align-items:center;gap:0.25rem"><span style="font-size:0.82rem;font-weight:700">' + escH(it.label) + '</span><span class="' + cls + '" style="font-size:0.8rem;font-weight:700;font-variant-numeric:tabular-nums">' + sign + it.chg.toFixed(2) + '%</span></div><strong style="display:block;font-size:1.02rem;margin-top:0.28rem;font-variant-numeric:tabular-nums">' + escH(pxStr) + '</strong></div>';
    }).join('');
  });
  loadHubCatalystsAndNews(force);
}
function openHubInstrument(sym, name, assetType, ccy, price) {
  const cleanKey = s => {
    const raw = String(s || '').trim();
    return (raw === 'EURUSD=X' ? 'EURUSD' : raw).replace(/^[^A-Za-z0-9]+/, '').toUpperCase();
  };
  const key = cleanKey(sym);
  const norm = (sym === 'EURUSD=X' ? 'EURUSD' : String(sym || '').trim()).replace(/^[^A-Za-z0-9]+/, '');
  const existing = Object.values(holdingsMap || {}).find(h => h && !String(h.id).startsWith('__') && cleanKey(h.symbol) === key);
  if (existing) { openDetail(existing.id); return; }
  const pid = '__pulse_' + norm;
  holdingsMap[pid] = { id: pid, symbol: norm, name: name, asset_type: assetType, currency: ccy, current_price: Number(price) || null, quantity: 0, avg_buy_price: Number(price) || 0, status: 'WATCH', side: 'LONG' };
  openDetail(pid);
}

window.hubM3Tab = window.hubM3Tab || 'movers';
window.hubMoversShown = window.hubMoversShown || 0;
window.hubMoversCache = window.hubMoversCache || [];
window.setHubModule3Tab = function(tab) {
  window.hubM3Tab = tab === 'fx' ? 'fx' : 'movers';
  const g = document.getElementById('hub-m3-glider');
  if (g) g.style.transform = window.hubM3Tab === 'fx' ? 'translateX(100%)' : 'translateX(0%)';
  document.querySelectorAll('[data-hub-m3]').forEach(b => { b.style.color = b.dataset.hubM3 === window.hubM3Tab ? '#0284c7' : '#64748b'; });
  const mw = document.getElementById('hub-movers-wrap'), fw = document.getElementById('hub-fx-wrap');
  if (mw) mw.style.display = window.hubM3Tab === 'movers' ? 'flex' : 'none';
  if (fw) fw.style.display = window.hubM3Tab === 'fx' ? 'flex' : 'none';
};
window.stepHubMoversMore = function(expand) {
  const base = window.innerWidth <= 768 ? 3 : 5;
  window.hubMoversShown = expand ? (base * 2) : base;
  renderHubMoversList();
};
function renderHubMoversList() {
  const mw = document.getElementById('hub-movers-wrap');
  if (!mw) return;
  const movers = window.hubMoversCache || [];
  if (!movers.length) { mw.innerHTML = '<div class="inv-row"><span>Open positions to track live 1-day gainers &amp; losers.</span></div>'; return; }
  const base = window.innerWidth <= 768 ? 3 : 5, cap = base * 2;
  if (!window.hubMoversShown || window.hubMoversShown < base) window.hubMoversShown = base;
  const shown = Math.min(movers.length, window.hubMoversShown, cap);
  const maxAbs = Math.max(0.25, ...movers.map(m => Math.abs(m.chg)));
  const rowsHtml = movers.slice(0, shown).map(m => {
    const cls = m.chg >= 0 ? 'pos' : 'neg', barCol = m.chg >= 0 ? '#16a34a' : '#dc2626', sign = m.chg >= 0 ? '+' : '', cSign = m.dayDisp >= 0 ? '+' : '-';
    const barW = Math.min(100, Math.round((Math.abs(m.chg) / maxAbs) * 100));
    const pxLbl = m.px > 0 ? fmtCcy(Number(m.px).toFixed(m.asset_type === 'Forex' ? 4 : 2), m.ccy) : '';
    return '<div class="inv-row" data-sym="' + escH(m.rawSym) + '" data-name="' + escH(m.name) + '" data-type="' + escH(m.asset_type) + '" data-ccy="' + escH(m.ccy) + '" data-px="' + escH(String(m.px || 0)) + '" onclick="openHubInstrument(this.dataset.sym,this.dataset.name,this.dataset.type,this.dataset.ccy,this.dataset.px)" style="cursor:pointer;align-items:center;gap:0.65rem;font-variant-numeric:tabular-nums" title="Open clean ' + escH(m.sym) + ' chart">' +
      '<div style="min-width:0;flex:1"><div style="display:flex;align-items:center;gap:0.45rem"><strong style="font-size:0.9rem">' + escH(fmtInstrumentLabel(m.rawSym || m.sym, (window.instNameCache && window.instNameCache[String(m.sym || '').toUpperCase()]) || m.name)) + '</strong>' + (pxLbl ? '<span style="font-size:0.84rem;font-weight:600;opacity:0.85">' + pxLbl + '</span>' : '') + '</div>' +
      '<div style="height:4px;border-radius:999px;background:rgba(148,163,184,0.18);overflow:hidden;margin-top:0.3rem;max-width:160px"><div style="width:' + barW + '%;height:100%;background:' + barCol + ';border-radius:999px"></div></div></div>' +
      '<div style="text-align:right;white-space:nowrap;flex-shrink:0"><div class="' + cls + '" style="font-size:0.88rem;font-weight:700">' + sign + m.chg.toFixed(2) + '%</div><div class="' + cls + '" style="font-size:0.82rem;font-weight:600">' + cSign + fmtCcy(Math.abs(m.dayDisp).toFixed(2), m.dispCcy) + '</div></div></div>';
  }).join('');
  const ctrl = (movers.length > shown && shown < cap)
    ? '<div style="display:flex;justify-content:center;padding-top:0.15rem"><a href="javascript:void(0)" onclick="event.preventDefault();stepHubMoversMore(true)" style="color:inherit;opacity:0.88;text-decoration:underline;text-underline-offset:3px;font-size:0.75rem;font-weight:600">See more (' + Math.min(base, movers.length - shown) + ') <span style="font-size:1.1em">▾</span></a></div>'
    : (shown > base ? '<div style="display:flex;justify-content:center;padding-top:0.15rem"><a href="javascript:void(0)" onclick="event.preventDefault();stepHubMoversMore(false)" style="color:inherit;opacity:0.88;text-decoration:underline;text-underline-offset:3px;font-size:0.75rem;font-weight:600">Show less <span style="font-size:1.1em">▴</span></a></div>' : '');
  mw.innerHTML = rowsHtml + ctrl;
}
async function renderHubMoversAndExposure() {
  const mw = document.getElementById('hub-movers-wrap'), fw = document.getElementById('hub-fx-wrap');
  if (!mw || !fw) return;
  const openH = Object.values(holdingsMap || {}).filter(h => h && !String(h.id).startsWith('__') && (h.status || 'OPEN') === 'OPEN' && Number(h.quantity) > 0);
  if (!openH.length) {
    mw.innerHTML = '<div class="inv-row"><span>Create or open positions to see live 1-day gainers &amp; losers.</span></div>';
    fw.innerHTML = '<div class="inv-row"><span>Create or open positions to see underlying USD/EUR/JPY exposure.</span></div>';
    return;
  }
  const rFx = Number(window.lastEurUsdRate || 1.08) || 1.08;
  const dispCcy = (typeof baseSel !== 'undefined' && baseSel && baseSel.value && baseSel.value !== 'NATIVE') ? baseSel.value : (window.activePortfolioCurrency || 'EUR');
  const toDispFromUsd = usd => dispCcy === 'EUR' ? (usd / rFx) : usd;
  const bySym = {}, ccyMap = {};
  const addCcyExp = (ccy, usdVal, symLbl) => {
    const k = String(ccy || 'USD').toUpperCase();
    if (!ccyMap[k]) ccyMap[k] = { usd: 0, syms: new Set() };
    ccyMap[k].usd += Math.abs(usdVal);
    ccyMap[k].syms.add(symLbl);
  };
  openH.forEach(h => {
    const sym = h.symbol, cleanSym = sym.replace(/^[^A-Z0-9]+/i, ''), px = Number(h.current_price || h.avg_buy_price || 0);
    const signedQty = (h.side === 'SHORT' ? -1 : 1) * Number(h.quantity) * (h.asset_type === 'Forex' ? 100000 : 1);
    const qCcy = String(h.currency || 'USD').toUpperCase();
    let usdNot = Math.abs(signedQty * px);
    if (h.valuation && h.valuation.market_value != null && baseSel && baseSel.value !== 'NATIVE') {
      const vMv = Math.abs(Number(h.valuation.market_value) || 0);
      usdNot = baseSel.value === 'EUR' ? (vMv * rFx) : vMv;
    }
    if (h.asset_type === 'Forex' && cleanSym.length === 6) {
      const bC = cleanSym.slice(0, 3), qC = cleanSym.slice(3);
      if (!(h.valuation && baseSel && baseSel.value !== 'NATIVE')) {
        usdNot = bC === 'USD' ? Math.abs(signedQty) : (bC === 'EUR' ? Math.abs(signedQty) * rFx : Math.abs(signedQty * px));
      }
      addCcyExp(bC, usdNot * 0.5, cleanSym); addCcyExp(qC, usdNot * 0.5, cleanSym);
    } else {
      if (!(h.valuation && baseSel && baseSel.value !== 'NATIVE')) {
        if (qCcy === 'EUR') usdNot = Math.abs(signedQty * px) * rFx;
        else if (qCcy === 'JPY' && px > 0) usdNot = Math.abs(signedQty * px) / 155;
      }
      addCcyExp(qCcy, usdNot, cleanSym);
    }
    if (!bySym[sym]) bySym[sym] = { rawSym: sym, sym: cleanSym, name: h.name || cleanSym, asset_type: h.asset_type || 'Stock', px, avgPx: Number(h.avg_buy_price || 0), signedQty: 0, ccy: qCcy };
    bySym[sym].signedQty += signedQty; bySym[sym].usdNot = (bySym[sym].usdNot || 0) + usdNot;
    if (px > 0) bySym[sym].px = px;
  });
  const ccyEntries = Object.entries(ccyMap).sort((a, b) => b[1].usd - a[1].usd);
  const totUsd = ccyEntries.reduce((s, [, v]) => s + v.usd, 0);
  const cols = ['#0284c7', '#10b981', '#f59e0b', '#8b5cf6', '#ec4899'];
  const fxChartForCcy = c => c === 'JPY' ? 'USDJPY' : (c === 'GBP' ? 'GBPUSD' : (c === 'CHF' ? 'USDCHF' : (c === 'CAD' ? 'USDCAD' : 'EURUSD')));
  window._hubFxOpenIds = window._hubFxOpenIds || new Set();
window.toggleHubFxRow = id => { const el = document.getElementById(id), ar = document.getElementById(id + '-arr'); if (!el) return; const op = el.style.display === 'none'; if (op) window._hubFxOpenIds.add(id); else window._hubFxOpenIds.delete(id); el.style.display = op ? 'flex' : 'none'; if (ar) ar.textContent = op ? '▴' : '▾'; };
  fw.innerHTML = totUsd > 0
    ? '<div style="display:flex;height:8px;border-radius:999px;overflow:hidden;gap:2px">' + ccyEntries.map(([c, v], i) => '<div style="width:' + ((v.usd / totUsd) * 100).toFixed(1) + '%;background:' + cols[i % cols.length] + '" title="' + escH(c) + '"></div>').join('') + '</div><div style="display:flex;flex-direction:column;gap:0.42rem">' + ccyEntries.map(([c, v], i) => {
        const detId = 'hub-fx-det-' + escH(c);
        const fxIsOpen = Boolean(window._hubFxOpenIds && window._hubFxOpenIds.has(detId));
        const subRows = [], symLinks = Array.from(v.syms).map(sLbl => {
          const rec = Object.values(bySym).find(x => x.sym === sLbl);
          const rSym = rec ? rec.rawSym : sLbl, rDisp = fmtInstrumentLabel(rSym, rec ? rec.name : sLbl);
          const realH = openH.find(x => String(x.symbol || '').replace(/^[^A-Z0-9]+/i, '') === sLbl);
          const actFn = realH ? ('openDetail(' + Number(realH.id) + ')') : ('openHubInstrument(\'' + escH(rSym) + '\',\'' + escH(rDisp) + '\',\'' + escH(rec ? rec.asset_type : 'Stock') + '\',\'' + escH(rec ? rec.ccy : c) + '\',' + (rec ? (rec.px || 0) : 0) + ')');
          const legUsd = rec ? (rec.asset_type === 'Forex' ? Math.abs(rec.signedQty) * (rec.sym.startsWith('EUR') ? rFx : 1) * 0.5 : rec.usdNot) : 0;
          subRows.push('<div onclick="event.stopPropagation();' + actFn + '" style="display:flex;justify-content:space-between;align-items:center;gap:0.5rem;padding:0.42rem 0.55rem;border-radius:0.45rem;background:rgba(148,163,184,0.08);cursor:pointer"><div style="min-width:0"><strong style="font-size:0.8rem">' + escH(rDisp) + '</strong>' + (realH ? '<span style="font-size:0.71rem;opacity:0.78;margin-left:0.4rem">' + escH(realH.side || 'LONG') + ' · ' + escH(String(realH.quantity)) + '</span>' : '') + '</div><span style="font-size:0.79rem;font-weight:700;white-space:nowrap">' + fmtCcy(toDispFromUsd(legUsd).toFixed(2), dispCcy) + ' →</span></div>');
          return '<span onclick="event.stopPropagation();' + actFn + '" style="text-decoration:underline;text-underline-offset:2px;cursor:pointer">' + escH(rDisp) + '</span>';
        }).join(', ');
        return '<div class="inv-row" onclick="toggleHubFxRow(\'' + detId + '\')" style="flex-direction:column;align-items:stretch;gap:0.45rem;cursor:pointer"><div style="display:flex;justify-content:space-between;align-items:center;gap:0.5rem"><div style="min-width:0;flex:1"><div style="display:flex;align-items:center;gap:0.42rem"><span style="color:' + cols[i % cols.length] + ';font-size:0.9rem">●</span><strong style="font-size:0.86rem">' + escH(c) + '</strong><span style="font-size:0.75rem;font-weight:700;opacity:0.82">' + ((v.usd / totUsd) * 100).toFixed(1) + '%</span></div><div style="font-size:0.74rem;opacity:0.84;margin-top:0.16rem;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' + symLinks + '</div></div><div style="display:flex;align-items:center;gap:0.4rem;white-space:nowrap;flex-shrink:0"><strong style="font-size:0.84rem">' + fmtCcy(toDispFromUsd(v.usd).toFixed(2), dispCcy) + '</strong><span id="' + detId + '-arr" style="font-size:0.78rem;opacity:0.75">' + (fxIsOpen ? '▴' : '▾') + '</span></div></div><div id="' + detId + '" style="display:' + (fxIsOpen ? 'flex' : 'none') + ';flex-direction:column;gap:0.32rem;padding-top:0.38rem;border-top:1px solid rgba(148,163,184,0.16)">' + subRows.join('') + '</div></div>';
      }).join('') + '</div>'
    : '<div class="inv-row"><span>No active currency exposure.</span></div>';
  window.instNameCache = window.instNameCache || {};
  const resolveHrn = s => {
    const k = String(s.sym || '').toUpperCase();
    const cached = window.instNameCache[k];
    if (cached && cached.toUpperCase() !== k) return cached;
    if (s.name && s.name.toUpperCase() !== k && s.name !== s.rawSym) return s.name;
    return fmtInstrumentLabel(s.rawSym || k, s.name);
  };
  window._hubHist1moCache = window._hubHist1moCache || {};
  const buildFromHolding = s => {
    const hMatch = openH.find(x => x.symbol === s.rawSym);
    const dPct = hMatch && hMatch.daily_change_pct != null ? Number(hMatch.daily_change_pct) : null;
    const dPnl = hMatch && hMatch.daily_pnl != null ? Number(hMatch.daily_pnl) : null;
    if (dPct != null && Number.isFinite(dPct)) {
      const usdDiff = dPnl != null && Number.isFinite(dPnl) ? (s.ccy === 'EUR' ? dPnl * rFx : dPnl) : 0;
      return { rawSym: s.rawSym, sym: s.sym, name: resolveHrn(s), asset_type: s.asset_type, px: s.px, ccy: s.ccy, chg: dPct, dayDisp: toDispFromUsd(usdDiff), dispCcy, ready: true };
    }
    const c = window._hubHist1moCache[s.rawSym];
    if (c && (Date.now() - c.ts) < 300000) {
      const last = s.px || c.last || 0, prev = c.prev > 0 ? c.prev : (s.avgPx > 0 ? s.avgPx : last);
      const chg = prev > 0 ? ((last - prev) / prev) * 100 : 0, rawDiff = prev > 0 ? (last - prev) * s.signedQty : 0;
      const usdDiff = s.ccy === 'EUR' ? rawDiff * rFx : (s.ccy === 'JPY' && last > 0 ? rawDiff / last : rawDiff);
      return { rawSym: s.rawSym, sym: s.sym, name: resolveHrn(s), asset_type: s.asset_type, px: last, ccy: s.ccy, chg, dayDisp: toDispFromUsd(usdDiff), dispCcy, ready: true };
    }
    return { rawSym: s.rawSym, sym: s.sym, name: resolveHrn(s), asset_type: s.asset_type, px: s.px, ccy: s.ccy, chg: 0, dayDisp: 0, dispCcy, ready: false };
  };
  const initial = Object.values(bySym).map(buildFromHolding);
  window.hubMoversCache = initial.sort((a, b) => Math.abs(b.chg) - Math.abs(a.chg));
  renderHubMoversList();

  const pending = Object.values(bySym).filter((s, idx) => !initial[idx].ready);
  if (pending.length) {
    Promise.all(pending.map(async s => {
      try {
        const ctrl = typeof AbortSignal !== 'undefined' && AbortSignal.timeout ? AbortSignal.timeout(3500) : undefined;
        const r = await fetch('/portfolio/api/history?symbol=' + encodeURIComponent(s.rawSym) + '&range=1mo', ctrl ? { signal: ctrl } : {});
        const d = r.ok ? await r.json() : null, pts = (d && d.points) || [];
        const last = pts.length ? Number(pts[pts.length - 1].close || 0) : (s.px || 0);
        const prev = pts.length > 1 ? Number(pts[pts.length - 2].close || 0) : (s.avgPx > 0 ? s.avgPx : last);
        window._hubHist1moCache[s.rawSym] = { ts: Date.now(), last, prev };
      } catch (_) {
        window._hubHist1moCache[s.rawSym] = { ts: Date.now(), last: s.px || 0, prev: s.avgPx || s.px || 0 };
      }
    })).then(() => {
      window.hubMoversCache = Object.values(bySym).map(buildFromHolding).sort((a, b) => Math.abs(b.chg) - Math.abs(a.chg));
      renderHubMoversList();
    });
  }
}
window.hubIntelLoadedTs = window.hubIntelLoadedTs || 0;
window.toggleHubCatPassed = function() {
  window.hubCatShowPassed = !window.hubCatShowPassed;
  window.hubCatShown = 0;
  renderHubCatalystList();
};
window.toggleHubCatMore = function(mode) {
  const step = window.innerWidth <= 640 ? 4 : 5;
  window.hubCatShown = mode === 'more' ? ((window.hubCatShown || step) + step) : step;
  renderHubCatalystList();
};
function renderHubCatalystList() {
  const catEl = document.getElementById('hub-cat-list') || document.getElementById('cat-list');
  if (!catEl) return;
  const allEvs = window.hubCatRawEvs || [];
  window.lastCatalystEvents = allEvs;
  const step = window.innerWidth <= 640 ? 4 : 5;
  const showPassed = Boolean(window.hubCatShowPassed);
  const decorated = allEvs.map((e, origIdx) => ({ e, origIdx, dt: fmtCatalystDateTime(e.date, e.time_eet) }));
  const passedCount = decorated.filter(x => x.dt.passed).length;
  const filtered = (showPassed ? decorated : decorated.filter(x => !x.dt.passed)).slice(0, 12);
  const shownCount = Math.min(filtered.length, Math.max(step, window.hubCatShown || step));
  const isExpanded = shownCount > step;
  const hasMore = shownCount < filtered.length;

  const rowsHtml = filtered.length ? filtered.slice(0, shownCount).map(({ e, origIdx, dt }) => {
    const statusBadge = dt.isToday
      ? (dt.passed
          ? '<span class="tv-green-pill" style="font-size:0.65rem;padding:0.1rem 0.42rem">✓ PASSED</span>'
          : '<span class="pill cnt" style="margin:0;font-size:0.65rem;padding:0.1rem 0.42rem">LATER TODAY</span>')
      : '';
    const est = typeof e.eps_est === 'number'
      ? ('EPS Est $' + e.eps_est.toFixed(2))
      : [e.consensus, e.previous].filter(Boolean).join(' · ');
    return '<div class="inv-row" onclick="openCatalystSummary(' + origIdx + ')" style="cursor:pointer;justify-content:space-between;align-items:center;gap:0.75rem;opacity:' + (dt.passed ? '0.74' : '1') + '">' +
      '<div style="min-width:0;flex:1">' +
        '<div style="display:flex;align-items:center;gap:0.42rem;flex-wrap:wrap">' +
          ccyPillHtml(e.ccy || e.instrument, e.impact) +
          '<span style="font-size:0.82rem;font-weight:600">' + escH(e.title || '') + '</span>' +
          statusBadge +
        '</div>' +
        '<div class="tv-sub-lbl" style="font-size:0.73rem;margin-top:0.2rem">' + escH(dt.label) + '</div>' +
      '</div>' +
      '<div style="font-size:0.76rem;font-weight:700;white-space:nowrap;text-align:right;font-variant-numeric:tabular-nums">' + escH(est) + '</div>' +
    '</div>';
  }).join('') : '<div class="inv-row"><span class="tv-sub-lbl">All high-impact releases for today have already passed.</span></div>';

  const passedLink = passedCount > 0
    ? '<a href="javascript:void(0)" onclick="event.preventDefault();toggleHubCatPassed()" style="color:#0284c7;text-decoration:underline;text-underline-offset:3px;font-size:0.78rem;font-weight:700;white-space:nowrap">' + (showPassed ? 'Hide passed ▴' : ('Passed (' + passedCount + ') ▾')) + '</a>'
    : '<span class="tv-sub-lbl" style="font-size:0.74rem;opacity:0.75">Passed (0)</span>';

  const footerCtrl = hasMore
    ? '<div style="display:flex;justify-content:center;margin-top:0.65rem"><button type="button" class="acct-btn-sec" onclick="toggleHubCatMore(\'more\')" style="width:auto;min-width:160px;padding:0.48rem 1.35rem;font-size:0.82rem;font-weight:700">See more ▾</button></div>'
    : (isExpanded
        ? '<div style="display:flex;justify-content:center;margin-top:0.65rem"><button type="button" class="acct-btn-sec" onclick="toggleHubCatMore(\'less\')" style="width:auto;min-width:160px;padding:0.48rem 1.35rem;font-size:0.82rem;font-weight:700">Show less ▴</button></div>'
        : '');

  const listWrapStyle = isExpanded ? 'max-height:310px;overflow-y:auto;padding-right:0.2rem;' : '';
  catEl.innerHTML =
    '<div style="display:flex;justify-content:space-between;align-items:center;padding:0.05rem 0.1rem 0.45rem">' +
      passedLink +
    '</div>' +
    '<div style="' + listWrapStyle + '">' + rowsHtml + '</div>' + footerCtrl;
}
async function loadHubCatalystsAndNews(force) {
  if (!force && (Date.now() - window.hubIntelLoadedTs) < 1800000 && (window.hubDivCache?.global?.length || window.lastCatalystEvents?.length)) return;
  window.hubIntelPfId = String(window.activePortfolioId || 'default');
  window.hubIntelPfId = String(window.activePortfolioId || 'default');
  window.hubIntelLoadedTs = Date.now();
  window.hubDivCache = { holdings: [], global: [] };
  window.hubDivScope = 'holdings';
  document.querySelectorAll('[data-div-scope]').forEach(b => b.classList.toggle('active', b.dataset.divScope === 'holdings'));
  if (typeof renderHubDividendList === 'function') renderHubDividendList();
  const catEl = document.getElementById('hub-cat-list'), newsEl = document.getElementById('hub-news-list');
  let hList = Object.values(holdingsMap || {});
  if (!hList.length) {
    try {
      const pQ = window.activePortfolioId ? '&portfolio_id=' + encodeURIComponent(window.activePortfolioId) : '';
      const hr = await fetch('/portfolio/api/portfolio?base=' + encodeURIComponent(baseSel?.value || 'EUR') + pQ);
      if (hr.ok) {
        const hd = await hr.json();
        hList = Array.isArray(hd.holdings) ? hd.holdings : [];
      }
    } catch (_) {}
  }
  const holdSyms = hList.filter(h => !h.asset_type || h.asset_type === 'Stock' || h.asset_type === 'ETF').map(h => h.symbol).filter(Boolean);
  const allHoldSyms = [...new Set(hList.map(h => h.symbol).filter(Boolean))].slice(0, 20);
  const qSyms = allHoldSyms.join(',');
  try {
    window._hubIntelCache = window._hubIntelCache || {};
    const fetchIntelCached = async symsStr => {
      const k = symsStr || '__empty__';
      const c = window._hubIntelCache[k];
      if (c && (Date.now() - c.ts) < 300000) return c.data;
      const resp = await fetch('/portfolio/api/market-intel?symbols=' + encodeURIComponent(symsStr));
      const data = resp.ok ? await resp.json() : null;
      if (data) window._hubIntelCache[k] = { ts: Date.now(), data };
      return data;
    };
    const [md, mdGlob] = await Promise.all([
      fetchIntelCached(qSyms),
      fetchIntelCached('MSFT,AAPL,JNJ,KO,PG,V,XOM,PEP,MCD,HD,ASML.AS,SCHD'),
    ]);
    if (catEl && md) {
      window.hubCatRawEvs = md.macro_events || [];
      window.lastCatalystEvents = window.hubCatRawEvs;
      renderHubCatalystList();
    }
    const enrichDivs = async (rawDivs, fbSyms) => {
      const seen = new Set(), items = [];
      for (const d of (rawDivs || [])) {
        const s = String(d.symbol || '').toUpperCase();
        if (s && !seen.has(s)) { seen.add(s); items.push({ s, raw: d }); }
      }
      for (const s of fbSyms) {
        if (s && !seen.has(s)) { seen.add(s); items.push({ s, raw: null }); }
      }
      const picked = items.slice(0, 10);
      const profs = await Promise.all(picked.map(it => fetchDividendProfile(it.s).catch(() => null)));
      const out = [];
      for (let i = 0; i < picked.length; i++) {
        const { s, raw: d } = picked[i], prof = profs[i];
        if (d) {
          out.push({ symbol: s, name: prof?.name || d.name || s, amount: Number(d.amount || (prof ? prof.annualRate / 4 : 0)), annual_rate: prof ? prof.annualRate : Number(d.amount || 0) * 4, yield_pct: prof ? prof.yieldPct : 0, ex_date: d.ex_date || d.payment_date || (prof ? prof.nextExDate : 'Scheduled'), currency: d.currency || (prof ? prof.currency : 'USD'), freq: prof ? prof.freq : 'Quarterly' });
        } else if (prof && (prof.yieldPct > 0 || prof.annualRate > 0)) {
          out.push({ symbol: s, name: prof.name || s, amount: prof.annualRate / 4, annual_rate: prof.annualRate, yield_pct: prof.yieldPct, ex_date: prof.nextExDate, currency: prof.currency, freq: prof.freq });
        }
      }
      return out;
    };
    const [holdDivs, globDivs] = await Promise.all([enrichDivs(md ? md.dividends : [], holdSyms.map(s => s.toUpperCase())), enrichDivs(mdGlob ? mdGlob.dividends : [], ['MSFT', 'AAPL', 'JNJ', 'KO', 'PG', 'V', 'XOM', 'PEP', 'MCD', 'HD', 'ASML.AS', 'SCHD'])]);
    window.hubDivCache = { holdings: holdDivs, global: globDivs };
    renderHubDividendList();
    if (newsEl && md) {
      const trs = (md.transcripts || []).slice(0, 2).map(t => '<div class="inv-row" style="flex-direction:column;align-items:flex-start;gap:0.25rem"><div style="display:flex;justify-content:space-between;width:100%"><strong style="color:#0284c7">INTERVIEW / EARNINGS CALL · ' + escH(t.symbol || '') + ' Q' + escH(String(t.quarter || '')) + '</strong><span style="font-size:0.7rem;opacity:0.7">' + escH(t.date || '') + '</span></div><span style="font-size:0.75rem;opacity:0.85;line-height:1.4">' + escH(String(t.excerpt || '').slice(0, 145)) + '...</span></div>').join('');
      const nr = await fetch('/portfolio/api/news');
      const nd = nr.ok ? await nr.json() : [];
      const hRows = sortNewsByDate(Array.isArray(nd) ? nd : (nd.items || [])).slice(0, 5).map(n => {
        const pub = fmtNewsPublisher(n.publisher || n.source || 'Market News', n.link);
        const ago = n.pub_date ? fmtAgo(n.pub_date) : '';
        return '<a href="' + escH(n.link || '#') + '" target="_blank" rel="noopener noreferrer" class="inv-row" style="text-decoration:none;flex-direction:column;align-items:stretch;gap:0.35rem">' +
          '<strong class="news-hd-lbl" style="font-size:0.93rem;font-weight:700;line-height:1.42">' + escH(n.title || '') + '</strong>' +
          '<div class="news-ftr">' +
            '<span class="news-ftr-left"><span class="news-pub-name">' + escH(pub) + '</span>' + (ago ? '<span class="news-time-lbl">' + escH(ago) + '</span>' : '') + '</span>' +
            '<span class="news-src-link">Source ↗</span>' +
          '</div>' +
        '</a>';
      }).join('');
      newsEl.innerHTML = (trs + hRows) || '<div class="inv-row"><span>No headlines available right now.</span></div>';
    }
  } catch (_) {}
}
const hubObs = new MutationObserver(() => {
  const v = document.getElementById('create-portfolio-view');
  if (v && v.style.display !== 'none') loadInvestorHub(false);
});
const cpEl = document.getElementById('create-portfolio-view');
if (cpEl) hubObs.observe(cpEl, { attributes: true, attributeFilter: ['style'] });

window.hubM2Tab = window.hubM2Tab || 'div';
window.hubDivScope = window.hubDivScope || 'holdings';
window.hubDivCache = window.hubDivCache || { holdings: [], global: [] };
window.divSpecCache = {};

window.setHubModule2Tab = function(tab) {
  window.hubM2Tab = tab === 'cal' ? 'cal' : 'div';
  document.querySelectorAll('[data-hub-m2]').forEach(b => {
    const act = b.dataset.hubM2 === window.hubM2Tab;
    b.classList.toggle('active', act);
    b.style.color = act ? '#0284c7' : '#64748b';
  });
  const glider = document.getElementById('hub-m2-glider');
  if (glider) glider.style.transform = window.hubM2Tab === 'cal' ? 'translateX(100%)' : 'translateX(0%)';
  const divList = document.getElementById('hub-div-list'), scopeBar = document.getElementById('hub-div-scope-bar'), catWrap = document.getElementById('hub-cat-wrap'), subEl = document.getElementById('hub-m2-sub');
  if (window.hubM2Tab === 'cal') {
    if (divList) divList.style.display = 'none';
    if (scopeBar) scopeBar.style.display = 'none';
    if (catWrap) catWrap.style.display = 'block';
    if (subEl) subEl.textContent = 'High-impact EET economic & earnings releases · Click any event for details';
  } else {
    if (divList) divList.style.display = 'flex';
    if (scopeBar) scopeBar.style.display = 'flex';
    if (catWrap) catWrap.style.display = 'none';
    if (subEl) subEl.textContent = 'Click any dividend row for payout history, income donut & peer benchmark';
    renderHubDividendList();
  }
};

window.hubDivShown = 0;
window.setHubDivScope = function(scope) {
  window.hubDivScope = scope === 'global' ? 'global' : 'holdings';
  window.hubDivShown = 0;
  document.querySelectorAll('[data-div-scope]').forEach(b => b.classList.toggle('active', b.dataset.divScope === window.hubDivScope));
  renderHubDividendList();
};
window.stepHubDivMore = function(expand) {
  const isMob = window.innerWidth <= 768;
  const base = isMob ? 3 : 5;
  window.hubDivShown = expand ? (base * 2) : base;
  renderHubDividendList();
};
window.openMarketplaceNewsSection = function() {
  const newsCard = document.getElementById('hub-news-list');
  if (newsCard) newsCard.scrollIntoView({ behavior: 'smooth', block: 'start' });
};

function renderHubDividendList() {
  const box = document.getElementById('hub-div-list');
  if (!box) return;
  const allRows = window.hubDivCache[window.hubDivScope] || [];
  if (!allRows.length) {
    box.innerHTML = '<div class="inv-row" style="justify-content:space-between"><span>' +
      (window.hubDivScope === 'holdings' ? 'No dividend-paying stocks in your current holdings.' : 'Loading global dividend leaders...') +
      '</span>' + (window.hubDivScope === 'holdings' ? '<button type="button" class="pos-tab" data-sc="global" onclick="setHubDivScope(this.dataset.sc)" style="padding:0.2rem 0.55rem;font-size:0.72rem">Browse Global →</button>' : '') + '</div>';
    return;
  }
  const isMob = window.innerWidth <= 768;
  const base = isMob ? 3 : 5;
  const cap = base * 2;
  if (!window.hubDivShown || window.hubDivShown < base) window.hubDivShown = base;
  const shown = Math.min(allRows.length, window.hubDivShown, cap);
  const rows = allRows.slice(0, shown);
  const htmlRows = rows.map(d => {
    const sym = String(d.symbol || '').replace(/^[^A-Z0-9]+/i, ''), ccy = d.currency || 'USD', amt = Number(d.amount || 0), yld = Number(d.yield_pct || 0);
    const cname = fmtInstrumentLabel(d.symbol, String(d.name || '').trim());
    const showName = false;
    const rawDt = String(d.ex_date || d.payment_date || '').trim();
    const hasDt = rawDt && rawDt !== '—' && rawDt !== 'Scheduled';
    const meta = [hasDt ? ('Ex-Div ' + rawDt) : '', (d.freq && d.freq !== '—') ? d.freq : ''].filter(Boolean).join(' · ');
    return '<div class="inv-row" data-sym="' + escH(sym) + '" onclick="openDividendModal(this.dataset.sym)" style="cursor:pointer;align-items:center">' +
      '<div style="min-width:0;flex:1">' +
        '<div style="display:flex;align-items:center;gap:0.42rem;min-width:0">' +
          '<strong style="color:#10b981;font-size:0.86rem;flex-shrink:0">' + escH(cname) + '</strong>' +
          (showName ? '<span style="font-size:0.75rem;opacity:0.78;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' + escH(cname) + '</span>' : '') +
        '</div>' +
        '<div style="display:flex;align-items:center;gap:0.42rem;margin-top:0.18rem;flex-wrap:wrap">' +
          (yld > 0 ? '<span class="pill long" style="margin:0;font-size:0.68rem;padding:0.08rem 0.42rem">' + yld.toFixed(2) + '% yield</span>' : '') +
          (meta ? '<span style="font-size:0.71rem;opacity:0.72">' + escH(meta) + '</span>' : '') +
        '</div>' +
      '</div>' +
      '<div style="white-space:nowrap;flex-shrink:0;text-align:right"><strong style="color:#10b981;font-size:0.86rem">+' + fmtCcy(amt.toFixed(2), ccy) + '</strong></div>' +
    '</div>';
  }).join('');

  const canExpand = allRows.length > shown && shown < cap;
  const isExpanded = shown > base;
  const leftCtrl = canExpand
    ? '<a href="javascript:void(0)" onclick="event.preventDefault();stepHubDivMore(true)" style="color:inherit;opacity:0.88;text-decoration:underline;text-underline-offset:3px;font-size:0.75rem;font-weight:600">See more (' + Math.min(base, allRows.length - shown) + ') <span style="font-size:1.1em">▾</span></a>'
    : (isExpanded ? '<a href="javascript:void(0)" onclick="event.preventDefault();stepHubDivMore(false)" style="color:inherit;opacity:0.88;text-decoration:underline;text-underline-offset:3px;font-size:0.75rem;font-weight:600">Show less <span style="font-size:1.1em">▴</span></a>' : '<span></span>');
  const rightCtrl = '<a href="javascript:void(0)" onclick="event.preventDefault();openMarketplaceNewsSection()" style="color:#0284c7;text-decoration:none;font-size:0.75rem;font-weight:700">See marketplace news →</a>';
  const footer = '<div style="display:flex;justify-content:space-between;align-items:center;gap:0.5rem;padding-top:0.2rem">' + leftCtrl + rightCtrl + '</div>';
  box.innerHTML = htmlRows + footer;
}

async function fetchDividendProfile(sym) {
  const clean = String(sym || '').trim().toUpperCase();
  if (!clean) return null;
  if (window.divSpecCache[clean]) return window.divSpecCache[clean];
  const lsKey = 'div_prof_v1_' + clean;
  try {
    const rawLs = localStorage.getItem(lsKey);
    if (rawLs) {
      const parsed = JSON.parse(rawLs);
      if (parsed && parsed._ts && (Date.now() - parsed._ts) < 43200000 && parsed.data) {
        window.divSpecCache[clean] = parsed.data;
        return parsed.data;
      }
    }
  } catch (_) {}
  const [spR, miR, hiR] = await Promise.all([
    fetch('/portfolio/api/instrument?symbol=' + encodeURIComponent(clean) + '&asset_type=Stock').then(r => r.ok ? r.json() : null).catch(() => null),
    fetch('/portfolio/api/market-intel?symbols=' + encodeURIComponent(clean)).then(r => r.ok ? r.json() : null).catch(() => null),
    fetch('/portfolio/api/history?symbol=' + encodeURIComponent(clean) + '&asset_type=Stock&range=5y').then(r => r.ok ? r.json() : null).catch(() => null),
  ]);
  const ess = Array.isArray(spR?.essentials) ? spR.essentials : [];
  const divRow = ess.find(x => String(x.label || '').toLowerCase().includes('dividend')) || {};
  const mPct = String(divRow.value || '').match(/([0-9.]+)\s*%/);
  const mAmt = String(divRow.value || '').match(/\(([0-9.]+)\s*[A-Z]{3}/i);
  const yieldPct = mPct ? (parseFloat(mPct[1]) || 0) : 0;
  const rawDivs = (miR && Array.isArray(miR.dividends) ? miR.dividends : []).filter(d => String(d.symbol || '').toUpperCase() === clean);
  const histEvs = (hiR && Array.isArray(hiR.events) ? hiR.events : [])
    .filter(ev => Number(ev.amount || 0) > 0)
    .sort((a, b) => Number(a.ts || 0) - Number(b.ts || 0))
    .map(ev => ({ ex_date: ev.ts ? new Date(Number(ev.ts) * 1000).toISOString().slice(0, 10) : String(ev.label || ''), amount: Number(ev.amount || 0) }));
  const fallbackHist = rawDivs.slice(0, 8).reverse();
  const history = histEvs.length ? histEvs.slice(-12) : fallbackHist;
  const sum1y = histEvs.slice(-4).reduce((s, x) => s + Number(x.amount || 0), 0);
  const annRate = mAmt ? (parseFloat(mAmt[1]) || 0) : (sum1y > 0 ? sum1y : (rawDivs.length ? Number(rawDivs[0].amount || 0) * 4 : 0));
  const freq = histEvs.length >= 4 ? 'Quarterly' : (histEvs.length === 2 ? 'Semi-Annual' : (histEvs.length === 1 ? 'Annual' : (annRate > 0 ? 'Quarterly' : '—')));
  const prof = { symbol: clean, name: spR?.name || clean, currency: spR?.currency || (rawDivs[0]?.currency || 'USD'), price: Number(spR?.price || 0), yieldPct, annualRate: annRate, nextExDate: rawDivs[0]?.ex_date || rawDivs[0]?.payment_date || (history.length ? history[history.length - 1].ex_date : '—'), freq, history };
  window.divSpecCache[clean] = prof;
  try { localStorage.setItem(lsKey, JSON.stringify({ _ts: Date.now(), data: prof })); } catch (_) {}
  return prof;
}


window.syncDivSyncBtnVisibility = function() {
  const b = document.getElementById('div-sync-btn');
  if (!b) return;
  const isGlobal = window.divModalScope === 'global';
  const isRo = Boolean(window.activePortfolioReadOnly);
  if (isGlobal || isRo) {
    b.style.setProperty('display', 'none', 'important');
  } else {
    b.style.setProperty('display', 'inline-flex', 'important');
  }
};
function closeThemedDivNotice() {
  const el = document.getElementById('div-sync-toast');
  if (!el) return;
  clearTimeout(el._t); el.style.opacity = '0'; el.style.transform = 'translateY(-4px)';
  setTimeout(() => { if (el && el.parentNode) el.remove(); }, 220);
}
function showThemedDivNotice(msg, ok) {
  const isL = document.documentElement.classList.contains('light-theme');
  let el = document.getElementById('div-sync-toast');
  if (!el) { el = document.createElement('div'); el.id = 'div-sync-toast'; document.body.appendChild(el); }
  clearTimeout(el._t);
  const accent = ok ? '#0284c7' : '#ef4444';
  el.style.cssText = 'position:fixed;top:1.1rem;right:1.1rem;z-index:99999;max-width:390px;padding:0.75rem 0.95rem;border-radius:0.65rem;font-size:0.81rem;font-weight:600;line-height:1.42;display:flex;align-items:flex-start;justify-content:space-between;gap:0.75rem;transition:opacity 0.2s ease,transform 0.2s ease;opacity:1;transform:translateY(0);box-shadow:0 12px 32px rgba(15,23,42,0.28);'
    + (isL ? 'background:#ffffff;color:#0f172a;border:1px solid #cbd5e1;border-left:4px solid ' + accent + ';'
          : 'background:#1e293b;color:#f8fafc;border:1px solid #334155;border-left:4px solid ' + accent + ';');
  el.innerHTML = '<span style="flex:1;min-width:0">' + escH(msg) + '</span><button type="button" aria-label="Close" onclick="closeThemedDivNotice()" style="flex-shrink:0;width:22px;height:22px;border-radius:6px;border:none;background:transparent;color:' + (isL ? '#64748b' : '#94a3b8') + ';font-size:0.88rem;font-weight:700;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;padding:0">✕</button>';
  const startT = () => { clearTimeout(el._t); el._t = setTimeout(closeThemedDivNotice, 5000); };
  el.onmouseenter = () => clearTimeout(el._t); el.onmouseleave = startT; startT();
}
window.syncDueDividendsNow = async function(btn) {
  if (btn) { btn.disabled = true; btn.textContent = 'Syncing…'; }
  try {
    const pid = (typeof activePortfolioId !== 'undefined' && activePortfolioId) ? Number(activePortfolioId) : null;
    const sym = String(window.activeDivPrimary || '').trim().toUpperCase();
    const heldList = Object.values(holdingsMap || {}).filter(x => x && String(x.symbol || '').trim().toUpperCase() === sym && Number(x.quantity || 0) > 0);
    const heldQty = heldList.reduce((acc, x) => acc + Number(x.quantity || 0), 0);
    const res = await fetch('/portfolio/api/dividends/sync', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ portfolio_id: pid }) });
    const d = await res.json().catch(() => ({}));
    if (!res.ok) {
      showThemedDivNotice(String(d.error || '').includes('Read-only') ? 'Dividends for this broker-linked portfolio are synced automatically from your broker.' : (d.error || 'Unable to check dividends right now.'), false);
      return;
    }
    const cnt = Number(d.credited_count || 0), skip = Number(d.skipped_count || 0);
    if (sym && heldQty <= 0 && cnt === 0) showThemedDivNotice("You don't hold shares of " + sym + ' in this portfolio — only held positions receive dividend payouts.', false);
    else if (cnt > 0) {
      if (typeof loadPortfolio === 'function') await loadPortfolio();
      if (typeof loadCashLedger === 'function') await loadCashLedger();
      showThemedDivNotice('Credited ' + cnt + ' dividend payout(s) for ' + (sym ? (sym + ' (' + heldQty + ' sh)') : 'your held positions') + ' to your Cash Ledger.', true);
    } else if (skip > 0) showThemedDivNotice((sym ? (sym + ' (' + heldQty + ' sh) dividends are') : 'Your dividends are') + ' up to date (' + skip + ' payout(s) already recorded in Cash Ledger).', true);
    else showThemedDivNotice((sym ? ('You hold ' + heldQty + ' shares of ' + sym + ', but no') : 'No') + ' dividend payment date has arrived yet.', true);
  } finally {
    if (btn) { btn.disabled = false; btn.textContent = '⟳ Sync Due Dividends'; }
  }
};

window.closeDividendModal = function() { closeThemedDivNotice(); const bg = document.getElementById('div-modal-bg'); if (bg) bg.classList.remove('open'); };
window.setDivModalScope = async function(sc) {
  window.divModalScope = sc === 'global' ? 'global' : 'holdings'; if (typeof syncDivSyncBtnVisibility === 'function') syncDivSyncBtnVisibility();
  document.querySelectorAll('[data-div-mscope]').forEach(b => { b.style.color = b.dataset.divMscope === window.divModalScope ? '#0284c7' : '#64748b'; });
  const gl = document.getElementById('div-modal-glider');
  if (gl) gl.style.transform = window.divModalScope === 'global' ? 'translateX(100%)' : 'translateX(0%)';
  if (window.activeDivPrimary) await renderDividendModalContent(window.activeDivPrimary, window.activeDivBenchmark || 'MSFT');
};
window.setDivBenchmark = async function(bmSym, fromDropdown) {
  const clean = String(bmSym || '').trim().toUpperCase();
  if (!clean) return;
  const primary = window.activeDivPrimary || 'AAPL';
  window.activeDivBenchmark = clean;
  const sel = document.getElementById('div-bm-select');
  const inp = document.getElementById('div-bm-input');
  if (fromDropdown && inp) inp.value = '';
  if (!fromDropdown && sel) sel.value = '';
  await renderDividendModalContent(primary, clean);
};
window.searchDivBenchmark = function(q) {
  clearTimeout(window._divBmTimer);
  const dd = document.getElementById('div-bm-dd'), term = String(q || '').trim();
  if (!dd) return;
  if (term.length < 1) { dd.style.display = 'none'; return; }
  window._divBmTimer = setTimeout(async () => {
    try {
      const r = await fetch('/portfolio/api/search?q=' + encodeURIComponent(term));
      const data = r.ok ? await r.json() : [];
      const rawArr = Array.isArray(data) ? data : (data.results || data.quotes || data.items || []);
      const items = rawArr.filter(x => x && x.symbol && (x.asset_type === 'Stock' || x.asset_type === 'ETF' || (!x.asset_type && !String(x.symbol).includes('-') && !String(x.symbol).includes('=')))).slice(0, 6);
      if (!items.length) { dd.style.display = 'none'; return; }
      dd.innerHTML = items.map(it => '<div class="div-bm-opt" data-sym="' + escH(it.symbol) + '" onclick="pickDivBenchmark(this.dataset.sym)"><strong style="color:#0284c7">' + escH(String(it.symbol || '').replace(/^[^A-Z0-9]+/i, '')) + '</strong><span style="opacity:0.8;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:155px">' + escH(it.name || it.shortname || '') + '</span></div>').join('');
      dd.style.display = 'block';
    } catch (_) { dd.style.display = 'none'; }
  }, 220);
};
window.divChartRange = window.divChartRange || '3mo';
window.setDivRange = async function(rng) {
  window.divChartRange = rng || '3mo';
  document.querySelectorAll('[data-div-rng]').forEach(b => b.classList.toggle('active', b.dataset.divRng === window.divChartRange));
  if (window.activeDivPrimary) await renderDividendModalContent(window.activeDivPrimary, window.activeDivBenchmark || 'AAPL');
};
window.pickDivBenchmark = async function(sym) {
  const dd = document.getElementById('div-bm-dd'), inp = document.getElementById('div-bm-input');
  if (dd) dd.style.display = 'none';
  if (inp) inp.value = sym;
  await setDivBenchmark(sym);
};
window.submitDivBenchmarkSearch = async function(raw) {
  const term = String(raw || '').trim();
  if (!term) return;
  const first = document.querySelector('#div-bm-dd .div-bm-opt');
  if (first && first.dataset.sym) return pickDivBenchmark(first.dataset.sym);
  try {
    const r = await fetch('/portfolio/api/search?q=' + encodeURIComponent(term));
    const data = r.ok ? await r.json() : [];
    const rawArr = Array.isArray(data) ? data : (data.results || data.quotes || data.items || []);
    const hit = rawArr.find(x => x && x.symbol && (!x.asset_type || x.asset_type === 'Stock' || x.asset_type === 'ETF')) || rawArr.find(x => x && x.symbol);
    if (hit && hit.symbol) return pickDivBenchmark(hit.symbol);
  } catch (_) {}
  await pickDivBenchmark(term.toUpperCase());
};

window.openDividendModal = async function(sym) {
  const bg = document.getElementById('div-modal-bg');
  if (!bg) return;
  window.activeDivPrimary = String(sym || 'MSFT').toUpperCase();
  window.activeDivBenchmark = window.activeDivPrimary === 'MSFT' ? 'AAPL' : 'MSFT';
  if (!window.divModalScope) window.divModalScope = window.hubDivScope || 'holdings';
  document.querySelectorAll('[data-div-mscope]').forEach(b => { b.style.color = b.dataset.divMscope === window.divModalScope ? '#0284c7' : '#64748b'; });
  const gl = document.getElementById('div-modal-glider');
  if (gl) gl.style.transform = window.divModalScope === 'global' ? 'translateX(100%)' : 'translateX(0%)';
  const sel = document.getElementById('div-bm-select');
  if (sel) {
    const dynSyms = Array.from(new Set([
      ...(window.hubDivCache?.holdings || []).map(x => String(x.symbol || '').toUpperCase()),
      ...(window.hubDivCache?.global || []).map(x => String(x.symbol || '').toUpperCase()),
    ])).filter(s => s && s !== window.activeDivPrimary);
    sel.innerHTML = '<option value="">Select peer...</option>' + dynSyms.map(s => '<option value="' + escH(s) + '">' + escH(s) + '</option>').join('');
    if (dynSyms.includes(window.activeDivBenchmark)) sel.value = window.activeDivBenchmark;
  }
  bg.classList.add('open');
  await renderDividendModalContent(window.activeDivPrimary, window.activeDivBenchmark);
};
async function renderDividendModalContent(primarySym, benchSym) {
  if (typeof syncDivSyncBtnVisibility === 'function') syncDivSyncBtnVisibility();
  const isLt = document.documentElement.classList.contains('light-theme');
  const txtMain = isLt ? '#0f172a' : '#f8fafc', txtSub = isLt ? '#475569' : '#cbd5e1', gridCol = isLt ? '#e2e8f0' : '#1e293b', ringBg = isLt ? '#e2e8f0' : '#1e293b', barCol = isLt ? '#059669' : '#10b981', bmCol = isLt ? '#0284c7' : '#38bdf8';
  const titleEl = document.getElementById('div-modal-title'), subEl = document.getElementById('div-modal-sub'), donut = document.getElementById('div-an-donut'), leg = document.getElementById('div-an-legend'), kpiEl = document.getElementById('div-an-kpis'), chartTitle = document.getElementById('div-chart-title'), chartSum = document.getElementById('div-chart-summary'), svg = document.getElementById('div-hist-svg');
  if (titleEl) titleEl.textContent = primarySym + ' — Dividend Analytics & Peer Benchmark';
  if (subEl) subEl.textContent = 'Comparing ' + primarySym + ' vs. ' + benchSym + ' · Income allocation, payout history & yield metrics';
  const [pProf, bProf] = await Promise.all([fetchDividendProfile(primarySym), fetchDividendProfile(benchSym)]);
  if (!pProf) return;
  const palette = ['#0284c7', '#10b981', '#f59e0b', '#8b5cf6', '#ec4899', '#14b8a6'];
  const scopeRows = window.hubDivCache[window.divModalScope || 'holdings'] || [];
  const incomeEntries = scopeRows.map(r => {
    const s = String(r.symbol || '').toUpperCase();
    const hMatch = Object.values(holdingsMap || {}).find(h => String(h.symbol || '').toUpperCase() === s && h.status === 'OPEN');
    const qty = hMatch ? Math.max(1, Number(hMatch.quantity) || 1) : 10;
    return [s, Math.max(0.01, Number(r.annual_rate || (Number(r.amount || 0) * 4) || 0) * qty)];
  }).sort((a, b) => b[1] - a[1]);
  const totalInc = incomeEntries.reduce((acc, x) => acc + x[1], 0);
  if (donut && leg) {
    if (!incomeEntries.length || totalInc <= 0) {
      donut.innerHTML = '<circle cx="68" cy="68" r="48" fill="none" stroke="' + ringBg + '" stroke-width="18"/><text x="68" y="72" text-anchor="middle" fill="' + txtSub + '" font-size="11">No div data</text>';
      leg.innerHTML = '<div style="color:' + txtSub + ';font-size:0.8rem">Switch to Global to compare dividend leaders.</div>';
    } else {
      const r = 48, cx = 68, cy = 68, circ = 2 * Math.PI * r;
      let acc = 0;
      const rings = incomeEntries.map(([k, v], idx) => { const frac = v / totalInc, dash = frac * circ, off = -acc * circ; acc += frac; return '<circle cx="' + cx + '" cy="' + cy + '" r="' + r + '" fill="none" stroke="' + palette[idx % palette.length] + '" stroke-width="' + (k === primarySym ? '21' : '18') + '" stroke-dasharray="' + dash.toFixed(2) + ' ' + circ.toFixed(2) + '" stroke-dashoffset="' + off.toFixed(2) + '" transform="rotate(-90 ' + cx + ' ' + cy + ')"/>'; }).join('');
      donut.innerHTML = rings + '<text x="68" y="65" text-anchor="middle" fill="' + txtSub + '" font-size="11">Est. Annual</text><text x="68" y="82" text-anchor="middle" fill="' + txtMain + '" font-size="13.5" font-weight="700">$' + totalInc.toFixed(0) + '/yr</text>';
      leg.innerHTML = incomeEntries.slice(0, 5).map(([k, v], idx) => '<div class="an-leg-item" data-sym="' + escH(k) + '" onclick="openDividendModal(this.dataset.sym)" style="cursor:pointer"><span style="display:inline-flex;align-items:center;gap:0.45rem;min-width:0;flex:1"><span style="width:9px;height:9px;border-radius:2px;background:' + palette[idx % palette.length] + ';flex-shrink:0"></span><strong style="color:' + (k === primarySym ? bmCol : txtMain) + ';overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' + escH(k) + '</strong></span><span style="color:' + txtSub + ';white-space:nowrap;margin-left:auto;text-align:right;font-variant-numeric:tabular-nums">' + ((v / totalInc) * 100).toFixed(1) + '% <span style="opacity:0.45;margin:0 0.2rem">|</span> $' + v.toFixed(2) + '</span></div>').join('');
    }
  }
  if (kpiEl) {
    const pCagr = pProf.history.length >= 2 && Number(pProf.history[0].amount) > 0 ? (((Number(pProf.history[pProf.history.length - 1].amount) - Number(pProf.history[0].amount)) / Number(pProf.history[0].amount)) * 100) : 0;
    const bYield = bProf ? bProf.yieldPct : 0, yDiff = pProf.yieldPct - bYield;
    const eqInc = pProf.price > 0 ? (10000 / pProf.price) * pProf.annualRate : (10000 * pProf.yieldPct / 100);
    const bmInc = bProf && bProf.price > 0 ? (10000 / bProf.price) * bProf.annualRate : (10000 * bYield / 100);
    const boxSt = 'background:' + (isLt ? '#ffffff' : '#0f172a') + ';border:1px solid ' + gridCol + ';border-radius:0.55rem;padding:0.58rem 0.68rem;display:flex;flex-direction:column;gap:0.22rem';
    kpiEl.innerHTML =
      '<div style="' + boxSt + '"><span style="font-size:0.72rem;color:' + txtSub + ';font-weight:600">' + escH(primarySym) + ' Forward Yield</span><strong class="pos" style="font-size:0.92rem">' + pProf.yieldPct.toFixed(2) + '% · ' + fmtCcy(pProf.annualRate.toFixed(2), pProf.currency) + '/yr</strong></div>' +
      '<div style="' + boxSt + '"><span style="font-size:0.72rem;color:' + txtSub + ';font-weight:600">vs. ' + escH(benchSym) + ' Yield Spread</span><strong class="' + (yDiff >= 0 ? 'pos' : 'neg') + '" style="font-size:0.92rem">' + bYield.toFixed(2) + '% (' + (yDiff >= 0 ? '+' : '') + yDiff.toFixed(2) + '%)</strong></div>' +
      '<div style="' + boxSt + '"><span style="font-size:0.72rem;color:' + txtSub + ';font-weight:600">Payout Growth (' + escH(pProf.freq) + ')</span><strong class="' + (pCagr >= 0 ? 'pos' : 'neg') + '" style="font-size:0.92rem">' + (pCagr >= 0 ? '+' : '') + pCagr.toFixed(1) + '%</strong></div>' +
      '<div style="' + boxSt + '"><span style="font-size:0.72rem;color:' + txtSub + ';font-weight:600">$10k Capital Est. Income</span><strong style="font-size:0.92rem;color:' + txtMain + '">$' + eqInc.toFixed(0) + '/yr vs $' + bmInc.toFixed(0) + '/yr</strong></div>';
  }
  const rng = window.divChartRange || '3mo';
  if (chartTitle) chartTitle.textContent = primarySym + ' vs. ' + benchSym + ' (' + rng.toUpperCase() + ')';
  if (svg) {
    const [hP, hB] = await Promise.all([
      fetch('/portfolio/api/history?symbol=' + encodeURIComponent(primarySym) + '&asset_type=Stock&range=' + encodeURIComponent(rng)).then(r => r.ok ? r.json() : null).catch(() => null),
      fetch('/portfolio/api/history?symbol=' + encodeURIComponent(benchSym) + '&asset_type=Stock&range=' + encodeURIComponent(rng)).then(r => r.ok ? r.json() : null).catch(() => null),
    ]);
    const pRaw = (hP && Array.isArray(hP.points) ? hP.points : []).filter(p => Number(p.close || 0) > 0);
    const bRaw = (hB && Array.isArray(hB.points) ? hB.points : []).filter(p => Number(p.close || 0) > 0);
    if (pRaw.length < 2) {
      svg.innerHTML = '<text x="50%" y="50%" text-anchor="middle" fill="' + txtSub + '" font-size="12">No historical curve points for ' + escH(primarySym) + '</text>';
      if (chartSum) chartSum.textContent = '';
      return;
    }
    const pBase = Number(pRaw[0].close);
    const pPct = pRaw.map(p => ({ ts: Number(p.ts || 0), pct: ((Number(p.close) - pBase) / pBase) * 100 }));
    const bBase = bRaw.length ? Number(bRaw[0].close) : 0;
    const bPct = bBase > 0 ? bRaw.map(p => ({ ts: Number(p.ts || 0), pct: ((Number(p.close) - bBase) / bBase) * 100 })) : [];

    const lastP = pPct[pPct.length - 1].pct;
    const lastB = bPct.length ? bPct[bPct.length - 1].pct : 0;
    const diff = lastP - lastB;
    const pCol = lastP >= 0 ? (isLt ? '#059669' : '#4ade80') : '#f87171';
    const dCol = diff >= 0 ? (isLt ? '#059669' : '#4ade80') : '#f87171';
    if (chartSum) {
      chartSum.innerHTML =
        '<span style="color:' + pCol + ';font-weight:700">' + escH(primarySym) + ' ' + (lastP >= 0 ? '+' : '') + lastP.toFixed(2) + '%</span>' +
        (bPct.length ? ' | <span style="color:#f59e0b;font-weight:700">' + escH(benchSym) + ' ' + (lastB >= 0 ? '+' : '') + lastB.toFixed(2) + '%</span> | <span style="color:' + dCol + ';font-weight:700">Spread ' + (diff >= 0 ? '+' : '') + diff.toFixed(2) + '%</span>' : '');
    }

    const allV = [...pPct.map(x => x.pct), ...bPct.map(x => x.pct)];
    const minV = Math.min(...allV, 0), maxV = Math.max(...allV, 0);
    const padV = Math.max(0.8, (maxV - minV) * 0.14);
    const lo = minV - padV, hi = maxV + padV, span = Math.max(0.5, hi - lo);
    const isMob = window.innerWidth <= 680;
    const W = isMob ? 360 : 640, H = isMob ? 250 : 225;
    svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
    const padL = 10, padR = isMob ? 50 : 56, padT = 28, padB = 28, plotW = W - padL - padR, plotH = H - padT - padB;
    const fSz = isMob ? '11.5' : '10.5';
    const yOf = v => padT + plotH - ((v - lo) / span) * plotH;

    let grid = '<g transform="translate(12,15)">' +
      '<line x1="0" y1="-3" x2="16" y2="-3" stroke="' + barCol + '" stroke-width="2.8"/><text x="21" y="1" fill="' + txtMain + '" font-size="' + fSz + '" font-weight="700">' + escH(primarySym) + '</text>' +
      (bPct.length ? '<line x1="90" y1="-3" x2="106" y2="-3" stroke="#f59e0b" stroke-width="2.8"/><text x="111" y="1" fill="#f59e0b" font-size="' + fSz + '" font-weight="700">' + escH(benchSym) + ' (Benchmark)</text>' : '') +
      '</g>';
    for (let k = 0; k <= 4; k++) {
      const val = lo + (span * k) / 4, y = yOf(val).toFixed(1);
      grid += '<line x1="' + padL + '" y1="' + y + '" x2="' + (W - padR) + '" y2="' + y + '" stroke="' + gridCol + '" stroke-width="1"/>' +
              '<text x="' + (W - padR + 5) + '" y="' + (Number(y) + 4).toFixed(1) + '" fill="' + txtSub + '" font-size="' + fSz + '" font-weight="600">' + (val >= 0 ? '+' : '') + val.toFixed(1) + '%</text>';
    }
    const zeroY = yOf(0);
    if (zeroY >= padT && zeroY <= padT + plotH) {
      grid += '<line x1="' + padL + '" y1="' + zeroY.toFixed(1) + '" x2="' + (W - padR) + '" y2="' + zeroY.toFixed(1) + '" stroke="' + (isLt ? '#94a3b8' : '#475569') + '" stroke-width="1" stroke-dasharray="3,3"/>';
    }

    const toPts = arr => arr.map((pt, i) => (padL + (i / Math.max(1, arr.length - 1)) * plotW).toFixed(1) + ',' + yOf(pt.pct).toFixed(1)).join(' ');
    const pLine = '<polyline fill="none" stroke="' + barCol + '" stroke-width="2.8" points="' + toPts(pPct) + '"/>';
    const bLine = bPct.length > 1 ? '<polyline fill="none" stroke="#f59e0b" stroke-width="2.7" points="' + toPts(bPct) + '"/>' : '';

    const xTicks = [0, Math.floor((pPct.length - 1) / 2), pPct.length - 1].filter((v, idx, a) => a.indexOf(v) === idx).map(idx => {
      const x = padL + (idx / Math.max(1, pPct.length - 1)) * plotW;
      const dStr = pPct[idx].ts ? new Date(pPct[idx].ts * 1000).toISOString().slice(5, 10) : '';
      return '<text x="' + x.toFixed(1) + '" y="' + (H - 8) + '" text-anchor="middle" fill="' + txtSub + '" font-size="10" font-weight="600">' + dStr + '</text>';
    }).join('');

    svg.innerHTML = grid + xTicks + bLine + pLine;
  }
}

window.mktScope = window.mktScope || 'global';
window.mktCat = window.mktCat || 'ALL';
window.mktItemsCache = window.mktItemsCache || { holdings: [], global: [] };
window.mktSelectedIdx = 0;
window.openMarketplaceNewsSection = async function() {
  trackPageView('Pulse');
  window._setupPrompted = true;
  const tb = document.getElementById('app-top-bar'); if (tb) tb.style.display = 'flex';
  ['onboarding-view', 'account-settings-view', 'create-portfolio-view', 'analytics-view', 'dashboard-main', 'portfolio-bar', 'demo-banner'].forEach(id => {
    const el = document.getElementById(id); if (el) el.style.display = 'none';
  });
  const mv = document.getElementById('marketplace-view');
  const appScr = document.getElementById('app-screen');
  if (appScr && mv && mv.parentElement !== appScr) appScr.appendChild(mv);
  if (mv) mv.style.display = 'block';
  updatePsToggleBtn('marketplace');
  sessionStorage.setItem('ui_view', 'marketplace');
  setMarketplaceScope(window.mktScope);
  await loadMarketplaceView(!window.mktItemsCache.holdings.length);
};

window.setMarketplaceScope = function(sc) {
  window.mktScope = sc === 'global' ? 'global' : 'holdings';
  window.mktFxFilter = '';
  const g = document.getElementById('mkt-scope-glider');
  if (g) g.style.transform = window.mktScope === 'global' ? 'translateX(100%)' : 'translateX(0%)';
  document.querySelectorAll('[data-mkt-scope]').forEach(b => { b.style.color = b.dataset.mktScope === window.mktScope ? '#0284c7' : '#64748b'; });
  window.mktSelectedIdx = 0;
  if (window.mktScope === 'holdings' && !window.mktItemsCache.holdings.length) { loadMarketplaceView(true); return; }
  renderMarketplaceFeed();
};

window.setMarketplaceCat = function(cat) {
  window.mktCat = cat || 'ALL';
  window.mktFxFilter = '';
  document.querySelectorAll('#mkt-cat-bar [data-mkt-cat]').forEach(b => b.classList.toggle('active', b.dataset.mktCat === window.mktCat));
  window.mktSelectedIdx = 0;
  renderMarketplaceFeed();
};

function classifyMktItem(it) {
  if (it.kind === 'CALL') return 'CALLS';
  if (it.kind === 'CALENDAR') return 'CALENDAR';
  if (it.kind === 'MACRO') return 'MACRO';
  const txt = ((it.title || '') + ' ' + (it.summary || '') + ' ' + (it.symbol || '')).toUpperCase();
  if (/\b(EARNINGS CALL|TRANSCRIPT|Q[1-4]\s+(RESULTS|EARNINGS|REVENUE)|EPS ESTIMATE|GUIDANCE)\b/.test(txt)) return 'CALLS';
  if (/BTC|ETH|SOL|CRYPTO|BITCOIN|ETHEREUM/.test(txt)) return 'CRYPTO';
  if (/USD|EUR|JPY|GBP|FED|ECB|BOJ|BOE|INFLATION|CPI|PPI|PMI|GDP|NFP|FOMC|PAYROLL|UNEMPLOYMENT|AVERAGE HOURLY|RETAIL SALES|TREASURY|RATE|YIELD|TARIFF|ECONOM|GOLD|OIL|CRUDE|BRENT|SILVER|GAS|GSPC|IXIC|DJI|S&P|NASDAQ|DOW/.test(txt)) return 'MACRO';
  return 'EQUITIES';
}

function detectStoryTicker(text, heldSyms) {
  const up = String(text || '').toUpperCase();
  const heldHit = (heldSyms || []).find(s => {
    const clean = s.replace(/^[^A-Z0-9]+/i, '');
    return clean.length >= 2 && new RegExp('\\b' + clean.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\b').test(up);
  });
  if (heldHit) return heldHit;
  const kwMap = [
    [/\bAPPLE\b|\bAAPL\b|\bIPHONE\b/, 'AAPL'], [/\bMICROSOFT\b|\bMSFT\b|\bAZURE\b/, 'MSFT'],
    [/\bNVIDIA\b|\bNVDA\b/, 'NVDA'], [/\bTESLA\b|\bTSLA\b/, 'TSLA'],
    [/\bAMAZON\b|\bAMZN\b|\bAWS\b/, 'AMZN'], [/\bALPHABET\b|\bGOOGLE\b|\bGOOGL\b/, 'GOOGL'],
    [/\bMETA\b|\bFACEBOOK\b/, 'META'], [/\bNETFLIX\b|\bNFLX\b/, 'NFLX'], [/\bAMD\b/, 'AMD'],
    [/\bBITCOIN\b|\bBTC\b/, 'BTC-USD'], [/\bETHEREUM\b|\bETH\b/, 'ETH-USD'], [/\bSOLANA\b|\bSOL\b/, 'SOL-USD'],
    [/\bEUR\/USD\b|\bEURUSD\b|\bEURO\b|\bECB\b/, 'EURUSD'], [/\bUSD\/JPY\b|\bUSDJPY\b|\bYEN\b|\bBOJ\b/, 'USDJPY'],
    [/\bGBP\/USD\b|\bGBPUSD\b|\bSTERLING\b|\bBOE\b/, 'GBPUSD'], [/\bGOLD\b|\bXAU\b/, 'GC=F'],
    [/\bOIL\b|\bCRUDE\b|\bWTI\b|\bBRENT\b/, 'CL=F'], [/\bS&P 500\b|\bSPX\b/, '^GSPC'], [/\bNASDAQ\b|\bQQQ\b/, '^IXIC']
  ];
  for (const [rx, sym] of kwMap) { if (rx.test(up)) return sym; }
  return '';
}

window.loadMarketplaceView = async function(force) {
  const feedEl = document.getElementById('mkt-feed-list');
  if (!feedEl) return;
  if (!force) {
    if (!window.mktItemsCache.global.length) {
      try { const sc = JSON.parse(sessionStorage.getItem('mkt_feed_cache_v10') || 'null'); if (sc && (Date.now() - sc.ts) < 300000 && Array.isArray(sc.global) && sc.global.length && Array.isArray(sc.holdings) && sc.holdings.length) { window.mktItemsCache.global = sc.global; window.mktItemsCache.holdings = sc.holdings; } } catch (_) {}
    }
    if (window.mktItemsCache.global.length) { if (window.mktScope === 'holdings' && !window.mktItemsCache.holdings.length) { window.setMarketplaceScope('global'); return; } renderMarketplaceFeed(); return; }
  }
  feedEl.innerHTML = '<div style="font-size:0.84rem;color:#94a3b8;padding:0.75rem 0">Loading live market briefings &amp; transcripts...</div>';
  let hList = Object.values(holdingsMap || {}).filter(h => h && !String(h.id).startsWith('__'));
  if (!hList.length) {
    try { const pidQ = window.activePortfolioId ? ('?portfolio_id=' + encodeURIComponent(window.activePortfolioId)) : ''; const hr = await fetch('/portfolio/api/portfolio' + pidQ); if (hr.ok) { const hd = await hr.json(); hList = Array.isArray(hd) ? hd : (hd.holdings || []); } } catch (_) {}
  }
  const syms = Array.from(new Set(hList.map(h => String(h.symbol || '').toUpperCase()).filter(Boolean)));
  const qHold = syms.length ? syms.slice(0, 10).join(',') : 'MSFT,AAPL,NVDA,EURUSD,USDJPY,BTC-USD';
  try {
    const heldReqs = syms.slice(0, 6).map(s => fetch('/portfolio/api/news?symbol=' + encodeURIComponent(s)).then(r => r.ok ? r.json() : []).catch(() => []));
    const [rNews, rCallsNews, rIntel, ...heldArrs] = await Promise.all([
      fetch('/portfolio/api/news'),
      fetch('/portfolio/api/news?symbol=AAPL,MSFT,NVDA,AMZN,GOOGL,META,TSLA,JPM'),
      fetch('/portfolio/api/market-intel?symbols=' + encodeURIComponent(qHold)),
      ...heldReqs
    ]);
    const newsArr = rNews.ok ? (await rNews.json()) : [];
    const callsArr = rCallsNews.ok ? (await rCallsNews.json()) : [];
    const toItem = (n, forcedSym) => {
      const rawT = String(n.title || '').trim();
      const rawS = String(n.summary || n.snippet || '').replace(/<[^>]*>/g, '').trim();
      const cleanS = (rawS && rawS.toLowerCase() !== rawT.toLowerCase()) ? rawS : '';
      const rawSym = String((Array.isArray(n.related_symbols) && n.related_symbols[0]) || n.symbol || '').toUpperCase();
      const detected = (rawSym && rawSym !== 'MARKET') ? rawSym : detectStoryTicker(rawT + ' ' + cleanS, syms);
      const hitSym = detected || forcedSym;
      const rawImg = String(n.image || n.thumbnail || '').trim();
      const isGenericLogo = !rawImg || /yahoo_default_logo|yahoo_finance_en-US|apiv2\/social\/images/i.test(rawImg);
      const tsStr = n.pub_date && typeof fmtAgo === 'function' ? fmtAgo(n.pub_date) : (n.published || n.time || 'Today');
      return { kind: 'NEWS', title: rawT, summary: cleanS, source: n.publisher || n.source || 'Market Wire', time: tsStr, url: n.link || n.url || '', thumb: isGenericLogo ? '' : rawImg, symbol: hitSym };
    };
    const webCalls = (Array.isArray(callsArr) ? callsArr : (callsArr.items || callsArr.news || [])).map(n => toItem(n, '')).filter(it => /\b(EARNINGS|Q[1-4]|QUARTERLY|GUIDANCE|REVENUE|EPS|RESULTS|CALL|TRANSCRIPT|OUTLOOK|PROFIT)\b/i.test(it.title + ' ' + it.summary)).slice(0, 12).map(it => ({ ...it, kind: 'CALL' }));
    const intel = rIntel.ok ? (await rIntel.json()) : {};
    const normNews = sortNewsByDate(Array.isArray(newsArr) ? newsArr : (newsArr.items || newsArr.news || [])).map(n => toItem(n, ''));
    const trCalls = (intel.transcripts || []).map(c => ({ kind: 'CALL', title: fmtInstrumentLabel(c.symbol) + ' — Q' + (c.quarter || '') + ' ' + (c.year || '') + ' Earnings Call', summary: String(c.snippet || c.summary || '').trim(), source: 'Executive Transcript', time: c.date || 'Recent', url: '', thumb: '', symbol: String(c.symbol || '').toUpperCase() }));
    const evCalls = (intel.macro_events || []).filter(e => typeof e.eps_est === 'number' && e.instrument && !String(e.instrument).includes(',')).slice(0, 12).map(e => { const s = String(e.instrument || '').trim().toUpperCase(); const lbl = fmtInstrumentLabel(s); return { kind: 'CALL', title: lbl + ' — ' + String(e.title || 'Quarterly Earnings Release'), summary: 'Consensus EPS Estimate: $' + e.eps_est.toFixed(2), source: 'Earnings Calendar', time: [e.date, e.time_eet ? (e.time_eet + ' EET') : ''].filter(Boolean).join(' · ') || 'Upcoming', url: '', thumb: '', symbol: s }; });
    const normCalls = [...trCalls, ...evCalls, ...webCalls];
    const macroItems = (intel.macro_events || []).filter(e => typeof e.eps_est !== 'number').slice(0, 12).map(e => { const ccy = String(e.ccy || 'MACRO').toUpperCase(); const est = [e.consensus ? ('Forecast: ' + e.consensus) : '', e.previous ? ('Prior: ' + e.previous) : ''].filter(Boolean).join(' · '); return { kind: 'CALENDAR', title: ccy + ' — ' + String(e.title || 'Economic Release'), summary: est || ('Scheduled ' + ccy + ' macroeconomic indicator release.'), source: 'Economic Calendar', time: [e.date, e.time_eet ? (e.time_eet + ' EET') : ''].filter(Boolean).join(' · ') || 'Upcoming', url: '', thumb: '', symbol: ccy }; });
    const seenHold = new Set(), symItems = [];
    heldArrs.forEach((arr, i) => {
      (Array.isArray(arr) ? arr : (arr.items || arr.news || [])).slice(0, 5).forEach(n => {
        const it = toItem(n, syms[i]);
        if (it.title && !seenHold.has(it.title)) { seenHold.add(it.title); symItems.push(it); }
      });
    });
    const globalAll = [...normCalls, ...normNews, ...macroItems];
    const symSet = new Set(syms.map(s => s.replace(/^[^A-Z0-9]+/i, '')));
    const holdNames = syms.map(s => fmtInstrumentLabel(s).toUpperCase()).filter(n => n.length >= 3);
    const matchedGlobal = globalAll.filter(it => !seenHold.has(it.title) && ((it.symbol && symSet.has(it.symbol.replace(/^[^A-Z0-9]+/i, ''))) || holdNames.some(nm => ((it.title || '') + ' ' + (it.summary || '')).toUpperCase().includes(nm))));
    const holdAll = [...symItems, ...matchedGlobal, ...trCalls];
    window.mktItemsCache.global = globalAll;
    window.mktItemsCache.holdings = holdAll;
    try { sessionStorage.setItem('mkt_feed_cache_v10', JSON.stringify({ ts: Date.now(), global: globalAll, holdings: holdAll })); } catch (_) {}
    if (window.mktScope === 'holdings' && !holdAll.length && globalAll.length) { window.setMarketplaceScope('global'); return; }
    renderMarketplaceFeed();
  } catch (_) { feedEl.innerHTML = '<div class="inv-row"><span>Unable to load marketplace feed right now.</span></div>'; }
};

window.selectMarketplaceStory = function(idx) {
  window.mktSelectedIdx = idx;
  renderMarketplaceFeed();
  if (window.innerWidth <= 860) {
    const rp = document.getElementById('mkt-reader-pane');
    if (rp) rp.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }
};

window.mktFxFilter = window.mktFxFilter || '';
window.toggleFxRibbonFilter = function(ccy) {
  window.mktFxFilter = (window.mktFxFilter === ccy) ? '' : ccy;
  renderMarketplaceFeed();
};
window.renderFxStrengthRibbon = async function() {
  const box = document.getElementById('mkt-fx-ribbon');
  if (!box) return;
  box.style.display = 'block';
  let list = window._fxRibCache;
  if (!list) {
    try { const sc = JSON.parse(sessionStorage.getItem('fx_rib_v5') || 'null'); if (sc && (Date.now() - sc.ts) < 300000 && Array.isArray(sc.list) && sc.list.some(x => Math.abs(x.val) > 0.0001)) list = sc.list; } catch (_) {}
  }
  if (!list) {
    const syms = ['EURUSD=X', 'GBPUSD=X', 'USDJPY=X', 'USDCHF=X'];
    const chg = {};
    await Promise.all(syms.map(async s => {
      try {
        const r = await fetch('/portfolio/api/history?symbol=' + encodeURIComponent(s) + '&range=1mo');
        const d = r.ok ? await r.json() : null, pts = (d && d.points) || [];
        const l = pts.length ? pts[pts.length - 1].close : null;
        const pv = pts.length > 1 ? pts[pts.length - 2].close : l;
        chg[s] = (l != null && pv) ? ((l - pv) / pv) * 100 : 0;
      } catch (_) { chg[s] = 0; }
    }));
    const eu = chg['EURUSD=X'] || 0, gu = chg['GBPUSD=X'] || 0, uj = chg['USDJPY=X'] || 0, uc = chg['USDCHF=X'] || 0;
    list = [{ ccy: 'EUR', val: eu }, { ccy: 'GBP', val: gu }, { ccy: 'USD', val: (-eu - gu + uj + uc) / 4 }, { ccy: 'CHF', val: -uc }, { ccy: 'JPY', val: -uj }].sort((a, b) => b.val - a.val);
    if (list.some(x => Math.abs(x.val) > 0.0001)) { window._fxRibCache = list; try { sessionStorage.setItem('fx_rib_v5', JSON.stringify({ ts: Date.now(), list })); } catch (_) {} }
  }
  const curQ = window.mktFxFilter || '';
  box.innerHTML = '<div class="fx-rib-bar"><span class="fx-rib-lbl">FX Strength</span><div class="fx-rib-scroll">' + list.map(x => {
    const pos = x.val >= 0, col = pos ? '#10b981' : '#ef4444', sgn = pos ? '+' : '';
    const act = curQ === x.ccy ? ' active' : '';
    return '<button type="button" class="fx-rib-pill' + act + '" onclick="toggleFxRibbonFilter(\'' + x.ccy + '\')"><span>' + x.ccy + '</span><span style="color:' + col + ';font-variant-numeric:tabular-nums">' + sgn + x.val.toFixed(2) + '%</span></button>';
  }).join('') + '</div></div>';
};
window.renderMarketplaceFeed = function() {
  renderFxStrengthRibbon();
  const feedEl = document.getElementById('mkt-feed-list'), readEl = document.getElementById('mkt-reader-pane');
  if (!feedEl || !readEl) return;
  const raw = window.mktItemsCache[window.mktScope] || [];
  const q = (document.getElementById('mkt-search-inp')?.value || '').trim().toUpperCase();
  const list = raw.filter(it => {
    if (window.mktCat === 'ALL' && classifyMktItem(it) === 'CALENDAR') return false;
    if (window.mktCat !== 'ALL' && classifyMktItem(it) !== window.mktCat) return false;
    if (q && !((it.title || '') + ' ' + (it.symbol || '') + ' ' + (it.summary || '')).toUpperCase().includes(q)) return false;
    if (window.mktFxFilter) {
      const rxM = { EUR: /\b(EUR|EURO|ECB)\b/i, GBP: /\b(GBP|STERLING|POUND|BOE)\b/i, USD: /\b(USD|DOLLAR|FED|FOMC)\b/i, JPY: /\b(JPY|YEN|BOJ)\b/i, CHF: /\b(CHF|FRANC|SNB|SWISS)\b/i };
      const rx = rxM[window.mktFxFilter];
      if (rx && !rx.test((it.title || '') + ' ' + (it.summary || '') + ' ' + (it.symbol || ''))) return false;
    }
    return true;
  });
  if (!list.length) {
    feedEl.innerHTML = '<div style="padding:1rem 0;font-size:0.84rem;color:#94a3b8">No stories match this filter. Try switching to Global Pulse or All.</div>';
    readEl.innerHTML = '<div style="font-size:0.84rem;color:#94a3b8">Select a category with active stories to inspect details.</div>';
    return;
  }
  const sel = Math.min(window.mktSelectedIdx || 0, list.length - 1);
  feedEl.innerHTML = list.map((it, idx) => {
    const act = idx === sel;
    const cat = classifyMktItem(it);
    const rawBadge = String(it.symbol || (it.kind === 'CALL' ? 'EARNINGS CALL' : cat)).replace(/^[^A-Z0-9]+/i, '');
    const badgeTxt = it.symbol ? fmtInstrumentLabel(it.symbol) : rawBadge;
    const snip = it.summary ? (it.summary.length > 135 ? it.summary.slice(0, 132) + '…' : it.summary) : '';
    const tileLbl = (it.symbol ? fmtInstrumentLabel(it.symbol) : cat).replace(/^[^A-Z0-9]+/i, '');
    const isCal = cat === 'CALENDAR';
    const dtM = String(it.time || '').match(/(\d{4})-(\d{2})-(\d{2})/);
    const tmM = String(it.time || '').match(/(\d{2}:\d{2})\s*EET/i);
    const mNames = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
    const calDt = dtM ? ((mNames[parseInt(dtM[2], 10) - 1] || '') + ' ' + parseInt(dtM[3], 10)) : 'Upcoming';
    const calTm = tmM ? (tmM[1] + ' EET · ' + calDt) : calDt;
    const fallbackTile = isCal ? '' : '<div style="width:78px;height:58px;border-radius:0.52rem;flex-shrink:0;background:linear-gradient(145deg,rgba(2,132,199,0.14),rgba(15,23,42,0.35));border:1px solid rgba(148,163,184,0.2);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px"><span style="font-size:0.7rem;font-weight:800;letter-spacing:0.03em;color:#38bdf8">' + escH(tileLbl.slice(0, 7)) + '</span><span style="font-size:0.58rem;font-weight:600;color:#94a3b8;text-transform:uppercase">' + escH(cat) + '</span></div>';
    const thumbHtml = isCal ? '' : (it.thumb ? '<div style="width:78px;height:58px;flex-shrink:0;border-radius:0.52rem;overflow:hidden;border:1px solid rgba(148,163,184,0.2)"><img src="' + escH(it.thumb) + '" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.parentNode.outerHTML=this.dataset.fb" data-fb="' + escH(fallbackTile) + '" style="width:78px;height:58px;object-fit:cover;display:block"></div>' : fallbackTile);
    const calTitle = String(it.title || '').replace(/^[A-Z]{3}\s*[—-]\s*/, '');
    const topMeta = isCal ? ('<div style="display:flex;align-items:center;gap:0.45rem;margin-bottom:0.25rem"><span style="font-size:0.78rem;font-weight:700;font-variant-numeric:tabular-nums;opacity:0.85">' + escH(calTm) + '</span><span class="pill inst-ccy-pill" style="margin:0;padding:0.1rem 0.48rem;font-size:0.68rem;font-weight:700">' + escH(tileLbl) + '</span></div>') : ('<div style="margin-bottom:0.26rem"><strong style="font-size:0.84rem;color:#38bdf8">' + escH(badgeTxt) + '</strong></div>');
    const calMetrics = isCal ? ('<div class="mkt-cal-metrics" style="text-align:right;flex-shrink:0;display:flex;flex-direction:column;justify-content:center;gap:0.22rem;min-width:118px">' + (snip ? snip.split('·').map(s => '<span class="mkt-cal-pill" style="font-size:0.76rem;font-weight:600;font-variant-numeric:tabular-nums">' + escH(s.trim()) + '</span>').join('') : '<span class="mkt-cal-pill" style="font-size:0.74rem;opacity:0.72">Scheduled</span>') + '</div>') : '';
    return '<div onclick="selectMarketplaceStory(' + idx + ')" class="' + (isCal ? 'mkt-cal-row' : 'mkt-news-row') + '" style="display:flex;justify-content:space-between;align-items:center;gap:0.85rem;padding:0.85rem 0.85rem;border-bottom:1px solid rgba(148,163,184,0.14);cursor:pointer;border-radius:0.6rem;transition:background .15s;background:' + (act ? 'rgba(2,132,199,0.12)' : 'transparent') + '">' +
      '<div style="min-width:0;flex:1">' +
        topMeta +
        '<div style="font-size:0.96rem;font-weight:700;line-height:1.38;margin-bottom:' + (!isCal && snip ? '0.32rem' : '0') + '">' + escH(isCal ? calTitle : it.title) + '</div>' +
        (!isCal && snip ? '<div style="font-size:0.86rem;opacity:0.9;line-height:1.48;margin-bottom:0.48rem">' + escH(snip) + '</div>' : '') +
        (isCal ? '' : ('<div class="news-ftr"><span class="news-ftr-left"><span class="news-pub-name">' + escH(fmtNewsPublisher(it.source, it.url)) + '</span>' + (it.time ? '<span class="news-time-lbl">' + escH(it.time) + '</span>' : '') + '</span>' + (it.url ? '<a href="' + escH(it.url) + '" target="_blank" rel="noopener noreferrer" onclick="event.stopPropagation()" class="news-src-link">Source ↗</a>' : '') + '</div>')) +
      '</div>' +
      (isCal ? calMetrics : thumbHtml) +
    '</div>';
  }).join('');

  const cur = list[sel];
  const rawSymOrig = String(cur.symbol || '');
  const symClean = rawSymOrig.replace(/^[^A-Z0-9]+/i, '');
  const hasRealSym = Boolean(symClean && symClean !== 'MARKET' && /^[A-Z0-9.\-=]{2,12}$/.test(symClean));
  const isFxS = /^[A-Z]{6}$/.test(symClean);
  const isIdxS = rawSymOrig.startsWith('^') || symClean === 'GSPC' || symClean === 'IXIC';
  const isCryS = symClean.endsWith('-USD');
  const isFutS = symClean.endsWith('=F');
  const aType = isIdxS ? 'Index' : (isCryS ? 'Crypto' : (isFxS ? 'Forex' : (isFutS ? 'Commodity' : 'Stock')));
  const heroImg = cur.thumb ? '<img src="' + escH(cur.thumb) + '" alt="" referrerpolicy="no-referrer" onerror="this.style.display=\'none\'" style="width:100%;max-height:190px;object-fit:cover;border-radius:0.6rem;margin-bottom:0.75rem;border:1px solid rgba(148,163,184,0.18)">' : '';
  const heldObj = hasRealSym ? Object.values(holdingsMap || {}).find(h => h && !String(h.id).startsWith('__') && String(h.symbol || '').toUpperCase().replace(/^[^A-Z0-9]+/i, '') === symClean) : null;
  const chartBtn = heldObj
    ? '<button type="button" onclick="openDetail(' + Number(heldObj.id) + ')" style="width:auto;padding:0.48rem 0.9rem;background:#0284c7;color:#fff;border:none;border-radius:0.5rem;font-size:0.78rem;font-weight:700">Open ' + escH(fmtInstrumentLabel(rawSymOrig, heldObj.name)) + ' Position →</button>'
    : '';

  readEl.innerHTML =
    heroImg +
    '<div style="display:flex;align-items:center;justify-content:space-between;gap:0.5rem;margin-bottom:0.55rem;flex-wrap:wrap">' +
      '<strong style="font-size:0.88rem;color:#38bdf8">' + escH(hasRealSym ? fmtInstrumentLabel(rawSymOrig, heldObj && heldObj.name) : classifyMktItem(cur)) + '</strong>' +
      '<span style="font-size:0.77rem;font-weight:600;opacity:0.78">' + escH(fmtNewsPublisher(cur.source, cur.url)) + (cur.time ? ' · ' + escH(cur.time) : '') + '</span>' +
    '</div>' +
    '<strong style="display:block;font-size:1.05rem;line-height:1.4;margin-bottom:0.65rem">' + escH(cur.title) + '</strong>' +
    '<p style="margin:0 0 0.95rem;font-size:0.86rem;line-height:1.6;opacity:0.92">' + escH(cur.summary || 'Key market briefing from ' + cur.source + '. Inspect live price action using the chart shortcut below or open the full article.') + '</p>' +
    '<div style="display:grid;grid-template-columns:' + (chartBtn ? '1fr 1fr' : '1fr') + ';gap:0.55rem;padding-top:0.75rem;border-top:1px solid rgba(148,163,184,0.16)">' +
      (chartBtn ? chartBtn.replace('width:auto;', 'width:100%;justify-content:center;') : '') +
      (cur.url ? '<a href="' + escH(cur.url) + '" target="_blank" rel="noopener noreferrer" style="display:inline-flex;align-items:center;justify-content:center;width:100%;box-sizing:border-box;padding:0.52rem 0.85rem;border:1px solid rgba(148,163,184,0.3);border-radius:0.5rem;font-size:0.8rem;font-weight:600;color:inherit;text-decoration:none;text-align:center">Read on ' + escH(fmtNewsPublisher(cur.source, cur.url)) + ' ↗</a>' : '') +
    '</div>';
};

let seenToastIds = new Set(JSON.parse(sessionStorage.getItem('toasted_notif_ids') || '[]'));
const bootstrappedNotifPfs = new Set();
function showExecToast(n) {
  const st = document.getElementById('toast-stack'); if (!st) return;
  const cls = n.kind === 'SL' ? 't-sl' : (n.kind === 'TP' ? 't-tp' : (n.kind === 'OPENED' ? 't-open' : ''));
  const el = document.createElement('div'); el.className = 'toast-card ' + cls;
  el.innerHTML = '<div style="display:flex;justify-content:space-between;align-items:center;gap:0.5rem;margin-bottom:0.2rem"><strong>' + escH(n.title) + '</strong><button type="button" onclick="this.closest(\'.toast-card\').remove()" style="width:auto;margin:0;padding:0 0.3rem;background:transparent;border:0;color:#94a3b8;font-size:0.78rem">✕</button></div><div class="notif-dd-sub">' + escH(n.body) + '</div>';
  st.appendChild(el); setTimeout(() => { if (el.parentNode) el.remove(); }, 9000);
}
async function pollAlertsAndNotifs(openDrawer) {
  try {
    const pfKey = String(window.activePortfolioId || 'default');
    const npQ = window.activePortfolioId ? ('?portfolio_id=' + encodeURIComponent(window.activePortfolioId)) : '';
    if (openDrawer && window._lastNotifsCache && window._lastAlertsCache && typeof renderNotifDropdownHtml === 'function') {
      renderNotifDropdownHtml(window._lastNotifsCache, window._lastAlertsCache);
    }
    const [nr, ar] = await Promise.all([fetch('/portfolio/api/notifications' + npQ), fetch('/portfolio/api/alerts' + npQ)]);
    if (!nr.ok || !ar.ok) return;
    const notifs = await nr.json(), alerts = await ar.json();
    window._lastNotifsCache = notifs; window._lastAlertsCache = alerts;
    const unreadList = notifs.filter(n => !n.is_read), unread = unreadList.length, b = document.getElementById('notif-badge');
    if (b) { b.textContent = unread > 9 ? '9+' : String(unread); b.style.display = unread > 0 ? 'inline-flex' : 'none'; }
    if (bootstrappedNotifPfs.has(pfKey)) {
      const freshNotifs = notifs.filter(n => !n.is_read && !seenToastIds.has(n.id));
      if (freshNotifs.length > 0 && typeof playNotifChime === 'function') playNotifChime(false);
      freshNotifs.slice(0, 3).reverse().forEach(showExecToast);
    } else {
      bootstrappedNotifPfs.add(pfKey);
    }
    notifs.forEach(n => seenToastIds.add(n.id));
    try { sessionStorage.setItem('toasted_notif_ids', JSON.stringify(Array.from(seenToastIds).slice(-300))); } catch (_) {}
    function renderNotifDropdownHtml(notifs, alerts) {
    const unreadList = notifs.filter(n => !n.is_read), unread = unreadList.length;
    const dd = document.getElementById('notif-dd');
    if (!dd) return;
    const act = alerts.filter(a => a.active);
    const sndMuted = localStorage.getItem('notifSoundMuted') === '1';
    let html = '<div style="display:flex;justify-content:space-between;align-items:center;gap:0.4rem;margin-bottom:0.6rem"><strong class="notif-dd-hdr">Alerts</strong><div style="display:flex;align-items:center;gap:0.35rem"><button type="button" onclick="toggleNotifSound(this)" class="nd-act-btn ' + (sndMuted ? 'snd-off' : 'snd-on') + '" title="Enable or disable alert audio notifications">' + (sndMuted ? 'Sound: Off' : 'Sound: On') + '</button>' + (unread ? '<button type="button" onclick="markAllNotifsRead()" class="nd-act-btn">Mark read</button>' : '') + '<button type="button" onclick="openGlobalAlertModal()" class="nd-act-btn nd-primary">+ New alarm</button></div></div>';
    if (act.length) {
      html += '<div class="notif-dd-sec">Active Price Alerts (' + act.length + ')</div>' + act.map(a => '<div class="nd-box"><span style="flex:1;min-width:0;overflow-wrap:anywhere"><strong>' + escH(fmtInstrumentLabel(a.symbol)) + '</strong> ' + (a.direction === 'BELOW' ? '<span style="color:#dc2626;font-weight:800">Sell @</span> ' : '<span style="color:#16a34a;font-weight:800">Buy @</span> ') + escH(a.target_price) + '</span><button type="button" onclick="removePriceAlert(' + a.id + ')" class="nd-del-btn">✕</button></div>').join('');
    }
    html += '<div class="notif-dd-sec">Unread Executions &amp; Triggers (' + unread + ')</div>';
    html += !unreadList.length ? '<div class="nd-box"><span class="notif-dd-sub">All caught up — view past logs in History.</span></div>' : unreadList.slice(0, 15).map(n => { const isCcy = n.kind === 'TRANSFER' || n.symbol === 'USD' || n.symbol === 'EUR'; const lbl = isCcy ? n.symbol : fmtInstrumentLabel(n.symbol); const t = isCcy ? String(n.title || '') : String(n.title || '').replace(n.symbol, lbl); const bd = isCcy ? String(n.body || '') : String(n.body || '').replace(n.symbol, lbl); return '<div class="nd-box"><div style="flex:1;min-width:0"><div style="font-size:0.88rem;font-weight:700;overflow-wrap:anywhere">' + escH(t) + '</div><div class="notif-dd-sub" style="overflow-wrap:anywhere">' + escH(bd) + '</div></div></div>'; }).join('');
    dd.innerHTML = html;
  }
  const dd = document.getElementById('notif-dd');
  if (dd && (openDrawer || dd.style.display === 'block')) renderNotifDropdownHtml(notifs, alerts);
  } catch (_) {}
}
function toggleNotifDrawer(e) { if (e) e.stopPropagation(); if (typeof userDd !== 'undefined' && userDd) userDd.style.display = 'none'; const dd = document.getElementById('notif-dd'); if (!dd) return; const show = dd.style.display !== 'block'; dd.style.display = show ? 'block' : 'none'; if (show) pollAlertsAndNotifs(true); }
async function markAllNotifsRead() {
  if (Array.isArray(window._lastNotifsCache)) window._lastNotifsCache.forEach(n => { n.is_read = true; });
  const b = document.getElementById('notif-badge'); if (b) { b.textContent = '0'; b.style.display = 'none'; }
  if (typeof renderNotifDropdownHtml === 'function') renderNotifDropdownHtml(window._lastNotifsCache || [], window._lastAlertsCache || []);
  await fetch('/portfolio/api/notifications/read' + (window.activePortfolioId ? ('?portfolio_id=' + encodeURIComponent(window.activePortfolioId)) : ''), { method: 'POST' });
  pollAlertsAndNotifs(true);
}
async function removePriceAlert(id) { await fetch('/portfolio/api/alerts/' + id, { method: 'DELETE' }); pollAlertsAndNotifs(true); }
function getAlertTargetInst() {
  const sym = (typeof activeHolding !== 'undefined' && activeHolding && activeHolding.symbol) || (document.getElementById('d-sym')?.textContent || '').trim();
  const at = (typeof activeHolding !== 'undefined' && activeHolding && activeHolding.asset_type) || 'Stock';
  const px = (typeof activeHolding !== 'undefined' && activeHolding && Number(activeHolding.current_price || activeHolding.avg_buy_price || 0)) || Number(String(document.getElementById('d-px')?.textContent || '').replace(/[^0-9.]/g, '')) || 0;
  return { sym, at, px };
}
let alertModalCtx = { sym: '', at: 'Stock', livePx: 0, pip: 0.01, dp: 2 };
function calcAlertPipSpec(sym, at, px) {
  const s = String(sym || '').toUpperCase();
  if (at === 'Forex' || /^[A-Z]{6}(=X)?$/.test(s)) return s.includes('JPY') ? { pip: 0.01, dp: 3 } : { pip: 0.0001, dp: 5 };
  const has4Dp = px > 0 && (px < 1 || Math.abs(px * 100 - Math.round(px * 100)) > 1e-6);
  if (has4Dp) return { pip: 0.0001, dp: 4 };
  return { pip: 0.01, dp: 2 };
}
function applyAlertCtxPrice(sym, at, px) {
  const { pip, dp } = calcAlertPipSpec(sym, at, px);
  alertModalCtx = { sym, at, livePx: px, pip, dp };
  document.getElementById('am-title').textContent = sym ? ('Set alarm · ' + fmtInstrumentLabel(sym)) : 'Set alarm';
  const sellCard = document.getElementById('am-card-sell');
  const buyCard = document.getElementById('am-card-buy');
  const buyLbl = buyCard ? buyCard.querySelector('div') : null;
  if (isT212Port()) {
    if (sellCard) sellCard.style.display = 'none';
    if (buyCard) { buyCard.style.gridColumn = '1 / -1'; buyCard.classList.add('active'); }
    if (buyLbl) { if (!buyLbl.dataset.orig) buyLbl.dataset.orig = buyLbl.textContent; buyLbl.textContent = 'CURRENT PRICE'; }
    document.getElementById('am-buy-px').textContent = px > 0 ? px.toFixed(dp) : '--';
    document.getElementById('am-dir').value = 'ABOVE';
    document.getElementById('am-px').value = px > 0 ? px.toFixed(dp) : '';
  } else {
    if (sellCard) sellCard.style.display = '';
    if (buyCard) buyCard.style.gridColumn = '';
    if (buyLbl && buyLbl.dataset.orig) buyLbl.textContent = buyLbl.dataset.orig;
    document.getElementById('am-sell-px').textContent = px > 0 ? Math.max(0.00001, px - 10 * pip).toFixed(dp) : '--';
    document.getElementById('am-buy-px').textContent = px > 0 ? (px + 10 * pip).toFixed(dp) : '--';
    selectAlertSide('ABOVE');
  }
}
function selectAlertSide(dir) {
  document.getElementById('am-dir').value = dir;
  if (isT212Port()) {
    document.getElementById('am-card-buy')?.classList.add('active');
    return;
  }
  document.getElementById('am-card-sell')?.classList.toggle('active', dir === 'BELOW');
  document.getElementById('am-card-buy')?.classList.toggle('active', dir === 'ABOVE');
  if (alertModalCtx.livePx > 0) {
    const delta = (dir === 'BELOW' ? -10 : 10) * alertModalCtx.pip;
    document.getElementById('am-px').value = Math.max(0.00001, alertModalCtx.livePx + delta).toFixed(alertModalCtx.dp);
  }
}
function nudgeAlertPips(steps) {
  const inp = document.getElementById('am-px');
  const raw = String(inp?.value || '');
  const cur = Number(raw || alertModalCtx.livePx || 0);
  const dotIdx = raw.indexOf('.');
  const selPos = inp && typeof inp.selectionStart === 'number' ? inp.selectionStart : -1;
  const afterDot = dotIdx !== -1 && selPos > dotIdx;
  const stepUnit = alertModalCtx.at === 'Forex'
    ? alertModalCtx.pip
    : (afterDot ? Math.pow(10, -(alertModalCtx.dp || 2)) : 1);
  const next = Math.max(0.00001, cur + steps * stepUnit);
  const formatted = next.toFixed(alertModalCtx.dp);
  if (inp) {
    inp.value = formatted;
    if (selPos >= 0) {
      const nextDot = formatted.indexOf('.');
      const targetPos = afterDot && nextDot !== -1 ? Math.min(formatted.length, nextDot + (selPos - dotIdx)) : Math.min(formatted.length, selPos);
      try { inp.focus(); inp.setSelectionRange(targetPos, targetPos); } catch (_) {}
    }
  }
  syncAlertSideFromInput();
}
function syncAlertSideFromInput() {
  const v = Number(document.getElementById('am-px').value || 0);
  if (v > 0 && alertModalCtx.livePx > 0) {
    const dir = v < alertModalCtx.livePx ? 'BELOW' : 'ABOVE';
    document.getElementById('am-dir').value = dir;
    if (!isT212Port()) {
      document.getElementById('am-card-sell')?.classList.toggle('active', dir === 'BELOW');
      document.getElementById('am-card-buy')?.classList.toggle('active', dir === 'ABOVE');
    }
  }
}
function openCreateAlertModal() {
  const { sym, at, px } = getAlertTargetInst(); if (!sym) return;
  document.getElementById('am-search-wrap').style.display = 'none';
  document.getElementById('am-note').value = ''; const cc = document.getElementById('am-char-cnt'); if (cc) cc.textContent = '0/140';
  applyAlertCtxPrice(sym, at, px);
  document.getElementById('alert-modal-bg').style.display = 'flex';
}
function openGlobalAlertModal() {
  const dd = document.getElementById('notif-dd'); if (dd) dd.style.display = 'none';
  document.getElementById('am-search-wrap').style.display = 'block';
  document.getElementById('am-search').value = '';
  document.getElementById('am-search-res').style.display = 'none';
  document.getElementById('am-px').value = '';
  document.getElementById('am-note').value = ''; const cc = document.getElementById('am-char-cnt'); if (cc) cc.textContent = '0/140';
  applyAlertCtxPrice('', 'Stock', 0);
  document.getElementById('alert-modal-bg').style.display = 'flex';
  setTimeout(() => document.getElementById('am-search')?.focus(), 50);
}
let amSearchTimer = null;
let amSearchItems = [];
function fmtAlertTicker(it) {
  const sym = String(it.symbol || '').trim().toUpperCase();
  const rawName = String(it.name || '');
  const [mkt, title] = rawName.includes('|') ? rawName.split('|', 2) : ['', rawName];
  const dispSym = sym.includes('.') ? sym : (mkt && /^[A-Z]{2,6}$/.test(mkt.trim()) ? sym + '.' + mkt.trim() : sym);
  return { sym, dispSym, title: title.trim() };
}
function searchAlertSymbol(q) {
  clearTimeout(amSearchTimer);
  const box = document.getElementById('am-search-res');
  const term = String(q || '').trim();
  if (!term) { if (box) box.style.display = 'none'; return; }
  amSearchTimer = setTimeout(async () => {
    try {
      const r = await fetch('/portfolio/api/search?q=' + encodeURIComponent(term));
      if (!r.ok) return;
      const items = await r.json();
      amSearchItems = Array.isArray(items) ? items.slice(0, 8) : [];
      if (!amSearchItems.length) { box.style.display = 'none'; return; }
      box.innerHTML = amSearchItems.map((it, idx) => {
        const { dispSym, title } = fmtAlertTicker(it);
        const pxStr = it.price != null && Number(it.price) > 0 ? (' · ' + Number(it.price)) : '';
        return '<div class="am-srch-item" onclick="pickAlertItem(' + idx + ')"><span style="min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap"><strong>' + escH(dispSym) + '</strong> <span style="color:#94a3b8">' + escH(title) + '</span></span><span style="font-size:0.74rem;color:#94a3b8;flex-shrink:0;margin-left:0.4rem">' + escH((it.asset_type || '') + pxStr) + '</span></div>';
      }).join('');
      box.style.display = 'block';
    } catch (_) {}
  }, 200);
}
async function pickAlertItem(idx) {
  const it = amSearchItems[idx];
  if (!it) return;
  const { sym, dispSym, title } = fmtAlertTicker(it);
  const at = it.asset_type || 'Stock';
  document.getElementById('am-search-res').style.display = 'none';
  document.getElementById('am-search').value = dispSym + (title ? ' — ' + title : '');
  let px = Number(it.price || 0);
  if (!(px > 0)) {
    try {
      const r = await fetch('/portfolio/api/search?q=' + encodeURIComponent(sym));
      if (r.ok) { const arr = await r.json(); const hit = arr.find(x => String(x.symbol || '').toUpperCase() === sym) || arr[0]; if (hit && hit.price != null) px = Number(hit.price); }
    } catch (_) {}
  }
  applyAlertCtxPrice(sym, at, px);
  document.getElementById('am-title').textContent = 'Set alarm · ' + dispSym;
}
function closeCreateAlertModal() { document.getElementById('alert-modal-bg').style.display = 'none'; }
async function submitPriceAlert() {
  const { sym, at } = alertModalCtx.sym ? alertModalCtx : getAlertTargetInst();
  const dir = document.getElementById('am-dir').value;
  const target_price = String(document.getElementById('am-px').value || '').trim();
  const note = String(document.getElementById('am-note').value || '').trim();
  if (!sym || !target_price || Number(target_price) <= 0) return;
  const pid = window.activePortfolioId ? Number(window.activePortfolioId) : null;
  const r = await fetch('/portfolio/api/alerts', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ symbol: sym, asset_type: at, direction: dir, target_price, note, portfolio_id: pid }) });
  if (r.ok) { closeCreateAlertModal(); pollAlertsAndNotifs(false); showExecToast({ kind: 'ALERT', title: 'Price Alert Saved', body: fmtInstrumentLabel(sym) + ' ' + (dir === 'BELOW' ? 'Sell @ ' : 'Buy @ ') + target_price }); }
}
document.addEventListener('click', e => { if (!e.target.closest('.notif-wrap')) { const dd = document.getElementById('notif-dd'); if (dd) dd.style.display = 'none'; } });
setInterval(() => pollAlertsAndNotifs(false), 8000); setTimeout(() => pollAlertsAndNotifs(false), 1200);


function calcOrderNotional(atype, qty, px) {
  const u = atype === 'Forex' ? qty * 100000 : qty;
  return u * px;
}
function getAcctBpCcy() {
  const bVal = typeof baseSel !== 'undefined' && baseSel?.value && baseSel.value !== 'NATIVE' ? baseSel.value : '';
  if (bVal) return bVal.toUpperCase();
  const bpTxt = document.getElementById('trade-bp-bar')?.textContent || '';
  const m = bpTxt.match(/Buying Power:\s*[\d,.-]+\s*([A-Z]{3})/i);
  return (m ? m[1] : (window.activePortfolioCurrency || 'USD')).toUpperCase();
}
function toUserCcy(qAmt, atype, sym, ccy, px) {
  const s = String(sym || '').trim().toUpperCase();
  const c = String(ccy || 'USD').trim().toUpperCase();
  const rFx = Number(window.lastEurUsdRate || 1) || 1;
  let usdAmt = qAmt;
  if (atype === 'Forex' && s.length === 6) {
    const bC = s.slice(0, 3), qC = s.slice(3);
    usdAmt = qC === 'USD' ? qAmt : (bC === 'USD' && px > 0 ? qAmt / px : (bC === 'EUR' && px > 0 ? (qAmt / px) * rFx : qAmt));
  } else {
    usdAmt = c === 'EUR' ? qAmt * rFx : qAmt;
  }
  const uCcy = getAcctBpCcy();
  return uCcy === 'EUR' ? (usdAmt / rFx) : usdAmt;
}
function calcOrderMarginAcct(atype, sym, ccy, qty, px) {
  const u = atype === 'Forex' ? qty * 100000 : qty;
  const contractUser = toUserCcy(u * px, atype, sym, ccy, px);
  const lev = atype === 'Forex' ? 30 : (atype === 'Index' ? 20 : 1);
  return contractUser / lev;
}
function getLiveBuyingPower() {
  if (typeof window._activeBuyingPower === 'number' && !Number.isNaN(window._activeBuyingPower)) return window._activeBuyingPower;
  const bpTxt = document.getElementById('trade-bp-bar')?.textContent || '';
  const m = bpTxt.match(/Buying Power:\s*([\d,.-]+)/i);
  return m ? (Number(m[1].replace(/,/g, '')) || 0) : 0;
}
function updateAddOrderPreview() {
  const qInp = document.getElementById('quantity');
  const pInp = document.getElementById('avg_buy_price');
  const notice = document.getElementById('add-mkt-notice');
  if (!qInp || !pInp || !notice) return;
  const qty = Number(cleanDec(qInp.value || '0')) || 0;
  const px = Number(cleanDec(pInp.value || '0')) || 0;
  const atype = document.getElementById('asset_type')?.value || 'Stock';
  const sym = (document.getElementById('symbol')?.value || '').trim().toUpperCase();
  const ccy = window.pickedCurrency || (atype === 'Forex' && sym.length === 6 ? sym.slice(3) : 'USD');
  const oldTag = notice.querySelector('.add-inline-cost');
  if (oldTag) oldTag.remove();
  if (window._addPreviewTimer) { clearTimeout(window._addPreviewTimer); window._addPreviewTimer = null; }
  if (qty <= 0 || px <= 0) return;
  const uCcy = getAcctBpCcy();
  const lev = atype === 'Forex' ? 30 : (atype === 'Index' ? 20 : 1);
  const units = atype === 'Forex' ? qty * 100000 : qty;
  const nativeNotional = units * px;
  const contractUser = toUserCcy(nativeNotional, atype, sym, ccy, px);
  const marginReq = contractUser / lev;
  const avail = getLiveBuyingPower();
  const over = marginReq > avail + 0.01;
  const tag = document.createElement('div');
  tag.className = 'add-inline-cost';
  tag.style.cssText = 'display:flex;flex-wrap:wrap;align-items:center;gap:0.45rem 1rem;margin-top:0.45rem;padding-top:0.42rem;border-top:1px solid rgba(148,163,184,0.22);font-size:0.78rem;font-variant-numeric:tabular-nums;transition:opacity 0.35s ease;color:inherit;';
  const cell = (lbl, val, extra = '') => `<span style="display:inline-flex;align-items:baseline;gap:0.28rem"><span style="font-size:0.68rem;font-weight:700;letter-spacing:0.04em;text-transform:uppercase;opacity:0.68">${lbl}</span><strong>${val}</strong>${extra}</span>`;
  const baseCcy = (atype === 'Forex' && sym.length === 6) ? sym.slice(0, 3) : ccy.toUpperCase();
  const cvStr = baseCcy !== uCcy
    ? `${fmtCcy(contractUser.toFixed(2), uCcy)} <span style="font-weight:500;opacity:0.72">(${atype === 'Forex' ? units.toLocaleString() + ' ' + baseCcy : fmtCcy(nativeNotional.toFixed(2), baseCcy)})</span>`
    : fmtCcy(contractUser.toFixed(2), uCcy);
  const bpWarn = over ? '<span class="neg" style="margin-left:0.35rem;font-size:0.72rem;font-weight:700">(Exceeds Buying Power)</span>' : '';
  if (atype === 'Forex' && sym.length === 6) {
    const quoteCcy = sym.slice(3);
    const pipStep = quoteCcy === 'JPY' ? 0.01 : 0.0001;
    const pipUser = toUserCcy(units * pipStep, atype, sym, quoteCcy, px);
    const sw = window.fxSwapCache && window.fxSwapCache[sym];
    const swCell = sw ? cell('Swap', `Buy ${(contractUser * (sw.longPct / 100)) >= 0 ? '+' : ''}${(contractUser * (sw.longPct / 100)).toFixed(2)} / Sell ${(contractUser * (sw.shortPct / 100)) >= 0 ? '+' : ''}${(contractUser * (sw.shortPct / 100)).toFixed(2)} ${uCcy}`) : '';
    tag.innerHTML = cell('Contract', cvStr) + cell('Margin (1:30)', fmtCcy(marginReq.toFixed(2), uCcy), bpWarn) + cell('Pip', '≈ ' + fmtCcy(pipUser.toFixed(2), uCcy)) + cell('Commission', fmtCcy('0.00', uCcy)) + swCell;
  } else {
    tag.innerHTML = cell('Units', units.toLocaleString(undefined, { maximumFractionDigits: 4 })) + cell('Contract', cvStr) + cell(`Margin (1:${lev})`, fmtCcy(marginReq.toFixed(2), uCcy), bpWarn) + cell('Commission', fmtCcy('0.00', uCcy));
  }
  notice.style.display = 'block';
  notice.appendChild(tag);
  const startHideTimer = () => {
    if (window._addPreviewTimer) clearTimeout(window._addPreviewTimer);
    window._addPreviewTimer = setTimeout(() => {
      tag.style.opacity = '0';
      setTimeout(() => { if (tag.parentNode) tag.remove(); }, 350);
    }, 20000);
  };
  tag.onmouseenter = () => { if (window._addPreviewTimer) clearTimeout(window._addPreviewTimer); };
  tag.onmouseleave = startHideTimer;
  startHideTimer();
}
function updateEditOrderPreview() {
  const box = document.getElementById('edit-calc-box');
  if (!box || !activeHolding) return;
  const qty = Number(cleanDec(document.getElementById('edit-qty')?.value || '0')) || 0;
  const px = Number(cleanDec(document.getElementById('edit-px')?.value || '0')) || 0;
  const atype = activeHolding.asset_type || 'Stock';
  const ccy = hCcy(activeHolding);
  if (qty <= 0 || px <= 0) { box.innerHTML = ''; return; }
  const cost = calcOrderNotional(atype, qty, px);
  const avail = Number(window._lastFreeMargin ?? window._lastCashBalance ?? 0);
  const rem = avail - cost;
  const over = avail > 0 && cost > avail;
  box.innerHTML = '<div style="display:flex;justify-content:space-between;flex-wrap:wrap;gap:0.35rem;font-size:0.78rem">' +
    '<span>Est. Order Cost: <strong>' + fmtCcy(cost.toFixed(2), ccy) + '</strong></span>' +
    (avail > 0 ? ('<span style="color:' + (over ? 'var(--neg,#f87171);font-weight:700' : 'var(--pos,#4ade80)') + '">' + (over ? 'Exceeds Buying Power' : 'Remaining: ' + fmtCcy(rem.toFixed(2), ccy)) + '</span>') : '') +
    '</div>';
}
['quantity', 'avg_buy_price', 'asset_type', 'side', 'symbol'].forEach(id => {
  const el = document.getElementById(id);
  if (el) { el.addEventListener('input', updateAddOrderPreview); el.addEventListener('change', updateAddOrderPreview); }
});



function applyQuickSize(target, mode) {
  const isEdit = target === 'edit';
  const qEl = document.getElementById(isEdit ? 'edit-qty' : 'quantity');
  const pEl = document.getElementById(isEdit ? 'edit-px' : 'avg_buy_price');
  const slEl = document.getElementById(isEdit ? 'edit-sl' : 'stop_loss');
  const atype = isEdit ? (activeHolding?.asset_type || 'Stock') : (document.getElementById('asset_type')?.value || 'Stock');
  if (!qEl || !pEl) return;
  const px = Number(cleanDec(pEl.value || '0')) || 0;
  const isPendEditQs = isEdit && !dcaMode && activeHolding && String(activeHolding.status || '').toUpperCase() === 'PENDING';
  const curResQs = (isPendEditQs && typeof calcOrderMarginAcct === 'function')
    ? Number(calcOrderMarginAcct(activeHolding.asset_type || 'Stock', activeHolding.symbol || '', activeHolding.currency || 'USD', Number(activeHolding.quantity || 0), Number(activeHolding.avg_buy_price || 0)) || 0)
    : 0;
  const bp = getLiveBuyingPower() + curResQs;
  if (bp <= 0) { const pv = document.getElementById('add-order-preview'); if (pv) pv.innerHTML = '<div style="margin-top:0.35rem;font-size:0.78rem;color:#ef4444;font-weight:700">Insufficient Buying Power (0.00 available) — close a position or deposit funds.</div>'; return; }
  if (px <= 0) { const pv = document.getElementById('add-order-preview'); if (pv) pv.innerHTML = '<div style="margin-top:0.35rem;font-size:0.78rem;color:#f59e0b;font-weight:700">Select a symbol or enter an Entry Price first before using Quick Size.</div>'; return; }
  const sym = isEdit ? (activeHolding?.symbol || '') : (document.getElementById('symbol')?.value || '');
  const ccy = isEdit ? (activeHolding?.currency || 'USD') : (window.pickedCurrency || (atype === 'Forex' && sym.trim().length === 6 ? sym.trim().slice(3).toUpperCase() : 'USD'));
  const marginPerLot = calcOrderMarginAcct(atype, sym, ccy, 1, px);
  let qty = 0;
  if (mode === 'RISK1') {
    const sl = Number(cleanDec(slEl?.value || '0')) || 0;
    const riskBudget = bp * 0.01;
    const lev = atype === 'Forex' ? 30 : (atype === 'Index' ? 20 : 1);
    const riskPerLot = (sl > 0 && px > 0 && Math.abs(px - sl) > 0) ? (marginPerLot * lev * (Math.abs(px - sl) / px)) : (marginPerLot * lev * 0.02);
    qty = riskPerLot > 0 ? (riskBudget / riskPerLot) : 0;
  } else {
    const budget = bp * Number(mode);
    qty = marginPerLot > 0 ? (budget / marginPerLot) : 0;
  }
  const dp = atype === 'Crypto' ? 4 : (atype === 'Forex' ? 2 : 3);
  const rounded = Math.max(atype === 'Crypto' ? 0.0001 : 0.01, Math.floor(qty * Math.pow(10, dp)) / Math.pow(10, dp));
  qEl.value = String(rounded);
  if (isEdit) { qEl.classList.remove('field-err'); updateOrderCalcPreview(); syncEditSaveDirty(); }
  else { updateAddOrderPreview(); }
}



window._t212PiePage = 0;
window._activePieId = null;
function stepT212PiePage(delta) {
  const pies = Array.isArray(window.lastBrokerPies) ? window.lastBrokerPies : [];
  const perPage = window.innerWidth <= 860 ? 1 : 3;
  const maxPage = Math.max(0, Math.ceil(pies.length / perPage) - 1);
  window._t212PiePage = Math.min(maxPage, Math.max(0, (window._t212PiePage || 0) + delta));
  renderT212Pies(pies);
}
function toggleT212PieFilter(pieId) {
  window._activePieId = (window._activePieId === pieId) ? null : pieId;
  renderT212Pies(window.lastBrokerPies || []);
  if (typeof applyPosFilter === 'function') applyPosFilter();
}
function renderT212Pies(pies) {
  window.lastBrokerPies = Array.isArray(pies) ? pies : [];
  window.instNameCache = window.instNameCache || {};
  let addedPieNames = false;
  window.lastBrokerPies.forEach(p => (p.slices || []).forEach(sl => {
    const s = String(sl.symbol || '').trim().toUpperCase(), n = String(sl.name || '').trim();
    if (s && n && n.toUpperCase() !== s && (window.instNameCache[s] !== n || window.instTitleCache?.[s] !== n)) { window.instNameCache[s] = n; window.instTitleCache = window.instTitleCache || {}; window.instTitleCache[s] = n; addedPieNames = true; }
  }));
  if (addedPieNames) {
    try { localStorage.setItem('inst_title_cache_v1', JSON.stringify(window.instTitleCache)); } catch (_) {}
    Object.entries(window.instTitleCache || {}).forEach(([k, nm]) => {
      const up = String(k || '').replace(/^[^A-Z0-9]+/i, '').toUpperCase();
      if (up && nm) document.querySelectorAll('tr[data-sym-key="' + CSS.escape(up) + '"] .sym-title').forEach(el => { el.textContent = nm; });
    });
    if (typeof renderHubMoversAndExposure === 'function') renderHubMoversAndExposure();
  }
  const box = document.getElementById('t212-pies-bar');
  if (!box) return;
  const isT212 = document.body.classList.contains('hide-ml-t212');
  if (!isT212 || !window.lastBrokerPies.length) {
    window._activePieId = null;
    box.style.display = 'none';
    box.innerHTML = '';
    return;
  }
  const perPage = window.innerWidth <= 860 ? 1 : 3;
  const totalPages = Math.max(1, Math.ceil(window.lastBrokerPies.length / perPage));
  if ((window._t212PiePage || 0) >= totalPages) window._t212PiePage = 0;
  const start = (window._t212PiePage || 0) * perPage;
  const visible = window.lastBrokerPies.slice(start, start + perPage);
  const palette = ['#f59e0b', '#2dd4bf', '#0284c7', '#4ade80', '#f87171', '#c084fc', '#fb923c'];
  const r = 40, cx = 54, cy = 54, circ = 2 * Math.PI * r;
  const cardsHtml = visible.map(p => {
    const slices = Array.isArray(p.slices) ? p.slices : [];
    const totalPct = slices.reduce((s, x) => s + (Number(x.share_pct) || 0), 0) || 100;
    let acc = 0;
    const rings = slices.length
      ? slices.map((sl, idx) => {
          const frac = Math.max(0, (Number(sl.share_pct) || 0) / totalPct);
          const dash = frac * circ, off = -acc * circ;
          acc += frac;
          return '<circle cx="' + cx + '" cy="' + cy + '" r="' + r + '" fill="none" stroke="' + palette[idx % palette.length] + '" stroke-width="13" stroke-dasharray="' + dash.toFixed(2) + ' ' + circ.toFixed(2) + '" stroke-dashoffset="' + off.toFixed(2) + '" transform="rotate(-90 ' + cx + ' ' + cy + ')"/>';
        }).join('')
      : '<circle cx="' + cx + '" cy="' + cy + '" r="' + r + '" fill="none" stroke="rgba(148,163,184,0.3)" stroke-width="13"/>';
    const valNum = Number(p.value || 0);
    const pnl = Number(p.pnl || 0), pnlPct = Number(p.pnl_pct || 0);
    const pCls = pnl >= 0 ? 'pos' : 'neg';
    const pSign = pnl >= 0 ? '+' : '-';
    const activeCls = window._activePieId === p.id ? ' active' : '';
    const valBadge = valNum > 0
      ? (fmt(valNum) + ' ' + (p.currency || 'EUR') + ' <span class="' + pCls + '">(' + pSign + Math.abs(pnlPct).toFixed(1) + '%)</span>')
      : '<span class="t212-pie-pct" style="font-weight:500">0.00 ' + (p.currency || 'EUR') + '</span>';
    const legHtml = slices.length
      ? slices.slice(0, 4).map((sl, idx) => {
          const lbl = String(sl.name || sl.symbol || '').trim();
          const showLbl = lbl.length > 18 ? (sl.symbol || lbl.slice(0, 16) + '…') : lbl;
          return '<div class="t212-pie-leg-row">' +
            '<span style="display:inline-flex;align-items:center;gap:0.45rem;min-width:0;padding-right:0.4rem"><span class="t212-pie-dot" style="background:' + palette[idx % palette.length] + '"></span><span class="t212-pie-sym" title="' + lbl.replace(/"/g, '&quot;') + '">' + showLbl.replace(/</g, '&lt;') + '</span></span>' +
            '<span class="t212-pie-pct">' + Math.round(Number(sl.share_pct) || 0) + '%</span>' +
          '</div>';
        }).join('') + (slices.length > 4 ? '<div class="t212-pie-pct" style="font-size:0.72rem;margin-top:0.1rem">+' + (slices.length - 4) + ' more</div>' : '')
      : '<div class="t212-pie-pct">Syncing slices...</div>';
    return '<div class="t212-pie-card' + activeCls + '" onclick="toggleT212PieFilter(' + Number(p.id) + ')" title="Click to view slices in this Pie">' +
      '<div class="t212-pie-top"><div class="t212-pie-name">' + String(p.name || ('Pie #' + p.id)).replace(/</g, '&lt;') + '</div><div class="t212-pie-val">' + valBadge + '</div></div>' +
      '<div class="t212-pie-body">' +
        '<svg width="108" height="108" viewBox="0 0 108 108" style="flex-shrink:0">' + rings +
          '<text x="54" y="48" text-anchor="middle" class="t212-svg-lbl">Slices</text>' +
          '<text x="54" y="66" text-anchor="middle" class="t212-svg-num">' + slices.length + '</text>' +
        '</svg>' +
        '<div class="t212-pie-leg">' + legHtml + '</div>' +
      '</div>' +
    '</div>';
  }).join('');
  const showAllBtn = window._activePieId != null
    ? '<button type="button" class="t212-pie-arrow" style="width:auto;padding:0 0.65rem;font-size:0.75rem" onclick="toggleT212PieFilter(' + Number(window._activePieId) + ')">Show All</button>'
    : '';
  const arrowsHtml = totalPages > 1
    ? '<span style="font-size:0.74rem;color:#94a3b8;margin:0 0.15rem">' + ((window._t212PiePage || 0) + 1) + ' / ' + totalPages + '</span>' +
      '<button type="button" class="t212-pie-arrow" onclick="stepT212PiePage(-1)"' + ((window._t212PiePage || 0) <= 0 ? ' disabled' : '') + '>‹</button>' +
      '<button type="button" class="t212-pie-arrow" onclick="stepT212PiePage(1)"' + ((window._t212PiePage || 0) >= totalPages - 1 ? ' disabled' : '') + '>›</button>'
    : '';
  const navHtml = (showAllBtn || arrowsHtml) ? '<div class="t212-pies-nav">' + showAllBtn + arrowsHtml + '</div>' : '';
  box.innerHTML = '<div class="t212-pies-hdr"><span class="t212-pies-title">Trading 212 Pies (' + window.lastBrokerPies.length + ')</span>' + navHtml + '</div><div class="t212-pies-grid">' + cardsHtml + '</div>';
  box.style.display = 'block';
  warmT212PieSlicePrices(window.lastBrokerPies);
}
async function warmT212PieSlicePrices(pies) {
  if (window._pieWarmRunning) return;
  window._pieWarmRunning = true;
  try {
    window.instSpecCache = window.instSpecCache || {};
    const q = [], seen = new Set();
    (pies || []).forEach(p => (p.slices || []).forEach(sl => {
      const sym = String(sl.symbol || '').toUpperCase();
      if (sym && !seen.has(sym) && window.instSpecCache[sym]?.price == null) { seen.add(sym); q.push({ sym, name: String(sl.name || sym).trim(), ccy: String(sl.currency || 'USD').toUpperCase() }); }
    }));
    for (let i = 0; i < q.length; i++) {
      if (i > 0) await new Promise(r => setTimeout(r, 250));
      const { sym, name, ccy } = q[i];
      try {
        const res = await fetch('/portfolio/api/history?symbol=' + encodeURIComponent(sym) + '&asset_type=Stock&range=1mo&name=' + encodeURIComponent(name));
        if (!res.ok) continue;
        const d = await res.json();
        const pts = d.points || [];
        const lp = d.price != null ? Number(d.price) : (pts.length ? Number(pts[pts.length - 1].close) : null);
        if (lp != null && Number.isFinite(lp) && lp > 0) {
          window.instSpecCache[sym] = Object.assign({}, window.instSpecCache[sym] || {}, { price: lp, currency: d.currency || ccy });
          if (holdingsMap['__chart_' + sym]) holdingsMap['__chart_' + sym].current_price = lp;
          document.querySelectorAll('#rows tr.pie-slice-row[data-sym="' + sym + '"] .px-cell').forEach(c => { c.innerHTML = fmtWatchPx(lp, d.currency || ccy, 2); });
        }
      } catch (_) {}
    }
  } finally { window._pieWarmRunning = false; }
}


window.saveLedgerCorpRules = async function() {
  const mt = document.getElementById('acct-margin-sel')?.value || 'CROSS';
  const dr = document.getElementById('acct-div-rule-sel')?.value || 'AUTO_CASH';
  const bps = Number(document.getElementById('acct-fx-fee-sel')?.value ?? 15);
  const msg = document.getElementById('acct-ledger-msg');
  try {
    const r = await fetch('/portfolio/api/account/profile', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ margin_type: mt, dividend_rule: dr, fx_fee_bps: bps })
    });
    if (r.ok && msg) { msg.textContent = '✓ Ledger & corporate action rules saved.'; setTimeout(() => { if (msg) msg.textContent = ''; }, 2500); }
  } catch (_) {}
};

// --- Trader Notebook (All Users: Demo, Free <=5, PRO Unlimited) ---
window._nbState = { notes: [], activeId: null, isPro: false, timer: null, full: false };

window.openTraderNotebook = async function(prefill) {
  const bg = document.getElementById('nb-drawer-bg');
  if (!bg) return;
  bg.style.display = 'flex';
  await loadTraderNotebooks();
  if (prefill && (prefill.title || prefill.html || prefill.tags || prefill.symbol)) {
    const sym = (prefill.symbol || '').trim().toUpperCase();
    const pTitle = (prefill.title || '').trim().toLowerCase();
    const existing = window._nbState.notes.find(n => {
      const nTags = (n.tags || '').toUpperCase().split(/[\s,;]+/).filter(Boolean);
      const nTitle = (n.title || '').trim().toLowerCase();
      if (sym && (nTags.includes(sym) || nTitle.startsWith(sym.toLowerCase() + ' '))) return true;
      return Boolean(pTitle && nTitle === pTitle);
    });
    if (existing) {
      selectTraderNotebook(existing.id);
      const st = document.getElementById('nb-save-status');
      if (st) { st.style.color = '#64748b'; st.textContent = 'Opened existing note · click + New Note for another'; }
      return;
    }
    await createNewNotebook(prefill);
  } else if (!window._nbState.activeId && window._nbState.notes.length) {
    selectTraderNotebook(window._nbState.notes[0].id);
  } else if (!window._nbState.notes.length) {
    await createNewNotebook({ title: 'Trading Journal', tags: '', html: '' });
  }
};

window.closeTraderNotebook = function(force) {
  if (!force && window._nbState.dirty) {
    if (!window.confirm('You have unsaved changes in Trading Journal. Discard and close?')) return;
  }
  clearTimeout(window._nbState.timer);
  window._nbState.dirty = false;
  const bg = document.getElementById('nb-drawer-bg');
  if (bg) bg.style.display = 'none';
};

window.toggleNotebookFullView = function() {
  const bg = document.getElementById('nb-drawer-bg');
  const btn = document.getElementById('nb-view-toggle');
  if (!bg) return;
  window._nbState.full = !window._nbState.full;
  bg.classList.toggle('full', window._nbState.full);
  if (btn) btn.textContent = window._nbState.full ? '◫ Drawer View' : '⛶ Full View';
};

window.openNotebookQuickCapture = function(src) {
  const esc = v => String(v || '').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  if (src === 'instrument') {
    const sym = (window.currentDetailSymbol || document.getElementById('d-sym')?.textContent || '').trim();
    const px = (document.getElementById('d-price')?.textContent || '').trim();
    openTraderNotebook({
      symbol: sym,
      title: sym ? `${sym} Trade Thesis` : 'Instrument Note',
      tags: sym || '',
      html: sym ? `<h2>${esc(sym)} Analysis${px ? ' · ' + esc(px) : ''}</h2><ul><li>Setup &amp; Catalyst: </li><li>Key Levels (SL / TP): </li></ul>` : ''
    });
  } else if (src === 'pulse') {
    const pane = document.getElementById('mkt-reader-pane');
    const rawLines = (pane?.innerText || '').split(/\r?\n/).map(x => x.trim()).filter(Boolean)
      .filter(x => !/^Open\s+.+Position/i.test(x) && !/^Read full/i.test(x) && !/^Select any headline/i.test(x));
    let cat = '', meta = '', headline = '', summary = '';
    if (rawLines.length >= 3) {
      if (/^[A-Z &]{2,18}$/.test(rawLines[0])) {
        cat = rawLines[0];
        meta = rawLines[1] || '';
        headline = rawLines[2] || '';
        summary = rawLines.slice(3, 6).join(' ');
      } else {
        meta = rawLines[0] || '';
        headline = rawLines[1] || '';
        summary = rawLines.slice(2, 5).join(' ');
      }
    } else {
      headline = rawLines[0] || 'Market Briefing Note';
      summary = rawLines[1] || '';
    }
    const cleanMeta = meta.replace(/\s*·\s*\d+\s*[mhdw]\s*ago\b/ig, '').replace(/^\d+\s*[mhdw]\s*ago\b/ig, '').trim();
    const nowDt = new Date();
    const snapDate = nowDt.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
      + ', ' + nowDt.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
    const callTimeMatch = (pane?.innerText || '').match(/\b(\d{1,2}:\d{2}\s*(?:UTC|EET|EST|EDT|CET|GMT|AM|PM)?)\b/i);
    const callTime = (cat === 'CALLS' && callTimeMatch) ? `Call ${callTimeMatch[1].trim()}` : '';
    const cleanSummary = summary.replace(/\s*↗\s*/g, '').trim();
    const headerLine = [cat, cleanMeta, callTime, snapDate].filter(Boolean).join(' · ');
    const html = [
      headerLine ? `<p style="font-size:0.8em;color:#64748b;margin:0 0 4px"><strong>${esc(headerLine)}</strong></p>` : '',
      `<h2>${esc(headline)}</h2>`,
      cleanSummary ? `<p><em>${esc(cleanSummary)}</em></p>` : '',
      `<p><strong>Key takeaway:</strong> </p>`
    ].join('');
    openTraderNotebook({ title: headline.slice(0, 90), tags: cat || '', html });
  } else {
    openTraderNotebook();
  }
};

async function loadTraderNotebooks() {
  try {
    const r = await fetch('/portfolio/api/notes');
    if (!r.ok) return;
    const d = await r.json();
    window._nbState.notes = Array.isArray(d.notes) ? d.notes : [];
    window._nbState.isPro = Boolean(d.is_pro);
    const badge = document.getElementById('nb-tier-badge');
    if (badge) { const cnt = window._nbState.notes.length; badge.textContent = window._nbState.isPro ? `PRO · Unlimited (${cnt} ${cnt === 1 ? 'Note' : 'Notes'})` : `${cnt} of 5 Notes`; }
    const bBtn = document.getElementById('nb-bundle-btn');
    if (bBtn) bBtn.style.display = window._nbState.isPro ? 'block' : 'none';
    renderTraderNotebookList();
  } catch (_) {}
}

function renderTraderNotebookList() {
  const list = document.getElementById('nb-list');
  if (!list) return;
  const q = (document.getElementById('nb-search-inp')?.value || '').trim().toLowerCase();
  const filtered = q ? window._nbState.notes.filter(n => ((n.title||'') + ' ' + (n.tags||'') + ' ' + (n.content_text||'')).toLowerCase().includes(q)) : window._nbState.notes;
  list.innerHTML = filtered.map(n => {
    const act = n.id === window._nbState.activeId ? ' active' : '';
    const esc = (n.title || 'Untitled Note').replace(/</g, '&lt;');
    const tg = n.tags ? `<div style="font-size:0.68rem;opacity:0.75;margin-top:2px">${n.tags.replace(/</g, '&lt;')}</div>` : '';
    return `<button type="button" class="nb-item${act}" onclick="selectTraderNotebook(${n.id})"><div>${esc}</div>${tg}</button>`;
  }).join('');
}

window.selectTraderNotebook = function(id) {
  const n = window._nbState.notes.find(x => x.id === id);
  if (!n) return;
  window._nbState.activeId = id;
  document.getElementById('nb-panel')?.classList.remove('show-side');
  document.getElementById('nb-title-inp').value = n.title || 'Untitled Note';
  document.getElementById('nb-tags-inp').value = n.tags || '';
  document.getElementById('nb-editor').innerHTML = n.content_html || '';
  updateNotebookLineCount();
  renderTraderNotebookList();
  const st = document.getElementById('nb-save-status');
  if (st) st.textContent = '✓ Saved';
};

window.createNewNotebook = async function(prefill) {
  if (!window._nbState.isPro && window._nbState.notes.length >= 5) {
    if (typeof showThemedDivNotice === 'function') {
      showThemedDivNotice('Free & Demo accounts include up to 5 Trading Journal notes. Upgrade to PRO for unlimited notes and full bundle exports.', false);
      const nBox = document.getElementById('div-themed-notice');
      if (nBox) nBox.style.zIndex = '5200';
    }
    return;
  }
  clearTimeout(window._nbState.timer);
  window._nbState.activeId = null;
  document.getElementById('nb-panel')?.classList.remove('show-side');
  window._nbState.dirty = false;
  document.getElementById('nb-title-inp').value = (prefill && prefill.title) || `Trading Note #${window._nbState.notes.length + 1}`;
  document.getElementById('nb-tags-inp').value = (prefill && prefill.tags) || '';
  document.getElementById('nb-editor').innerHTML = (prefill && prefill.html) || '';
  updateNotebookLineCount();
  renderTraderNotebookList();
  const st = document.getElementById('nb-save-status');
  if (st) { st.style.color = '#64748b'; st.textContent = 'Draft · click Save to keep'; }
};

function updateNotebookLineCount() {
  const ed = document.getElementById('nb-editor');
  const lbl = document.getElementById('nb-line-cnt');
  if (!ed || !lbl) return 0;
  const lines = (ed.innerText || '').split(/\r?\n/).length;
  lbl.textContent = `${lines.toLocaleString()} / 5,000 lines`;
  lbl.style.color = lines > 5000 ? '#d93025' : '#64748b';
  return lines;
}

window.scheduleNotebookAutosave = function(ev) {
  if (ev && ev.isTrusted === false) return;
  window._nbState.dirty = true;
  const lines = updateNotebookLineCount();
  const st = document.getElementById('nb-save-status');
  if (lines > 5000) {
    if (st) { st.style.color = '#d93025'; st.textContent = 'Exceeds 5,000 lines max'; }
    return;
  }
  clearTimeout(window._nbState.timer);
  if (!window._nbState.activeId) {
    if (st) { st.style.color = '#64748b'; st.textContent = 'Draft · click Save to keep'; }
    return;
  }
  if (st) { st.style.color = '#64748b'; st.textContent = 'Unsaved changes...'; }
  window._nbState.timer = setTimeout(() => saveCurrentNotebook(false), 1200);
};

window.saveCurrentNotebook = async function(manual) {
  clearTimeout(window._nbState.timer);
  const id = window._nbState.activeId;
  if (!id && !manual) return;
  const ed = document.getElementById('nb-editor');
  if (updateNotebookLineCount() > 5000) return;
  const body = {
    title: document.getElementById('nb-title-inp')?.value || 'Untitled Note',
    tags: document.getElementById('nb-tags-inp')?.value || '',
    content_html: ed?.innerHTML || '',
    content_text: ed?.innerText || ''
  };
  const r = await fetch(id ? `/portfolio/api/notes/${id}` : '/portfolio/api/notes', {
    method: id ? 'PUT' : 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body)
  });
  if (r.ok) {
    const saved = await r.json();
    window._nbState.activeId = saved.id;
    window._nbState.dirty = false;
    await loadTraderNotebooks();
    renderTraderNotebookList();
    const st = document.getElementById('nb-save-status');
    if (st) { st.style.color = '#10b981'; st.textContent = manual ? '✓ Saved' : '✓ Auto-saved'; }
  } else if (r.status === 403 && typeof showThemedDivNotice === 'function') {
    showThemedDivNotice('Free & Demo accounts include up to 5 Trading Journal notes. Upgrade to PRO for unlimited notes and full bundle exports.', false);
    const nBox = document.getElementById('div-themed-notice');
    if (nBox) nBox.style.zIndex = '5200';
  }
};

window.deleteCurrentNotebook = async function() {
  const id = window._nbState.activeId;
  if (!id) return;
  await fetch(`/portfolio/api/notes/${id}`, { method: 'DELETE' });
  window._nbState.activeId = null;
  await loadTraderNotebooks();
  if (window._nbState.notes.length) selectTraderNotebook(window._nbState.notes[0].id);
  else await createNewNotebook({ title: 'Market Notes' });
};

window.nbExecCmd = function(cmd, val) { document.getElementById('nb-editor')?.focus(); document.execCommand(cmd, false, val || null); scheduleNotebookAutosave(); };
window.nbInsertChecklist = function() { document.getElementById('nb-editor')?.focus(); document.execCommand('insertHTML', false, '<div><input type="checkbox"> <span>Action item</span></div>'); scheduleNotebookAutosave(); };
window.nbInsertTickerTag = function() { const sym = (window.currentDetailSymbol || 'AAPL').trim(); document.getElementById('nb-editor')?.focus(); document.execCommand('insertHTML', false, ` <strong>${sym}</strong> `); scheduleNotebookAutosave(); };

window.downloadCurrentNotebook = function() {
  const fmt = document.getElementById('nb-export-fmt')?.value || 'md';
  const title = (document.getElementById('nb-title-inp')?.value || 'trader-note').trim();
  const tags = (document.getElementById('nb-tags-inp')?.value || '').trim();
  const ed = document.getElementById('nb-editor');
  const html = ed?.innerHTML || '', txt = ed?.innerText || '';
  const safe = title.replace(/[^a-zA-Z0-9_-]+/g, '_').toLowerCase() || 'trader_note';
  if (fmt === 'pdf') {
    let ifr = document.getElementById('nb-print-frame');
    if (!ifr) {
      ifr = document.createElement('iframe');
      ifr.id = 'nb-print-frame';
      ifr.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden';
      document.body.appendChild(ifr);
    }
    const doc = ifr.contentWindow.document;
    doc.open();
    doc.write(`<!doctype html><html><head><title>${title.replace(/</g,'&lt;')}</title><style>body{font-family:Arial,sans-serif;color:#111;background:#fff;padding:32px;line-height:1.6}h1{margin:0 0 6px}small{color:#555}</style></head><body><h1>${title.replace(/</g,'&lt;')}</h1><small>${tags.replace(/</g,'&lt;')}</small><hr>${html}</body></html>`);
    doc.close();
    setTimeout(() => { ifr.contentWindow.focus(); ifr.contentWindow.print(); }, 200);
    return;
  }
  const mime = fmt === 'doc' ? 'application/msword;charset=utf-8' : (fmt === 'txt' ? 'text/plain;charset=utf-8' : 'text/markdown;charset=utf-8');
  const payload = fmt === 'doc'
    ? `<html><head><meta charset='utf-8'></head><body><h1>${title.replace(/</g,'&lt;')}</h1><p><em>${tags.replace(/</g,'&lt;')}</em></p><hr>${html}</body></html>`
    : (fmt === 'txt' ? `${title}\n${tags}\n====================\n\n${txt}` : `# ${title}\n${tags ? '> Tags: ' + tags + '\n' : ''}\n${txt}`);
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([payload], { type: mime }));
  a.download = `${safe}.${fmt}`; a.click(); URL.revokeObjectURL(a.href);
};

window.downloadNotebookBundle = function() {
  const md = window._nbState.notes.map(n => `# ${n.title}\n${n.tags ? '> Tags: ' + n.tags + '\n' : ''}\n${n.content_text || ''}`).join('\n\n---\n\n');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([md], { type: 'text/markdown;charset=utf-8' }));
  a.download = 'trader_notebooks_bundle.md'; a.click(); URL.revokeObjectURL(a.href);
};

window.nbApplyTemplate = function(kind) {
  const ed = document.getElementById('nb-editor');
  if (!ed) return;
  const sym = (window.currentDetailSymbol || document.getElementById('nb-tags-inp')?.value || 'Symbol').trim();
  const tpl = kind === 'news'
    ? `<h2>News &amp; Macro Takeaway (${sym})</h2><ul><li><strong>Headline / Event:</strong> </li><li><strong>Market Impact (Bullish / Bearish):</strong> </li><li><strong>Action Plan:</strong> </li></ul>`
    : `<h2>Trade Setup · ${sym}</h2><ul><li><strong>Direction &amp; Entry Zone:</strong> </li><li><strong>Stop-Loss &amp; Take-Profit:</strong> </li><li><strong>Why This Trade:</strong> </li></ul>`;
  ed.focus();
  document.execCommand('insertHTML', false, tpl);
  scheduleNotebookAutosave();
};

window.nbInsertChip = function(label) {
  const ed = document.getElementById('nb-editor');
  if (!ed) return;
  ed.focus();
  document.execCommand('insertHTML', false, ` <span class="nb-chip">#${label}</span> `);
  scheduleNotebookAutosave();
};

window.reviewClosedTradeInJournal = async function(tradeId) {
  await loadTraderNotebooks();
  if (!window._nbState.isPro) {
    if (typeof showThemedDivNotice === 'function') {
      showThemedDivNotice('1-Click Post-Trade Journal Review on Closed Trades is a PRO feature. Upgrade to PRO for unlimited notes and automated trade reviews.', false);
      const nBox = document.getElementById('div-themed-notice');
      if (nBox) nBox.style.zIndex = '5200';
    }
    return;
  }
  const t = (window._lastClosedTrades || []).find(x => Number(x.id) === Number(tradeId));
  if (!t) return;
  const p = Number(t.converted_pnl ?? t.realized_pnl), dCode = t.display_currency || 'USD', qCode = t.currency || 'USD';
  const dp = t.asset_type === 'Forex' ? 3 : 2;
  const pnlStr = (p >= 0 ? '+' : '-') + Math.abs(p).toFixed(2) + ' ' + dCode;
  const dt = new Date((t.closed_at || 0) * 1000).toLocaleString('en-US', { month: 'short', day: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit' });
  const html = `<p style="font-size:0.8em;color:#64748b;margin:0 0 4px"><strong>POST-TRADE REVIEW · ${t.side} · ${t.close_reason} · ${dt}</strong></p>` +
    `<h2>${t.symbol} Trade Review (${pnlStr})</h2>` +
    `<ul><li><strong>Size &amp; Execution:</strong> ${t.quantity} · Entry ${Number(t.entry_price).toFixed(dp)} ${qCode} → Exit ${Number(t.exit_price).toFixed(dp)} ${qCode}</li>` +
    `<li><strong>What Went Right:</strong> </li><li><strong>What to Improve Next Time:</strong> </li></ul>`;
  openTraderNotebook({ symbol: t.symbol, title: `${t.symbol} Post-Trade Review (${pnlStr})`, tags: `${t.symbol}, Review`, html });
};

(function initNotebookBrowserCompat() {
  document.querySelectorAll('.nb-toolbar button').forEach(btn => {
    btn.addEventListener('mousedown', e => e.preventDefault());
    btn.addEventListener('touchstart', e => { e.preventDefault(); btn.click(); }, { passive: false });
  });
  const ed = document.getElementById('nb-editor');
  if (ed && !ed._nbPasteBound) {
    ed._nbPasteBound = true;
    ed.addEventListener('paste', e => {
      const plain = (e.clipboardData || window.clipboardData)?.getData('text/plain');
      if (plain !== undefined) {
        e.preventDefault();
        document.execCommand('insertText', false, plain);
      }
    });
  }
})();

window.closeRowDotsMenus = function() {
  document.querySelectorAll('.row-dots-dd').forEach(el => { el.style.display = 'none'; });
};
window.toggleRowDotsMenu = function(ev, id) {
  const dd = document.getElementById('row-dd-' + id);
  if (!dd) return;
  const open = dd.style.display === 'flex';
  closeRowDotsMenus();
  if (!open) {
    dd.style.display = 'block';
    const rect = dd.getBoundingClientRect();
    if (rect.bottom > window.innerHeight - 12) {
      dd.style.top = 'auto';
      dd.style.bottom = '100%';
    } else {
      dd.style.top = '100%';
      dd.style.bottom = 'auto';
    }
  }
};
window.openRowJournal = function(id) {
  const h = holdingsMap[id];
  if (!h) return;
  const sym = String(h.symbol || '').trim();
  const px = h.current_price != null ? fmtExactPx(h.current_price, h.asset_type === 'Forex' ? 4 : 2) + ' ' + hCcy(h) : '';
  openTraderNotebook({
    symbol: sym,
    title: sym ? `${sym} Trade Thesis` : 'Trading Journal',
    tags: sym,
    html: sym ? `<h2>${sym}${px ? ' · ' + px : ''}</h2><ul><li><strong>Setup &amp; Thesis:</strong> </li><li><strong>Risk Levels (SL / TP):</strong> </li></ul>` : ''
  });
};
document.addEventListener('click', e => { if (!e.target.closest('.row-dots-wrap')) closeRowDotsMenus(); });

(function initTradeTableDelegatedTip() {
  const getTip = () => {
    let t = document.getElementById('corr-name-tip');
    if (!t) { t = document.createElement('div'); t.id = 'corr-name-tip'; document.body.appendChild(t); }
    return t;
  };
  const show = (el, ev) => {
    const tipTxt = el?.getAttribute('data-tip');
    const fn = tipTxt || el?.getAttribute('data-full-name');
    if (!fn) return;
    if (!tipTxt && el.scrollWidth <= el.clientWidth + 1 && el.scrollWidth <= el.offsetWidth + 1) return;
    const t = getTip();
    t.textContent = fn;
    t.style.display = 'block';
    const r = el.getBoundingClientRect();
    const tw = t.offsetWidth || 260, th = t.offsetHeight || 36;
    const cx = ev?.touches?.[0]?.clientX ?? ev?.clientX;
    const left = cx ? Math.min(window.innerWidth - tw - 12, Math.max(8, cx - 20)) : Math.min(window.innerWidth - tw - 12, Math.max(8, r.left));
    const top = (r.top - th - 8 < 8) ? Math.min(window.innerHeight - th - 8, r.bottom + 8) : (r.top - th - 8);
    t.style.left = left + 'px';
    t.style.top = top + 'px';
  };
  let activeTipEl = null;
  const sel = '#rows [data-full-name], [data-tip]:not(.hdr-circle)';
  const hide = () => { activeTipEl = null; const t = document.getElementById('corr-name-tip'); if (t) t.style.display = 'none'; };
  document.addEventListener('pointerover', e => {
    if (e.pointerType !== 'mouse') return;
    const el = e.target.closest(sel);
    if (el) { activeTipEl = el; show(el, e); }
  });
  document.addEventListener('pointerout', e => {
    if (e.pointerType !== 'mouse') return;
    const el = e.target.closest(sel);
    if (el && (!e.relatedTarget || !el.contains(e.relatedTarget))) hide();
  });
  document.addEventListener('pointerdown', e => {
    if (e.pointerType === 'mouse') return;
    const el = e.target.closest(sel);
    if (!el) { hide(); return; }
    if (activeTipEl === el) { hide(); return; }
    activeTipEl = el;
    show(el, e);
    clearTimeout(window._corrTipTimer);
    window._corrTipTimer = setTimeout(hide, 5000);
  }, { passive: true });
})();
