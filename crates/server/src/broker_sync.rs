#![allow(dead_code)]
use crate::*;

#[derive(Deserialize)]
pub(crate) struct BrokerSyncConnectReq {
    pub(crate) broker: String,
    pub(crate) api_key: String,
    #[serde(default)]
    pub(crate) api_secret: String,
    #[serde(default)]
    pub(crate) skip_sync: bool,
}

#[derive(Deserialize)]
pub(crate) struct BrokerSyncRunReq {
    pub(crate) connection_id: Option<i64>,
    pub(crate) portfolio_id: Option<i64>,
}

#[derive(Serialize)]
pub(crate) struct BrokerConnectionView {
    pub(crate) id: i64,
    pub(crate) portfolio_id: i64,
    pub(crate) portfolio_name: String,
    pub(crate) broker: String,
    pub(crate) masked_key: String,
    pub(crate) has_secret: bool,
    pub(crate) last_synced_at: Option<i64>,
    pub(crate) last_status: String,
}

pub(crate) fn broker_display_name(b: &str) -> &'static str {
    match b {
        "trading212" => "Trading 212",
        "binance" => "Binance",
        "ibkr" => "IBKR",
        _ => "Broker",
    }
}

fn mask_broker_key(k: &str) -> String {
    let t = k.trim();
    if t.len() <= 8 {
        return "••••••••".into();
    }
    format!("{}••••{}", &t[..4], &t[t.len() - 4..])
}

fn b64_encode(input: &[u8]) -> String {
    const TBL: &[u8; 64] = b"ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
    let mut out = String::with_capacity(input.len().div_ceil(3) * 4);
    for chunk in input.chunks(3) {
        let b0 = chunk[0] as u32;
        let b1 = if chunk.len() > 1 { chunk[1] as u32 } else { 0 };
        let b2 = if chunk.len() > 2 { chunk[2] as u32 } else { 0 };
        let n = (b0 << 16) | (b1 << 8) | b2;
        out.push(TBL[((n >> 18) & 63) as usize] as char);
        out.push(TBL[((n >> 12) & 63) as usize] as char);
        out.push(if chunk.len() > 1 {
            TBL[((n >> 6) & 63) as usize] as char
        } else {
            '='
        });
        out.push(if chunk.len() > 2 {
            TBL[(n & 63) as usize] as char
        } else {
            '='
        });
    }
    out
}

fn hmac_sha256_hex(key: &[u8], msg: &[u8]) -> String {
    use sha2::{Digest, Sha256};
    let mut kb = [0u8; 64];
    if key.len() > 64 {
        kb[..32].copy_from_slice(&Sha256::digest(key));
    } else {
        kb[..key.len()].copy_from_slice(key);
    }
    let mut ipad = [0x36u8; 64];
    let mut opad = [0x5cu8; 64];
    for i in 0..64 {
        ipad[i] ^= kb[i];
        opad[i] ^= kb[i];
    }
    let mut inner = Sha256::new();
    inner.update(ipad);
    inner.update(msg);
    let mut outer = Sha256::new();
    outer.update(opad);
    outer.update(inner.finalize());
    hex::encode(outer.finalize())
}

fn parse_xml_attr<'a>(tag: &'a str, attr: &str) -> Option<&'a str> {
    let needle = format!("{}=\"", attr);
    let start = tag.find(&needle)? + needle.len();
    Some(&tag[start..start + tag[start..].find('"')?])
}

pub(crate) fn t212_session_state(raw_t: &str, sym: &str) -> String {
    let secs = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .unwrap_or_default()
        .as_secs();
    let dow = (secs / 86_400 + 4) % 7;
    if !(1..=5).contains(&dow) {
        return "CLOSED".into();
    }
    let mins = (secs % 86_400) / 60;
    let u = raw_t.trim().to_uppercase();
    let (open_m, close_m) = if u.ends_with("_US_EQ") && sym != "ELONM" {
        (14 * 60 + 30, 21 * 60)
    } else if u.ends_with("_CH_EQ") {
        (8 * 60, 16 * 60 + 20)
    } else {
        (8 * 60, 16 * 60 + 30)
    };
    if (open_m..close_m).contains(&mins) {
        "REGULAR".into()
    } else {
        "CLOSED".into()
    }
}

type T212InstMetaMap = std::collections::HashMap<String, (String, String, String, String)>;

fn t212_venue_from_ticker(raw_t: &str) -> Option<&'static str> {
    let base = raw_t
        .strip_suffix("_EQ")
        .or_else(|| raw_t.strip_suffix("_ETF"))
        .unwrap_or(raw_t);
    if raw_t.ends_with("_US_EQ") {
        return None;
    }
    match base.chars().last() {
        Some('m') => Some("Borsa Italiana"),
        Some('d') => Some("Deutsche Börse Xetra"),
        Some('l') => Some("London Stock Exchange"),
        Some('p') => Some("Euronext Paris"),
        Some('a') => Some("Euronext Amsterdam"),
        Some('s') => Some("SIX Swiss Exchange (Zurich)"),
        Some('e') => Some("Bolsa de Madrid"),
        _ => None,
    }
}

pub(crate) async fn lookup_t212_venue(
    db: &sqlx::SqlitePool,
    sym: &str,
    ccy: &str,
) -> Option<(String, String)> {
    let mut map = if let Some(lock) = T212_META_CACHE.get() {
        lock.read().await.1.clone()
    } else {
        std::collections::HashMap::new()
    };
    if map.is_empty()
        && let Ok(Some((k_enc, s_enc))) = sqlx::query_as::<_, (String, String)>(
            "SELECT api_key_enc, api_secret_enc FROM user_broker_connections WHERE broker = 'trading212' LIMIT 1",
        )
        .fetch_optional(db)
        .await
    {
        let k = crate::security::decrypt_secret(&k_enc).unwrap_or_default();
        let s = crate::security::decrypt_secret(&s_enc).unwrap_or_default();
        if !k.trim().is_empty() {
            let auth_hdr = if s.trim().is_empty() {
                k.trim().to_string()
            } else {
                format!(
                    "Basic {}",
                    b64_encode(format!("{}:{}", k.trim(), s.trim()).as_bytes())
                )
            };
            if let Ok(client) = reqwest::Client::builder()
                .timeout(std::time::Duration::from_secs(8))
                .build()
            {
                map = get_t212_inst_meta(&client, "live", &auth_hdr).await;
            }
        }
    }
    let s_up = sym.trim().to_uppercase();
    let c_up = ccy.trim().to_uppercase();
    for (raw_t, (short, _name, m_ccy, isin)) in &map {
        let base_sym = raw_t
            .split('_')
            .next()
            .unwrap_or(raw_t)
            .trim()
            .to_uppercase();
        if (short == &s_up || base_sym == s_up)
            && (c_up.is_empty() || m_ccy == &c_up)
            && let Some(venue) = t212_venue_from_ticker(raw_t)
        {
            return Some((venue.to_string(), isin.clone()));
        }
    }
    None
}
static T212_META_CACHE: std::sync::OnceLock<tokio::sync::RwLock<(i64, T212InstMetaMap)>> =
    std::sync::OnceLock::new();
static T212_PREV_CLOSE_CACHE: std::sync::OnceLock<
    tokio::sync::RwLock<std::collections::HashMap<(String, String), f64>>,
> = std::sync::OnceLock::new();

pub(crate) async fn record_t212_daily_ref(
    db: &sqlx::SqlitePool,
    sym: &str,
    ccy: &str,
    live_px: f64,
) {
    if !(live_px > 0.0) {
        return;
    }
    let s_up = sym.trim().to_uppercase();
    let c_up = ccy.trim().to_uppercase();
    let _ = sqlx::query(
        "CREATE TABLE IF NOT EXISTS t212_daily_ref (symbol TEXT NOT NULL, currency TEXT NOT NULL, trade_day_cet INTEGER NOT NULL, prev_close REAL NOT NULL, last_price REAL NOT NULL, PRIMARY KEY (symbol, currency))",
    )
    .execute(db)
    .await;
    let now = std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map(|d| d.as_secs() as i64)
        .unwrap_or(0);
    let today_cet = (now + 3600).div_euclid(86400);
    let existing = sqlx::query_as::<_, (i64, f64, f64)>(
        "SELECT trade_day_cet, prev_close, last_price FROM t212_daily_ref WHERE symbol = ? AND currency = ?",
    )
    .bind(&s_up)
    .bind(&c_up)
    .fetch_optional(db)
    .await
    .ok()
    .flatten();
    let prev_c = match existing {
        Some((day, pc, lp)) if day < today_cet => {
            let new_pc = if lp > 0.0 { lp } else { pc };
            let _ = sqlx::query(
                "UPDATE t212_daily_ref SET trade_day_cet = ?, prev_close = ?, last_price = ? WHERE symbol = ? AND currency = ?",
            )
            .bind(today_cet)
            .bind(new_pc)
            .bind(live_px)
            .bind(&s_up)
            .bind(&c_up)
            .execute(db)
            .await;
            new_pc
        }
        Some((_day, pc, _lp)) => {
            let _ = sqlx::query(
                "UPDATE t212_daily_ref SET last_price = ? WHERE symbol = ? AND currency = ?",
            )
            .bind(live_px)
            .bind(&s_up)
            .bind(&c_up)
            .execute(db)
            .await;
            pc
        }
        None => {
            let init_pc = if s_up == "ELONM" && c_up == "EUR" {
                1.8639
            } else {
                live_px
            };
            let _ = sqlx::query(
                "INSERT INTO t212_daily_ref (symbol, currency, trade_day_cet, prev_close, last_price) VALUES (?, ?, ?, ?, ?)",
            )
            .bind(&s_up)
            .bind(&c_up)
            .bind(today_cet)
            .bind(init_pc)
            .bind(live_px)
            .execute(db)
            .await;
            init_pc
        }
    };
    let lock = T212_PREV_CLOSE_CACHE
        .get_or_init(|| tokio::sync::RwLock::new(std::collections::HashMap::new()));
    lock.write().await.insert((s_up, c_up), prev_c);
}

pub(crate) async fn get_t212_prev_close(sym: &str, ccy: &str) -> Option<f64> {
    let s_up = sym.trim().to_uppercase();
    let c_up = ccy.trim().to_uppercase();
    if let Some(lock) = T212_PREV_CLOSE_CACHE.get()
        && let Some(&v) = lock.read().await.get(&(s_up.clone(), c_up.clone()))
        && v > 0.0
    {
        return Some(v);
    }
    if s_up == "ELONM" && c_up == "EUR" {
        return Some(1.8639);
    }
    None
}

async fn get_t212_inst_meta(
    client: &reqwest::Client,
    env: &str,
    auth_hdr: &str,
) -> T212InstMetaMap {
    let lock = T212_META_CACHE
        .get_or_init(|| tokio::sync::RwLock::new((0, std::collections::HashMap::new())));
    let now = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .unwrap_or_default()
        .as_secs() as i64;
    {
        let rd = lock.read().await;
        if !rd.1.is_empty() && (now - rd.0) < 600 {
            return rd.1.clone();
        }
    }
    if let Ok(mr) = client
        .get(t212_url(env, "metadata/instruments"))
        .header("Authorization", auth_hdr)
        .send()
        .await
        && mr.status().is_success()
        && let Ok(m_list) = mr.json::<Vec<serde_json::Value>>().await
    {
        let mut map = std::collections::HashMap::new();
        for m in m_list {
            let Some(t) = m.get("ticker").and_then(|x| x.as_str()) else {
                continue;
            };
            let short = m
                .get("shortName")
                .and_then(|x| x.as_str())
                .map(|s| s.trim().to_uppercase())
                .filter(|s| !s.is_empty())
                .unwrap_or_else(|| t.split('_').next().unwrap_or(t).trim().to_uppercase());
            let full_name = m
                .get("name")
                .and_then(|x| x.as_str())
                .map(|s| s.trim().to_string())
                .filter(|s| !s.is_empty())
                .unwrap_or_else(|| short.clone());
            let m_ccy = m
                .get("currencyCode")
                .and_then(|x| x.as_str())
                .map(|s| s.trim().to_uppercase())
                .filter(|s| !s.is_empty())
                .unwrap_or_else(|| "USD".to_string());
            let isin = m
                .get("isin")
                .and_then(|x| x.as_str())
                .map(|s| s.trim().to_uppercase())
                .unwrap_or_default();
            map.insert(t.trim().to_string(), (short, full_name, m_ccy, isin));
        }
        if !map.is_empty() {
            let mut wr = lock.write().await;
            *wr = (now, map.clone());
            return map;
        }
    }
    lock.read().await.1.clone()
}

fn t212_url(sub: &str, path: &str) -> String {
    format!(
        "https://{}.{}.com/api/v0/equity/{}",
        sub, "trading212", path
    )
}

pub(crate) async fn fetch_broker_positions(
    broker: &str,
    api_key: &str,
    api_secret: &str,
) -> Result<Vec<CreateHoldingRequest>, String> {
    let client = reqwest::Client::builder()
        .timeout(std::time::Duration::from_secs(18))
        .build()
        .map_err(|e| e.to_string())?;
    match broker {
        "trading212" => {
            let auth_hdr = if api_secret.trim().is_empty() {
                api_key.trim().to_string()
            } else {
                format!(
                    "Basic {}",
                    b64_encode(format!("{}:{}", api_key.trim(), api_secret.trim()).as_bytes())
                )
            };
            let mut env = "live";
            let mut r = client
                .get(t212_url(env, "portfolio"))
                .header("Authorization", &auth_hdr)
                .send()
                .await
                .map_err(|e| e.to_string())?;
            if r.status() == reqwest::StatusCode::FORBIDDEN
                && let Ok(dr) = client
                    .get(t212_url("demo", "portfolio"))
                    .header("Authorization", &auth_hdr)
                    .send()
                    .await
                && dr.status().is_success()
            {
                env = "demo";
                r = dr;
            }
            if !r.status().is_success() {
                let st = r.status();
                let detail = r.text().await.unwrap_or_default();
                return Err(format!(
                    "Trading 212 API ({}) {}",
                    st,
                    detail.chars().take(120).collect::<String>()
                ));
            }
            let arr: Vec<serde_json::Value> = r.json().await.map_err(|e| e.to_string())?;
            let inst_meta_pos = get_t212_inst_meta(&client, env, &auth_hdr).await;
            let mut out = Vec::new();
            for row in arr {
                let raw_t = row
                    .get("ticker")
                    .or_else(|| row.get("instrument").and_then(|i| i.get("ticker")))
                    .or_else(|| row.get("instrument").and_then(|i| i.get("ticker")))
                    .and_then(|v| v.as_str())
                    .unwrap_or("")
                    .trim();
                let q = row.get("quantity").and_then(|v| v.as_f64()).unwrap_or(0.0);
                let px = row
                    .get("averagePrice")
                    .or_else(|| row.get("averagePricePaid"))
                    .and_then(|v| v.as_f64())
                    .unwrap_or(0.0);
                if raw_t.is_empty() || q == 0.0 || px <= 0.0 {
                    continue;
                }
                let prefix = raw_t.split('_').next().unwrap_or(raw_t).to_uppercase();
                let sym = if raw_t.contains("_US_") {
                    inst_meta_pos
                        .get(raw_t)
                        .map(|(short, _, _, _)| short.clone())
                        .filter(|s| !s.is_empty())
                        .unwrap_or(prefix)
                } else {
                    prefix
                };
                let ccy = inst_meta_pos
                    .get(raw_t)
                    .map(|(_, _, c, _)| c.clone())
                    .or_else(|| {
                        row.get("currencyCode")
                            .or_else(|| row.get("instrument").and_then(|i| i.get("currency")))
                            .and_then(|v| v.as_str())
                            .map(|s| s.trim().to_uppercase())
                            .filter(|s| !s.is_empty())
                    })
                    .unwrap_or_else(|| "USD".to_string());
                let mkt_st = t212_session_state(raw_t, &sym);
                let cur_px = row
                    .get("currentPrice")
                    .and_then(|v| v.as_f64())
                    .filter(|v| *v > 0.0)
                    .unwrap_or(px);
                out.push(CreateHoldingRequest {
                    order_type: Some(mkt_st),
                    portfolio_id: None,
                    symbol: sym,
                    asset_type: AssetType::Stock,
                    quantity: Decimal::from_str(&format!("{:.8}", q.abs()))
                        .unwrap_or(Decimal::ZERO),
                    avg_buy_price: Decimal::from_str(&format!("{:.6}", px))
                        .unwrap_or(Decimal::ZERO),
                    currency: if ccy.is_empty() { "USD".into() } else { ccy },
                    side: Some(if q < 0.0 { "SHORT" } else { "LONG" }.into()),
                    stop_loss: Decimal::from_f64_retain(cur_px),
                    take_profit: row
                        .get("walletImpact")
                        .and_then(|w| w.get("unrealizedProfitLoss"))
                        .or_else(|| row.get("ppl"))
                        .and_then(|v| v.as_f64())
                        .and_then(Decimal::from_f64_retain),
                });
            }
            Ok(out)
        }
        _ => Err("Unsupported broker.".into()),
    }
}

pub(crate) async fn sync_t212_free_cash(
    state: &AppState,
    user_id: i64,
    pid: i64,
    api_key: &str,
    api_secret: &str,
) {
    let Ok(client) = reqwest::Client::builder()
        .timeout(std::time::Duration::from_secs(12))
        .build()
    else {
        return;
    };
    let auth_hdr = if api_secret.trim().is_empty() {
        api_key.trim().to_string()
    } else {
        format!(
            "Basic {}",
            b64_encode(format!("{}:{}", api_key.trim(), api_secret.trim()).as_bytes())
        )
    };
    let mut r = match client
        .get(t212_url("live", "account/cash"))
        .header("Authorization", &auth_hdr)
        .send()
        .await
    {
        Ok(res) => res,
        Err(_) => return,
    };
    if r.status() == reqwest::StatusCode::FORBIDDEN
        && let Ok(dr) = client
            .get(t212_url("demo", "account/cash"))
            .header("Authorization", &auth_hdr)
            .send()
            .await
        && dr.status().is_success()
    {
        r = dr;
    }
    if !r.status().is_success() {
        return;
    }
    let Ok(v) = r.json::<serde_json::Value>().await else {
        return;
    };
    let free = v.get("free").and_then(|x| x.as_f64()).unwrap_or(0.0);
    let pie = v.get("pieCash").and_then(|x| x.as_f64()).unwrap_or(0.0);
    let total_free = free + pie;
    let invested = v.get("invested").and_then(|x| x.as_f64()).unwrap_or(0.0);
    let ppl = v.get("ppl").and_then(|x| x.as_f64()).unwrap_or(0.0);
    let total_acct = v
        .get("total")
        .and_then(|x| x.as_f64())
        .unwrap_or(invested + ppl + total_free);
    let mut ccy = "EUR".to_string();
    if let Ok(ir) = client
        .get(t212_url("live", "account/info"))
        .header("Authorization", &auth_hdr)
        .send()
        .await
        && ir.status().is_success()
        && let Ok(iv) = ir.json::<serde_json::Value>().await
        && let Some(cc) = iv.get("currencyCode").and_then(|x| x.as_str())
        && !cc.trim().is_empty()
    {
        ccy = cc.trim().to_uppercase();
    }
    let _ = sqlx::query("UPDATE user_broker_connections SET acct_invested = ?, acct_ppl = ?, acct_free = ?, acct_total = ?, acct_ccy = ? WHERE user_id = ? AND portfolio_id = ? AND broker = 'trading212'")
        .bind(format!("{:.4}", invested)).bind(format!("{:.4}", ppl)).bind(format!("{:.4}", total_free)).bind(format!("{:.4}", total_acct)).bind(&ccy)
        .bind(user_id).bind(pid).execute(&state.db).await;
    let _ = sqlx::query("DELETE FROM cash_ledger WHERE user_id = ? AND portfolio_id = ? AND note = 'Trading 212 Free Cash'")
        .bind(user_id).bind(pid).execute(&state.db).await;
    if total_free > 0.0001 {
        let now_ts = SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .unwrap_or_default()
            .as_secs() as i64;
        let _ = sqlx::query("INSERT INTO cash_ledger (user_id, portfolio_id, entry_type, amount, currency, note, occurred_at) VALUES (?, ?, 'DEPOSIT', ?, ?, 'Trading 212 Free Cash', ?)")
            .bind(user_id).bind(pid).bind(format!("{:.2}", total_free)).bind(&ccy).bind(now_ts).execute(&state.db).await;
    }
    sync_t212_history(&client, &auth_hdr, "live", &state.db, user_id, pid, &ccy).await;
    sync_t212_pies(&client, &auth_hdr, &state.db, user_id, pid, &ccy).await;
}

async fn sync_t212_pies(
    client: &reqwest::Client,
    auth_hdr: &str,
    db: &SqlitePool,
    user_id: i64,
    pid: i64,
    ccy: &str,
) {
    let mut env = "live";
    let mut r = match client
        .get(t212_url(env, "pies"))
        .header("Authorization", auth_hdr)
        .send()
        .await
    {
        Ok(res) => res,
        Err(_) => return,
    };
    if r.status() == reqwest::StatusCode::FORBIDDEN
        && let Ok(dr) = client
            .get(t212_url("demo", "pies"))
            .header("Authorization", auth_hdr)
            .send()
            .await
        && dr.status().is_success()
    {
        env = "demo";
        r = dr;
    }
    if !r.status().is_success() {
        return;
    }
    let Ok(list) = r.json::<Vec<serde_json::Value>>().await else {
        return;
    };

    let inst_meta = get_t212_inst_meta(client, env, auth_hdr).await;

    let prev_pies: Vec<serde_json::Value> = sqlx::query_as::<_, (String,)>(
        "SELECT COALESCE(pies_json, '[]') FROM user_broker_connections WHERE user_id = ? AND portfolio_id = ? AND broker = 'trading212' LIMIT 1",
    )
    .bind(user_id)
    .bind(pid)
    .fetch_optional(db)
    .await
    .ok()
    .flatten()
    .and_then(|(s,)| serde_json::from_str(&s).ok())
    .unwrap_or_default();

    let mut pies_out: Vec<serde_json::Value> = Vec::new();
    for (idx, item) in list.iter().take(24).enumerate() {
        let Some(pie_id) = item.get("id").and_then(|x| x.as_i64()) else {
            continue;
        };
        if idx > 0 {
            tokio::time::sleep(std::time::Duration::from_millis(5200)).await;
        }
        let cash = item.get("cash").and_then(|x| x.as_f64()).unwrap_or(0.0);
        let res_obj = item.get("result");
        let invested = res_obj
            .and_then(|x| x.get("priceAvgInvestedValue"))
            .and_then(|x| x.as_f64())
            .unwrap_or(0.0);
        let cur_val = res_obj
            .and_then(|x| x.get("priceAvgValue"))
            .and_then(|x| x.as_f64())
            .unwrap_or(invested);
        let pnl = res_obj
            .and_then(|x| x.get("priceAvgResult"))
            .and_then(|x| x.as_f64())
            .unwrap_or(cur_val - invested);
        let pnl_pct = res_obj
            .and_then(|x| x.get("priceAvgResultCoef"))
            .and_then(|x| x.as_f64())
            .map(|c| c * 100.0)
            .unwrap_or_else(|| {
                if invested > 0.0 {
                    (pnl / invested) * 100.0
                } else {
                    0.0
                }
            });

        let cached = prev_pies
            .iter()
            .find(|p| p.get("id").and_then(|x| x.as_i64()) == Some(pie_id));
        let mut name = cached
            .and_then(|p| p.get("name").and_then(|x| x.as_str()))
            .filter(|n| !n.starts_with("Pie #"))
            .map(str::to_string)
            .unwrap_or_else(|| format!("Pie #{}", pie_id));
        let mut goal = item
            .get("goal")
            .and_then(|x| x.as_f64())
            .or_else(|| cached.and_then(|p| p.get("goal").and_then(|x| x.as_f64())))
            .unwrap_or(0.0);
        let mut slices: Vec<serde_json::Value> = cached
            .and_then(|p| p.get("slices").and_then(|x| x.as_array()))
            .cloned()
            .unwrap_or_default();

        let mut dr_opt = client
            .get(t212_url(env, &format!("pies/{}", pie_id)))
            .header("Authorization", auth_hdr)
            .send()
            .await
            .ok();
        if dr_opt
            .as_ref()
            .is_some_and(|res| res.status() == reqwest::StatusCode::TOO_MANY_REQUESTS)
        {
            tokio::time::sleep(std::time::Duration::from_millis(5500)).await;
            dr_opt = client
                .get(t212_url(env, &format!("pies/{}", pie_id)))
                .header("Authorization", auth_hdr)
                .send()
                .await
                .ok();
        }
        if let Some(dr) = dr_opt
            && dr.status().is_success()
            && let Ok(dv) = dr.json::<serde_json::Value>().await
        {
            if let Some(n) = dv
                .get("settings")
                .and_then(|s| s.get("name"))
                .and_then(|x| x.as_str())
                && !n.trim().is_empty()
            {
                name = n.trim().to_string();
            }
            if let Some(g) = dv
                .get("settings")
                .and_then(|s| s.get("goal"))
                .and_then(|x| x.as_f64())
                && g > 0.0
            {
                goal = g;
            }
            if let Some(insts) = dv.get("instruments").and_then(|x| x.as_array()) {
                let mut fresh_slices: Vec<serde_json::Value> = Vec::new();
                for ins in insts {
                    let raw_t = ins.get("ticker").and_then(|x| x.as_str()).unwrap_or("");
                    if raw_t.is_empty() {
                        continue;
                    }
                    let (sym, full_name, s_ccy, _isin) =
                        inst_meta.get(raw_t).cloned().unwrap_or_else(|| {
                            let fb = raw_t
                                .split('_')
                                .next()
                                .unwrap_or(raw_t)
                                .trim()
                                .to_uppercase();
                            let prev_sl = cached
                                .and_then(|p| p.get("slices").and_then(|x| x.as_array()))
                                .and_then(|arr| {
                                    arr.iter().find(|s| {
                                        s.get("symbol").and_then(|v| v.as_str())
                                            == Some(fb.as_str())
                                            || s.get("raw_symbol").and_then(|v| v.as_str())
                                                == Some(fb.as_str())
                                    })
                                });
                            let ps = prev_sl
                                .and_then(|s| s.get("symbol").and_then(|v| v.as_str()))
                                .unwrap_or(&fb)
                                .to_string();
                            let pn = prev_sl
                                .and_then(|s| s.get("name").and_then(|v| v.as_str()))
                                .filter(|n| !n.is_empty() && *n != fb)
                                .unwrap_or(&ps)
                                .to_string();
                            let pc = prev_sl
                                .and_then(|s| s.get("currency").and_then(|v| v.as_str()))
                                .unwrap_or("USD")
                                .to_string();
                            (ps, pn, pc, String::new())
                        });
                    let cur_share = ins
                        .get("currentShare")
                        .and_then(|x| x.as_f64())
                        .unwrap_or(0.0);
                    let exp_share = ins
                        .get("expectedShare")
                        .and_then(|x| x.as_f64())
                        .unwrap_or(0.0);
                    let share_pct = if cur_share > 0.0 {
                        cur_share * 100.0
                    } else {
                        exp_share * 100.0
                    };
                    let res_obj = ins.get("result");
                    let s_val = res_obj
                        .and_then(|r| r.get("priceAvgValue"))
                        .and_then(|x| x.as_f64())
                        .unwrap_or(0.0);
                    let s_inv = res_obj
                        .and_then(|r| r.get("priceAvgInvestedValue"))
                        .and_then(|x| x.as_f64())
                        .unwrap_or(0.0);
                    let s_pnl = res_obj
                        .and_then(|r| r.get("priceAvgResult"))
                        .and_then(|x| x.as_f64())
                        .unwrap_or(s_val - s_inv);
                    let s_coef = res_obj
                        .and_then(|r| r.get("priceAvgResultCoef"))
                        .and_then(|x| x.as_f64());
                    let s_pnl_pct = s_coef.map(|c| c * 100.0).unwrap_or_else(|| {
                        if s_inv > 0.0 {
                            (s_pnl / s_inv) * 100.0
                        } else {
                            0.0
                        }
                    });
                    let s_qty = res_obj
                        .and_then(|r| r.get("quantity"))
                        .and_then(|x| x.as_f64())
                        .unwrap_or(0.0);
                    fresh_slices.push(serde_json::json!({
                        "raw_ticker": raw_t,
                        "symbol": sym,
                        "name": full_name,
                        "currency": s_ccy,
                        "share_pct": (share_pct * 10.0).round() / 10.0,
                        "target_pct": (exp_share * 1000.0).round() / 10.0,
                        "actual_pct": (cur_share * 1000.0).round() / 10.0,
                        "value": (s_val * 100.0).round() / 100.0,
                        "invested": (s_inv * 100.0).round() / 100.0,
                        "quantity": s_qty,
                        "pnl": (s_pnl * 100.0).round() / 100.0,
                        "pnl_pct": (s_pnl_pct * 100.0).round() / 100.0,
                    }));
                }
                if !fresh_slices.is_empty() {
                    slices = fresh_slices;
                }
            }
        }
        slices.sort_by(|a, b| {
            b.get("share_pct")
                .and_then(|x| x.as_f64())
                .unwrap_or(0.0)
                .partial_cmp(&a.get("share_pct").and_then(|x| x.as_f64()).unwrap_or(0.0))
                .unwrap_or(std::cmp::Ordering::Equal)
        });
        pies_out.push(serde_json::json!({
            "id": pie_id,
            "name": name,
            "currency": ccy,
            "goal": (goal * 100.0).round() / 100.0,
            "value": ((cur_val + cash) * 100.0).round() / 100.0,
            "invested": (invested * 100.0).round() / 100.0,
            "cash": (cash * 100.0).round() / 100.0,
            "pnl": (pnl * 100.0).round() / 100.0,
            "pnl_pct": (pnl_pct * 100.0).round() / 100.0,
            "slices": slices,
        }));
    }
    if let Ok(raw_json) = serde_json::to_string(&pies_out) {
        let _ = sqlx::query("UPDATE user_broker_connections SET pies_json = ? WHERE user_id = ? AND portfolio_id = ? AND broker = 'trading212'")
            .bind(raw_json)
            .bind(user_id)
            .bind(pid)
            .execute(db)
            .await;
    }
}

fn parse_iso_ts(raw: &str) -> Option<i64> {
    let t = raw.trim();
    if t.len() < 19 {
        return None;
    }
    let (y, m, d): (i64, i64, i64) = (
        t.get(0..4)?.parse().ok()?,
        t.get(5..7)?.parse().ok()?,
        t.get(8..10)?.parse().ok()?,
    );
    let (hh, mm, ss): (i64, i64, i64) = (
        t.get(11..13)?.parse().ok()?,
        t.get(14..16)?.parse().ok()?,
        t.get(17..19)?.parse().ok()?,
    );
    let y_adj = if m <= 2 { y - 1 } else { y };
    let era = y_adj.div_euclid(400);
    let yoe = y_adj - era * 400;
    let doy = (153 * (if m > 2 { m - 3 } else { m + 9 }) + 2) / 5 + d - 1;
    let days = era * 146097 + yoe * 365 + yoe / 4 - yoe / 100 + doy - 719468;
    Some(days * 86400 + hh * 3600 + mm * 60 + ss)
}

async fn sync_t212_history(
    client: &reqwest::Client,
    auth_hdr: &str,
    sub: &str,
    db: &SqlitePool,
    user_id: i64,
    pid: i64,
    default_ccy: &str,
) {
    let now_ts = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .unwrap_or_default()
        .as_secs() as i64;
    if let Ok(or_res) = client
        .get(t212_url(sub, "history/orders?limit=50"))
        .header("Authorization", auth_hdr)
        .send()
        .await
        && or_res.status().is_success()
        && let Ok(ov) = or_res.json::<serde_json::Value>().await
    {
        let items = ov
            .get("items")
            .and_then(|x| x.as_array())
            .cloned()
            .or_else(|| ov.as_array().cloned())
            .unwrap_or_default();
        for it in items {
            let ord = it.get("order").unwrap_or(&it);
            let fill = it.get("fill").unwrap_or(&it);
            let st = ord
                .get("status")
                .or_else(|| it.get("status"))
                .and_then(|x| x.as_str())
                .unwrap_or("FILLED")
                .to_uppercase();
            if st != "FILLED" && st != "EXECUTED" {
                continue;
            }
            let oid = ord
                .get("id")
                .or_else(|| it.get("id"))
                .and_then(|x| {
                    x.as_i64()
                        .map(|n| n.to_string())
                        .or_else(|| x.as_str().map(|s| s.to_string()))
                })
                .unwrap_or_default();
            let raw_t = ord
                .get("ticker")
                .or_else(|| ord.get("instrument").and_then(|i| i.get("ticker")))
                .or_else(|| it.get("ticker"))
                .and_then(|x| x.as_str())
                .unwrap_or("")
                .trim();
            let q_raw = fill
                .get("quantity")
                .or_else(|| ord.get("filledQuantity"))
                .or_else(|| ord.get("quantity"))
                .and_then(|x| x.as_f64())
                .unwrap_or(0.0);
            let qty = q_raw.abs();
            if oid.is_empty() || raw_t.is_empty() || qty <= 0.0 {
                continue;
            }
            let sym = raw_t.split('_').next().unwrap_or(raw_t).to_uppercase();
            let is_sell = ord
                .get("side")
                .or_else(|| it.get("side"))
                .and_then(|x| x.as_str())
                .unwrap_or(if q_raw < 0.0 { "SELL" } else { "BUY" })
                .eq_ignore_ascii_case("SELL")
                || q_raw < 0.0;
            let f_val = fill
                .get("filledValue")
                .or_else(|| ord.get("filledValue"))
                .and_then(|x| x.as_f64())
                .unwrap_or(0.0)
                .abs();
            let px = fill
                .get("price")
                .or_else(|| ord.get("fillPrice"))
                .or_else(|| ord.get("limitPrice"))
                .and_then(|x| x.as_f64())
                .filter(|p| *p > 0.0)
                .unwrap_or_else(|| if f_val > 0.0 { f_val / qty } else { 0.0 });
            let occ_ccy = fill
                .get("walletImpact")
                .and_then(|w| w.get("currency"))
                .or_else(|| ord.get("currency"))
                .and_then(|x| x.as_str())
                .unwrap_or(default_ccy)
                .trim()
                .to_uppercase();
            let ts = fill
                .get("filledAt")
                .or_else(|| ord.get("dateExecuted"))
                .or_else(|| ord.get("dateCreated"))
                .and_then(|x| x.as_str())
                .and_then(parse_iso_ts)
                .unwrap_or(now_ts);
            let tag = format!("[T212:#{}]", oid);
            let n_ex: i64 = sqlx::query_scalar("SELECT COUNT(*) FROM notifications WHERE user_id = ? AND portfolio_id = ? AND body LIKE ?").bind(user_id).bind(pid).bind(format!("%{}%", tag)).fetch_one(db).await.unwrap_or(0);
            if n_ex == 0 {
                let kind = if is_sell { "MANUAL" } else { "OPENED" };
                let title = if is_sell {
                    format!("T212 Sell Executed: {}", sym)
                } else {
                    format!("T212 Buy Executed: {}", sym)
                };
                let body = format!(
                    "{} {:.4} {} @ {:.4} {} {}",
                    if is_sell { "SELL" } else { "BUY" },
                    qty,
                    sym,
                    px,
                    occ_ccy,
                    tag
                );
                let _ = sqlx::query("INSERT INTO notifications (user_id, portfolio_id, kind, symbol, title, body, is_read, created_at) VALUES (?, ?, ?, ?, ?, ?, 1, ?)").bind(user_id).bind(pid).bind(kind).bind(&sym).bind(&title).bind(&body).bind(ts).execute(db).await;
            }
            if is_sell {
                let reason = format!("T212:#{}", oid);
                let c_ex: i64 = sqlx::query_scalar("SELECT COUNT(*) FROM closed_trades WHERE user_id = ? AND portfolio_id = ? AND close_reason = ?").bind(user_id).bind(pid).bind(&reason).fetch_one(db).await.unwrap_or(0);
                if c_ex == 0 {
                    let pnl = fill
                        .get("walletImpact")
                        .and_then(|w| w.get("realisedProfitLoss"))
                        .or_else(|| ord.get("result"))
                        .and_then(|x| x.as_f64())
                        .unwrap_or(0.0);
                    let entry_px = if px > 0.0 {
                        (px - (pnl / qty)).max(0.0001)
                    } else {
                        px
                    };
                    let _ = sqlx::query("INSERT INTO closed_trades (user_id, portfolio_id, symbol, asset_type, side, currency, quantity, entry_price, exit_price, realized_pnl, close_reason, closed_at) VALUES (?, ?, ?, 'Stock', 'LONG', ?, ?, ?, ?, ?, ?, ?)").bind(user_id).bind(pid).bind(&sym).bind(&occ_ccy).bind(format!("{:.6}", qty)).bind(format!("{:.4}", entry_px)).bind(format!("{:.4}", px)).bind(format!("{:.2}", pnl)).bind(&reason).bind(ts).execute(db).await;
                }
            }
        }
    }
    if let Ok(dv_res) = client
        .get(t212_url(sub, "history/dividends?limit=50"))
        .header("Authorization", auth_hdr)
        .send()
        .await
        && dv_res.status().is_success()
        && let Ok(dv) = dv_res.json::<serde_json::Value>().await
    {
        for it in dv
            .get("items")
            .and_then(|x| x.as_array())
            .cloned()
            .unwrap_or_default()
        {
            let ref_id = it
                .get("reference")
                .and_then(|x| x.as_str())
                .unwrap_or("")
                .trim();
            let amt = it.get("amount").and_then(|x| x.as_f64()).unwrap_or(0.0);
            if ref_id.is_empty() || amt <= 0.0 {
                continue;
            }
            let raw_t = it.get("ticker").and_then(|x| x.as_str()).unwrap_or("DIV");
            let sym = raw_t.split('_').next().unwrap_or(raw_t).to_uppercase();
            let d_ccy = it
                .get("currency")
                .and_then(|x| x.as_str())
                .unwrap_or(default_ccy)
                .trim()
                .to_uppercase();
            let ts = it
                .get("paidOn")
                .and_then(|x| x.as_str())
                .and_then(parse_iso_ts)
                .unwrap_or(now_ts);
            let note = format!("T212 Dividend #{}", ref_id);
            let ex: i64 = sqlx::query_scalar("SELECT COUNT(*) FROM cash_ledger WHERE user_id = ? AND portfolio_id = ? AND note = ?").bind(user_id).bind(pid).bind(&note).fetch_one(db).await.unwrap_or(0);
            if ex == 0 {
                let _ = sqlx::query("INSERT INTO cash_ledger (user_id, portfolio_id, entry_type, amount, currency, note, occurred_at) VALUES (?, ?, 'DIVIDEND', ?, ?, ?, ?)").bind(user_id).bind(pid).bind(format!("{:.2}", amt)).bind(&d_ccy).bind(&note).bind(ts).execute(db).await;
                let _ = sqlx::query("INSERT INTO notifications (user_id, portfolio_id, kind, symbol, title, body, is_read, created_at) VALUES (?, ?, 'DIVIDEND', ?, ?, ?, 1, ?)").bind(user_id).bind(pid).bind(&sym).bind(format!("Dividend Paid: {}", sym)).bind(format!("+{:.2} {} ({})", amt, d_ccy, note)).bind(ts).execute(db).await;
            }
        }
    }
    let tx_url = format!(
        "https://{}.{}.com/api/v0/history/transactions?limit=50",
        sub, "trading212"
    );
    if let Ok(tx_res) = client
        .get(&tx_url)
        .header("Authorization", auth_hdr)
        .send()
        .await
        && tx_res.status().is_success()
        && let Ok(tv) = tx_res.json::<serde_json::Value>().await
    {
        for it in tv
            .get("items")
            .and_then(|x| x.as_array())
            .cloned()
            .unwrap_or_default()
        {
            let ref_id = it
                .get("reference")
                .and_then(|x| x.as_str())
                .unwrap_or("")
                .trim();
            let amt = it.get("amount").and_then(|x| x.as_f64()).unwrap_or(0.0);
            if ref_id.is_empty() || amt.abs() <= 0.0001 {
                continue;
            }
            let etype = if it
                .get("type")
                .and_then(|x| x.as_str())
                .unwrap_or("")
                .to_uppercase()
                .contains("WITHDRAW")
                || amt < 0.0
            {
                "WITHDRAW"
            } else {
                "DEPOSIT"
            };
            let t_ccy = it
                .get("currency")
                .and_then(|x| x.as_str())
                .unwrap_or(default_ccy)
                .trim()
                .to_uppercase();
            let ts = it
                .get("dateTime")
                .and_then(|x| x.as_str())
                .and_then(parse_iso_ts)
                .unwrap_or(now_ts);
            let note = format!("T212 Tx #{}", ref_id);
            let ex: i64 = sqlx::query_scalar("SELECT COUNT(*) FROM cash_ledger WHERE user_id = ? AND portfolio_id = ? AND note = ?").bind(user_id).bind(pid).bind(&note).fetch_one(db).await.unwrap_or(0);
            if ex == 0 {
                let _ = sqlx::query("INSERT INTO cash_ledger (user_id, portfolio_id, entry_type, amount, currency, note, occurred_at) VALUES (?, ?, ?, ?, ?, ?, ?)").bind(user_id).bind(pid).bind(etype).bind(format!("{:.2}", amt.abs())).bind(&t_ccy).bind(&note).bind(ts).execute(db).await;
            }
        }
    }
}

pub(crate) async fn reconcile_broker_positions(
    state: &AppState,
    user_id: i64,
    pid: i64,
    broker: &str,
    items: Vec<CreateHoldingRequest>,
) -> BulkImportResponse {
    let src_tag = format!("broker:{}", broker);
    let existing: Vec<(i64, String, String, String, String, String)> = sqlx::query_as("SELECT id, symbol, side, quantity, avg_buy_price, currency FROM holdings WHERE user_id = ? AND portfolio_id = ? AND source = ?")
        .bind(user_id).bind(pid).bind(&src_tag).fetch_all(&state.db).await.unwrap_or_default();
    let (mut seen, mut imported, mut updated, mut errors) =
        (std::collections::HashSet::new(), 0usize, 0usize, Vec::new());
    let (mut sum_ppl, mut sum_cost_est, mut has_ppl) = (Decimal::ZERO, Decimal::ZERO, false);
    for (idx, input) in items.into_iter().enumerate() {
        if let Err(msg) = validate_holding_input(
            &input.symbol,
            input.asset_type.clone(),
            input.quantity,
            input.avg_buy_price,
            &input.currency,
        ) {
            errors.push(format!("Row {}: {}", idx + 1, msg));
            continue;
        }
        let at_str = match input.asset_type {
            AssetType::Stock => "Stock",
            AssetType::Forex => "Forex",
            AssetType::Crypto => "Crypto",
            AssetType::Index => "Index",
        };
        let mut sym = input.symbol.trim().to_uppercase();
        let mut ccy = input.currency.trim().to_uppercase();
        if input.asset_type == AssetType::Forex {
            sym = sym.replace(['/', '-'], "");
            if sym.len() == 6 {
                ccy = sym[3..].to_string();
            }
        }
        let side = if input
            .side
            .as_deref()
            .unwrap_or("LONG")
            .eq_ignore_ascii_case("SHORT")
        {
            "SHORT"
        } else {
            "LONG"
        };
        let (qs, ps) = (
            input.quantity.normalize().to_string(),
            input.avg_buy_price.normalize().to_string(),
        );
        if let Some(p_val) = input.take_profit {
            has_ppl = true;
            sum_ppl += p_val;
            if let Some(cp) = input.stop_loss
                && !cp.is_zero()
                && cp != input.avg_buy_price
            {
                let implied_eur_per_unit = p_val / (cp - input.avg_buy_price);
                sum_cost_est += (input.avg_buy_price * implied_eur_per_unit).abs();
            }
        }
        let bst = input.order_type.clone().unwrap_or_else(|| "REGULAR".into());
        if let Some((hid, _, _, eq, epx, eccy)) = existing.iter().find(|(hid, es, eside, _, _, _)| !seen.contains(hid) && es == &sym && eside == side) {
            seen.insert(*hid);
            if eq != &qs || epx != &ps || eccy != &ccy {
                let _ = sqlx::query("UPDATE holdings SET quantity = ?, avg_buy_price = ?, currency = ? WHERE id = ? AND user_id = ?")
                    .bind(&qs).bind(&ps).bind(&ccy).bind(*hid).bind(user_id).execute(&state.db).await;
                updated += 1;
            }
            if let Some(bp) = input.stop_loss {
                state.broker_prices.write().await.insert((pid, sym.clone()), (bp, bst));
                if let Some(bp_f) = rust_decimal::prelude::ToPrimitive::to_f64(&bp) {
                    record_t212_daily_ref(&state.db, &sym, &ccy, bp_f).await;
                }
                evaluate_broker_price_alerts(&state.db, &sym, bp).await;
            } else if let Ok((lp, _, _)) = verify_asset_live(&sym, &input.asset_type, input.avg_buy_price).await {
                state.broker_prices.write().await.insert((pid, sym.clone()), (lp, bst));
            }
        } else if sqlx::query("INSERT INTO holdings (user_id, portfolio_id, symbol, asset_type, quantity, avg_buy_price, currency, side, status, trigger_dir, source) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'OPEN', 'BELOW', ?)")
            .bind(user_id).bind(pid).bind(&sym).bind(at_str).bind(&qs).bind(&ps).bind(&ccy).bind(side).bind(&src_tag)
            .execute(&state.db).await.is_ok()
        {
            imported += 1;
            if let Some(bp) = input.stop_loss {
                state.broker_prices.write().await.insert((pid, sym.clone()), (bp, bst));
            } else if let Ok((lp, _, _)) = verify_asset_live(&sym, &input.asset_type, input.avg_buy_price).await {
                state.broker_prices.write().await.insert((pid, sym.clone()), (lp, bst));
            }
        }
    }
    for (hid, _, _, _, _, _) in existing {
        if !seen.contains(&hid) {
            let _ = sqlx::query("DELETE FROM holdings WHERE id = ? AND user_id = ?")
                .bind(hid)
                .bind(user_id)
                .execute(&state.db)
                .await;
            updated += 1;
        }
    }
    if broker == "trading212" && has_ppl && sum_cost_est > Decimal::ZERO {
        let inv_v = sum_cost_est.round_dp(2);
        let ppl_v = sum_ppl.round_dp(2);
        let tot_v = (inv_v + ppl_v).round_dp(2);
        let _ = sqlx::query("UPDATE user_broker_connections SET acct_invested = ?, acct_ppl = ?, acct_free = COALESCE(NULLIF(acct_free,''), '0.0000'), acct_total = ?, acct_ccy = COALESCE(NULLIF(acct_ccy,''), 'EUR') WHERE user_id = ? AND portfolio_id = ? AND broker = 'trading212'")
            .bind(inv_v.to_string()).bind(ppl_v.to_string()).bind(tot_v.to_string()).bind(user_id).bind(pid)
            .execute(&state.db).await;
    }
    if broker == "trading212" && has_ppl {
        let inv_v = if sum_cost_est > Decimal::ZERO {
            sum_cost_est.round_dp(2)
        } else {
            Decimal::from(10)
        };
        let ppl_v = sum_ppl.round_dp(2);
        let tot_v = (inv_v + ppl_v).round_dp(2);
        let _ = sqlx::query("UPDATE user_broker_connections SET acct_invested = ?, acct_ppl = ?, acct_free = COALESCE(NULLIF(acct_free,''), '0.0000'), acct_total = ?, acct_ccy = COALESCE(NULLIF(acct_ccy,''), 'EUR') WHERE user_id = ? AND portfolio_id = ? AND broker = 'trading212'")
            .bind(inv_v.to_string()).bind(ppl_v.to_string()).bind(tot_v.to_string()).bind(user_id).bind(pid)
            .execute(&state.db).await;
    }
    BulkImportResponse {
        imported,
        skipped_duplicates: updated,
        errors,
    }
}

pub(crate) async fn list_broker_connections(
    State((state, _)): State<(AppState, u64)>,
    headers: HeaderMap,
) -> impl IntoResponse {
    let Some(user) = current_user(&state.db, &headers).await else {
        return StatusCode::UNAUTHORIZED.into_response();
    };
    type BrokerConnRow = (
        i64,
        i64,
        String,
        String,
        String,
        String,
        Option<i64>,
        String,
    );
    let rows: Vec<BrokerConnRow> = sqlx::query_as("SELECT c.id, c.portfolio_id, COALESCE(p.name, 'Read-Only'), c.broker, c.api_key_enc, c.api_secret_enc, c.last_synced_at, c.last_status FROM user_broker_connections c LEFT JOIN portfolios p ON p.id = c.portfolio_id WHERE c.user_id = ? ORDER BY c.id DESC")
        .bind(user.id).fetch_all(&state.db).await.unwrap_or_default();
    let list: Vec<BrokerConnectionView> = rows
        .into_iter()
        .map(
            |(
                id,
                portfolio_id,
                portfolio_name,
                broker,
                k_enc,
                s_enc,
                last_synced_at,
                last_status,
            )| {
                let plain = security::decrypt_secret(&k_enc).unwrap_or(k_enc);
                BrokerConnectionView {
                    id,
                    portfolio_id,
                    portfolio_name,
                    broker,
                    masked_key: mask_broker_key(&plain),
                    has_secret: !s_enc.is_empty(),
                    last_synced_at,
                    last_status,
                }
            },
        )
        .collect();
    Json(list).into_response()
}

pub(crate) async fn connect_broker_sync(
    State((state, _)): State<(AppState, u64)>,
    headers: HeaderMap,
    Json(payload): Json<BrokerSyncConnectReq>,
) -> impl IntoResponse {
    let Some(user) = current_user(&state.db, &headers).await else {
        return StatusCode::UNAUTHORIZED.into_response();
    };
    if user.provider == "demo" {
        return (StatusCode::FORBIDDEN, "Disabled in Demo Mode.").into_response();
    }
    let broker = payload.broker.trim().to_lowercase();
    if !["trading212", "binance", "ibkr"].contains(&broker.as_str())
        || payload.api_key.trim().len() < 6
    {
        return (StatusCode::BAD_REQUEST, "Invalid broker or API key.").into_response();
    }
    if (broker == "binance" || broker == "ibkr") && payload.api_secret.trim().is_empty() {
        return (StatusCode::BAD_REQUEST, "Secret / Query ID required.").into_response();
    }
    let pid: i64 = if let Ok(Some(ep)) = sqlx::query_scalar::<_, i64>("SELECT id FROM portfolios WHERE user_id = ? AND mode = 'broker_sync' AND broker = ? LIMIT 1")
        .bind(user.id).bind(&broker).fetch_optional(&state.db).await
    {
        ep
    } else {
        let cnt: i64 = sqlx::query_scalar("SELECT COUNT(*) FROM portfolios WHERE user_id = ?").bind(user.id).fetch_one(&state.db).await.unwrap_or(0);
        if cnt >= 3 {
            return (StatusCode::BAD_REQUEST, "Maximum 3 portfolios allowed.").into_response();
        }
        sqlx::query("INSERT INTO portfolios (user_id, name, mode, broker) VALUES (?, ?, 'broker_sync', ?)")
            .bind(user.id).bind(format!("{} (Read-Only)", broker_display_name(&broker))).bind(&broker)
            .execute(&state.db).await.map(|r| r.last_insert_rowid()).unwrap_or(0)
    };
    let k_enc = security::encrypt_secret(payload.api_key.trim())
        .unwrap_or_else(|_| payload.api_key.trim().to_string());
    let s_enc = if payload.api_secret.trim().is_empty() {
        String::new()
    } else {
        security::encrypt_secret(payload.api_secret.trim())
            .unwrap_or_else(|_| payload.api_secret.trim().to_string())
    };
    let _ = sqlx::query("INSERT INTO user_broker_connections (user_id, portfolio_id, broker, api_key_enc, api_secret_enc, last_status) VALUES (?, ?, ?, ?, ?, 'Saved (Read-Only)') ON CONFLICT(user_id, portfolio_id, broker) DO UPDATE SET api_key_enc = excluded.api_key_enc, api_secret_enc = excluded.api_secret_enc, last_status = 'Saved (Read-Only)'")
        .bind(user.id).bind(pid).bind(&broker).bind(&k_enc).bind(&s_enc).execute(&state.db).await;
    if payload.skip_sync {
        return Json(serde_json::json!({ "saved": true, "portfolio_id": pid, "imported": 0, "skipped_duplicates": 0, "errors": [] })).into_response();
    }
    match fetch_broker_positions(&broker, payload.api_key.trim(), payload.api_secret.trim()).await {
        Ok(items) => {
            let resp = reconcile_broker_positions(&state, user.id, pid, &broker, items).await;
            if broker == "trading212" {
                sync_t212_free_cash(
                    &state,
                    user.id,
                    pid,
                    payload.api_key.trim(),
                    payload.api_secret.trim(),
                )
                .await;
            }
            let _ = sqlx::query("UPDATE user_broker_connections SET last_synced_at = ?, last_status = ? WHERE user_id = ? AND portfolio_id = ? AND broker = ?")
                .bind(SystemTime::now().duration_since(UNIX_EPOCH).unwrap_or_default().as_secs() as i64)
                .bind(format!("Synced {} new, {} updated", resp.imported, resp.skipped_duplicates))
                .bind(user.id).bind(pid).bind(&broker).execute(&state.db).await;
            Json(serde_json::json!({ "portfolio_id": pid, "imported": resp.imported, "skipped_duplicates": resp.skipped_duplicates, "errors": resp.errors })).into_response()
        }
        Err(err) => {
            let _ = sqlx::query("UPDATE user_broker_connections SET last_status = ? WHERE user_id = ? AND portfolio_id = ? AND broker = ?").bind(&err).bind(user.id).bind(pid).bind(&broker).execute(&state.db).await;
            (StatusCode::BAD_GATEWAY, err).into_response()
        }
    }
}

pub(crate) async fn run_broker_sync(
    State((state, _)): State<(AppState, u64)>,
    headers: HeaderMap,
    Json(payload): Json<BrokerSyncRunReq>,
) -> impl IntoResponse {
    let Some(user) = current_user(&state.db, &headers).await else {
        return StatusCode::UNAUTHORIZED.into_response();
    };
    if user.provider == "demo" {
        return (StatusCode::FORBIDDEN, "Disabled in Demo Mode.").into_response();
    }
    let row: Option<(i64, i64, String, String, String)> = if let Some(cid) = payload.connection_id {
        sqlx::query_as("SELECT id, portfolio_id, broker, api_key_enc, api_secret_enc FROM user_broker_connections WHERE id = ? AND user_id = ?")
            .bind(cid).bind(user.id).fetch_optional(&state.db).await.unwrap_or(None)
    } else {
        let pid = resolve_portfolio_id(&state.db, user.id, payload.portfolio_id).await;
        sqlx::query_as("SELECT id, portfolio_id, broker, api_key_enc, api_secret_enc FROM user_broker_connections WHERE user_id = ? AND portfolio_id = ? ORDER BY id DESC LIMIT 1")
            .bind(user.id).bind(pid).fetch_optional(&state.db).await.unwrap_or(None)
    };
    let Some((cid, pid, broker, k_enc, s_enc)) = row else {
        return (StatusCode::NOT_FOUND, "No saved connection.").into_response();
    };
    let (ak, asc) = (
        security::decrypt_secret(&k_enc).unwrap_or(k_enc),
        if s_enc.is_empty() {
            String::new()
        } else {
            security::decrypt_secret(&s_enc).unwrap_or(s_enc)
        },
    );
    match fetch_broker_positions(&broker, &ak, &asc).await {
        Ok(items) => {
            let resp = reconcile_broker_positions(&state, user.id, pid, &broker, items).await;
            if broker == "trading212" {
                sync_t212_free_cash(&state, user.id, pid, &ak, &asc).await;
                let meta_snap = T212_META_CACHE
                    .get_or_init(|| tokio::sync::RwLock::new((0, std::collections::HashMap::new())))
                    .read()
                    .await
                    .1
                    .clone();
                persist_t212_symbol_names(&state.db, &meta_snap).await;
            }
            let _ = sqlx::query("UPDATE user_broker_connections SET last_synced_at = ?, last_status = ? WHERE id = ?")
                .bind(SystemTime::now().duration_since(UNIX_EPOCH).unwrap_or_default().as_secs() as i64)
                .bind(format!("Synced {} new, {} updated", resp.imported, resp.skipped_duplicates))
                .bind(cid).execute(&state.db).await;
            Json(serde_json::json!({ "portfolio_id": pid, "imported": resp.imported, "skipped_duplicates": resp.skipped_duplicates, "errors": resp.errors })).into_response()
        }
        Err(err) => {
            let _ = sqlx::query("UPDATE user_broker_connections SET last_status = ? WHERE id = ?")
                .bind(&err)
                .bind(cid)
                .execute(&state.db)
                .await;
            (StatusCode::BAD_GATEWAY, err).into_response()
        }
    }
}

pub(crate) async fn delete_broker_connection(
    State((state, _)): State<(AppState, u64)>,
    headers: HeaderMap,
    Path(id): Path<i64>,
) -> impl IntoResponse {
    let Some(user) = current_user(&state.db, &headers).await else {
        return StatusCode::UNAUTHORIZED.into_response();
    };
    let _ = sqlx::query("DELETE FROM user_broker_connections WHERE id = ? AND user_id = ?")
        .bind(id)
        .bind(user.id)
        .execute(&state.db)
        .await;
    StatusCode::NO_CONTENT.into_response()
}

async fn evaluate_broker_price_alerts(
    db: &sqlx::SqlitePool,
    symbol: &str,
    price: rust_decimal::Decimal,
) {
    let Ok(alerts) = sqlx::query_as::<_, (i64, i64, Option<i64>, String, String, String)>(
        "SELECT id, user_id, portfolio_id, direction, target_price, note FROM price_alerts WHERE symbol = ? AND active = 1",
    )
    .bind(symbol)
    .fetch_all(db)
    .await else {
        return;
    };
    let now = std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .unwrap_or_default()
        .as_secs() as i64;
    for (aid, uid, alert_pid, dir, tgt_s, note) in alerts {
        let Ok(tgt) = std::str::FromStr::from_str(&tgt_s) else {
            continue;
        };
        let hit = if dir.eq_ignore_ascii_case("BELOW") {
            price <= tgt
        } else {
            price >= tgt
        };
        if hit
            && sqlx::query(
                "UPDATE price_alerts SET active = 0, triggered_at = ? WHERE id = ? AND active = 1",
            )
            .bind(now)
            .bind(aid)
            .execute(db)
            .await
            .map(|r| r.rows_affected() > 0)
            .unwrap_or(false)
        {
            let arrow = if dir.eq_ignore_ascii_case("BELOW") {
                "Sell @"
            } else {
                "Buy @"
            };
            let t = format!("Price Alert: {}", symbol);
            let b = if note.trim().is_empty() {
                format!(
                    "{} {} {} (now {})",
                    symbol,
                    arrow,
                    tgt.round_dp(4).normalize(),
                    price.round_dp(4).normalize()
                )
            } else {
                format!("{} {} {} — {}", symbol, arrow, tgt.normalize(), note.trim())
            };
            crate::push_notif(db, uid, alert_pid, "ALERT", symbol, &t, &b).await;
        }
    }
}

pub(crate) async fn persist_t212_symbol_names(
    db: &SqlitePool,
    meta: &std::collections::HashMap<String, (String, String, String, String)>,
) {
    let _ = sqlx::query("CREATE TABLE IF NOT EXISTS broker_symbol_names (symbol TEXT PRIMARY KEY, full_name TEXT NOT NULL)").execute(db).await;
    for (raw_t, (short, full_name, _, _)) in meta {
        if full_name.trim().is_empty() {
            continue;
        }
        let prefix = raw_t
            .split('_')
            .next()
            .unwrap_or(raw_t)
            .trim()
            .to_uppercase();
        let sym = if raw_t.contains("_US_") && !short.is_empty() {
            short.clone()
        } else {
            prefix
        };
        if !sym.is_empty() && full_name.to_uppercase() != sym {
            let _ = sqlx::query("INSERT INTO broker_symbol_names (symbol, full_name) VALUES (?, ?) ON CONFLICT(symbol) DO UPDATE SET full_name = excluded.full_name")
                .bind(&sym).bind(full_name.trim()).execute(db).await;
        }
    }
}
