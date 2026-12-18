use rust_decimal::Decimal;
use serde::{Deserialize, Serialize};
use std::str::FromStr;

uniffi::setup_scaffolding!();

uniffi::custom_type!(Decimal, String, {
    remote,
    try_lift: |val| Decimal::from_str(&val).map_err(uniffi::deps::anyhow::Error::msg),
    lower: |obj| obj.to_string(),
});

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, uniffi::Enum)]
pub enum AssetType {
    Stock,
    Forex,
    Crypto,
    #[serde(alias = "Commodity", alias = "COMMODITY", alias = "commodity")]
    Index,
}

#[derive(Debug, Clone, Serialize, Deserialize, uniffi::Record)]
pub struct Holding {
    pub symbol: String,
    pub asset_type: AssetType,
    pub quantity: Decimal,
    pub avg_buy_price: Decimal,
    pub currency: String,
}

#[derive(Debug, Clone, Serialize, Deserialize, uniffi::Record)]
pub struct PriceTick {
    pub symbol: String,
    pub price: Decimal,
    pub timestamp: i64,
    pub volume: Option<u64>,
    pub market_state: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize, uniffi::Record)]
pub struct HoldingValuation {
    pub symbol: String,
    pub market_value: Decimal,
    pub cost_basis: Decimal,
    pub unrealized_pnl: Decimal,
    pub pnl_percent: Decimal,
}

#[uniffi::export]
pub fn validate_holding_input(
    symbol: &str,
    asset_type: AssetType,
    quantity: Decimal,
    avg_buy_price: Decimal,
    currency: &str,
) -> Result<(), String> {
    let clean_sym = symbol.trim().to_uppercase();
    if clean_sym.is_empty() || clean_sym.len() > 20 {
        return Err("Symbol must be 1 to 20 characters.".to_string());
    }
    if asset_type == AssetType::Forex {
        let pair = clean_sym.replace(['/', '-'], "");
        if pair.len() != 6
            || !pair.chars().all(|c| c.is_ascii_alphabetic())
            || pair[..3] == pair[3..]
        {
            return Err(
                "Forex symbol must be a 6-letter pair of two distinct currencies (e.g., EURUSD)."
                    .to_string(),
            );
        }
    } else if !clean_sym
        .chars()
        .all(|c| c.is_ascii_alphanumeric() || matches!(c, '.' | '-' | '/' | '^' | '='))
    {
        return Err("Symbol contains invalid characters.".to_string());
    }
    if quantity <= Decimal::ZERO {
        return Err("Quantity must be greater than zero.".to_string());
    }
    if avg_buy_price <= Decimal::ZERO {
        return Err("Average buy price must be greater than zero.".to_string());
    }
    let clean_ccy = currency.trim();
    if clean_ccy.len() != 3 || !clean_ccy.chars().all(|c| c.is_ascii_alphabetic()) {
        return Err("Currency must be a 3-letter ISO code.".to_string());
    }
    Ok(())
}

#[uniffi::export]
pub fn is_valid_market_tick(
    price: Decimal,
    previous_price: Option<Decimal>,
    volume: Option<u64>,
    is_regular_session: bool,
) -> bool {
    if price <= Decimal::ZERO {
        return false;
    }
    if is_regular_session && matches!(volume, Some(0)) {
        return false;
    }
    if let Some(prev) = previous_price
        && prev > Decimal::ZERO
    {
        let diff = if price >= prev {
            price - prev
        } else {
            prev - price
        };
        if (diff / prev) * Decimal::from(100) > Decimal::from(20) {
            return false;
        }
    }
    true
}

#[uniffi::export]
pub fn evaluate_holding(holding: &Holding, current_price: Decimal) -> HoldingValuation {
    let multiplier = if holding.asset_type == AssetType::Forex {
        Decimal::from(100_000)
    } else {
        Decimal::ONE
    };
    let units = holding.quantity * multiplier;
    let cost_basis = units * holding.avg_buy_price;
    let market_value = units * current_price;
    let unrealized_pnl = market_value - cost_basis;
    let pnl_percent = if cost_basis.is_zero() {
        Decimal::ZERO
    } else {
        (unrealized_pnl / cost_basis) * Decimal::from(100)
    };
    HoldingValuation {
        symbol: holding.symbol.clone(),
        market_value,
        cost_basis,
        unrealized_pnl,
        pnl_percent,
    }
}

#[derive(Debug, Clone, Copy, Serialize, Deserialize, PartialEq, Eq, uniffi::Enum)]
pub enum OrderSide {
    Long,
    Short,
}

#[derive(Debug, Clone, Copy, Serialize, Deserialize, PartialEq, Eq, uniffi::Enum)]
pub enum OrderStatus {
    Pending,
    Open,
}

#[derive(Debug, Clone, Copy, Serialize, Deserialize, PartialEq, Eq, uniffi::Enum)]
pub enum TriggerDir {
    Above,
    Below,
}

#[derive(Debug, Clone, Copy, Serialize, Deserialize, PartialEq, Eq, uniffi::Enum)]
pub enum CloseReason {
    Manual,
    StopLoss,
    TakeProfit,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq, uniffi::Record)]
pub struct OrderAlertState {
    pub triggered_open: bool,
    pub close_reason: Option<CloseReason>,
    pub near_sl: bool,
    pub near_tp: bool,
}

#[uniffi::export]
pub fn evaluate_position(
    holding: &Holding,
    current_price: Decimal,
    side: OrderSide,
    status: OrderStatus,
) -> HoldingValuation {
    let multiplier = if holding.asset_type == AssetType::Forex {
        Decimal::from(100_000)
    } else {
        Decimal::ONE
    };
    let units = holding.quantity * multiplier;
    let cost_basis = units * holding.avg_buy_price;
    if status == OrderStatus::Pending {
        return HoldingValuation {
            symbol: holding.symbol.clone(),
            market_value: Decimal::ZERO,
            cost_basis: Decimal::ZERO,
            unrealized_pnl: Decimal::ZERO,
            pnl_percent: Decimal::ZERO,
        };
    }
    let market_value = units * current_price;
    let unrealized_pnl = match side {
        OrderSide::Long => market_value - cost_basis,
        OrderSide::Short => cost_basis - market_value,
    };
    let pnl_percent = if cost_basis.is_zero() {
        Decimal::ZERO
    } else {
        (unrealized_pnl / cost_basis) * Decimal::from(100)
    };
    HoldingValuation {
        symbol: holding.symbol.clone(),
        market_value,
        cost_basis,
        unrealized_pnl,
        pnl_percent,
    }
}

#[uniffi::export]
#[allow(clippy::too_many_arguments)]
pub fn evaluate_order_triggers(
    symbol: &str,
    asset_type: AssetType,
    side: OrderSide,
    status: OrderStatus,
    trigger_dir: TriggerDir,
    entry_price: Decimal,
    current_price: Decimal,
    stop_loss: Option<Decimal>,
    take_profit: Option<Decimal>,
) -> OrderAlertState {
    if status == OrderStatus::Pending {
        let hit = match trigger_dir {
            TriggerDir::Above => current_price >= entry_price,
            TriggerDir::Below => current_price <= entry_price,
        };
        return OrderAlertState {
            triggered_open: hit,
            close_reason: None,
            near_sl: false,
            near_tp: false,
        };
    }
    let warn_buf = if asset_type == AssetType::Forex {
        if symbol.to_uppercase().ends_with("JPY") {
            Decimal::new(10, 2) // 10 pips = 0.10
        } else {
            Decimal::new(10, 4) // 10 pips = 0.0010
        }
    } else {
        current_price * Decimal::new(35, 4) // 0.35%
    };

    let mut close_reason = None;
    let mut near_sl = false;
    let mut near_tp = false;

    if let Some(sl) = stop_loss
        && sl > Decimal::ZERO
    {
        match side {
            OrderSide::Long => {
                if current_price <= sl {
                    close_reason = Some(CloseReason::StopLoss);
                } else if current_price - sl <= warn_buf {
                    near_sl = true;
                }
            }
            OrderSide::Short => {
                if current_price >= sl {
                    close_reason = Some(CloseReason::StopLoss);
                } else if sl - current_price <= warn_buf {
                    near_sl = true;
                }
            }
        }
    }
    if close_reason.is_none()
        && let Some(tp) = take_profit
        && tp > Decimal::ZERO
    {
        match side {
            OrderSide::Long => {
                if current_price >= tp {
                    close_reason = Some(CloseReason::TakeProfit);
                } else if tp - current_price <= warn_buf {
                    near_tp = true;
                }
            }
            OrderSide::Short => {
                if current_price <= tp {
                    close_reason = Some(CloseReason::TakeProfit);
                } else if current_price - tp <= warn_buf {
                    near_tp = true;
                }
            }
        }
    }
    OrderAlertState {
        triggered_open: false,
        close_reason,
        near_sl,
        near_tp,
    }
}

#[derive(Debug, Clone, Copy, PartialEq)]
pub struct OhlcvBar {
    pub ts: i64,
    pub open: f64,
    pub high: f64,
    pub low: f64,
    pub close: f64,
}

#[derive(Debug, Clone, PartialEq)]
pub struct TechnicalRiskMetrics {
    pub atr_14_pct: Option<f64>,
    pub ann_vol_pct: Option<f64>,
    pub max_dd_pct: Option<f64>,
    pub beta_spx: Option<f64>,
    pub rsi_14: Option<f64>,
    pub tech_bullish_pct: Option<f64>,
    pub risk_score: u32,
    pub risk_level: &'static str,
}

pub fn compute_technical_risk(
    bars: &[OhlcvBar],
    bench_bars: &[OhlcvBar],
    leverage_mult: f64,
) -> TechnicalRiskMetrics {
    let lev = leverage_mult.clamp(1.0, 10.0);
    let valid: Vec<OhlcvBar> = bars.iter().copied().filter(|b| b.close > 0.0).collect();
    if valid.len() < 5 {
        let base_sc = if lev >= 3.0 {
            92
        } else if lev >= 2.0 {
            80
        } else {
            52
        };
        let lvl = if base_sc >= 85 {
            "Extreme"
        } else if base_sc >= 68 {
            "High"
        } else if base_sc >= 42 {
            "Moderate"
        } else {
            "Low"
        };
        return TechnicalRiskMetrics {
            atr_14_pct: None,
            ann_vol_pct: None,
            max_dd_pct: None,
            beta_spx: None,
            rsi_14: None,
            tech_bullish_pct: None,
            risk_score: base_sc,
            risk_level: lvl,
        };
    }

    // 1. 14-day ATR %
    let mut trs = Vec::with_capacity(valid.len());
    for i in 1..valid.len() {
        let h = if valid[i].high > 0.0 {
            valid[i].high
        } else {
            valid[i].close
        };
        let l = if valid[i].low > 0.0 {
            valid[i].low
        } else {
            valid[i].close
        };
        let pc = valid[i - 1].close;
        let tr = (h - l).max((h - pc).abs()).max((l - pc).abs());
        trs.push(tr / valid[i].close * 100.0);
    }
    let atr_14_pct = if !trs.is_empty() {
        let start = trs.len().saturating_sub(14);
        let slice = &trs[start..];
        let avg = slice.iter().sum::<f64>() / (slice.len() as f64);
        Some((avg * lev * 100.0).round() / 100.0)
    } else {
        None
    };

    // 2. Daily returns, Annualized Volatility % & Max Drawdown %
    let mut rets = Vec::with_capacity(valid.len());
    let mut peak = valid[0].close;
    let mut max_dd = 0.0f64;
    for i in 0..valid.len() {
        if valid[i].close > peak {
            peak = valid[i].close;
        }
        if peak > 0.0 {
            let dd = ((peak - valid[i].close) / peak) * 100.0;
            if dd > max_dd {
                max_dd = dd;
            }
        }
        if i > 0 {
            rets.push((valid[i].close - valid[i - 1].close) / valid[i - 1].close);
        }
    }
    let ann_vol_pct = if rets.len() >= 4 {
        let mean = rets.iter().sum::<f64>() / (rets.len() as f64);
        let var = rets.iter().map(|r| (r - mean).powi(2)).sum::<f64>() / ((rets.len() - 1) as f64);
        let vol = var.sqrt() * 252.0f64.sqrt() * 100.0 * lev;
        Some((vol * 10.0).round() / 10.0)
    } else {
        None
    };
    let max_dd_pct = Some(((max_dd * lev).min(99.9) * 10.0).round() / 10.0);

    // 3. Beta vs S&P 500
    let beta_spx = if bench_bars.len() >= 8 {
        let mut b_map = std::collections::HashMap::new();
        for i in 1..bench_bars.len() {
            if bench_bars[i].close > 0.0 && bench_bars[i - 1].close > 0.0 {
                let day = bench_bars[i].ts.div_euclid(86400);
                b_map.insert(
                    day,
                    (bench_bars[i].close - bench_bars[i - 1].close) / bench_bars[i - 1].close,
                );
            }
        }
        let mut pairs = Vec::new();
        for i in 1..valid.len() {
            let day = valid[i].ts.div_euclid(86400);
            if let Some(&br) = b_map.get(&day) {
                let ar = ((valid[i].close - valid[i - 1].close) / valid[i - 1].close) * lev;
                pairs.push((ar, br));
            }
        }
        if pairs.len() >= 6 {
            let n = pairs.len() as f64;
            let ma = pairs.iter().map(|p| p.0).sum::<f64>() / n;
            let mb = pairs.iter().map(|p| p.1).sum::<f64>() / n;
            let cov = pairs.iter().map(|p| (p.0 - ma) * (p.1 - mb)).sum::<f64>();
            let var_b = pairs.iter().map(|p| (p.1 - mb).powi(2)).sum::<f64>();
            if var_b > 1e-12 {
                Some(((cov / var_b).clamp(-3.0, 6.0) * 100.0).round() / 100.0)
            } else {
                None
            }
        } else {
            None
        }
    } else {
        None
    };

    // 4. RSI-14 & EMA-20 Technical Bullish %
    let rsi_14 = if rets.len() >= 6 {
        let start = rets.len().saturating_sub(14);
        let slice = &rets[start..];
        let mut gains = 0.0;
        let mut losses = 0.0;
        for &r in slice {
            if r > 0.0 {
                gains += r;
            } else {
                losses -= r;
            }
        }
        let rsi = if losses <= 1e-12 {
            if gains > 0.0 { 88.0 } else { 50.0 }
        } else {
            let rs = (gains / slice.len() as f64) / (losses / slice.len() as f64);
            100.0 - (100.0 / (1.0 + rs))
        };
        Some((rsi * 10.0).round() / 10.0)
    } else {
        None
    };

    let k20 = 2.0 / 21.0;
    let mut ema20 = valid[0].close;
    for b in &valid[1..] {
        ema20 = b.close * k20 + ema20 * (1.0 - k20);
    }
    let last_c = valid.last().map(|b| b.close).unwrap_or(ema20);
    let ema_dist_pct = if ema20 > 0.0 {
        ((last_c - ema20) / ema20) * 100.0
    } else {
        0.0
    };
    let ema_score = (50.0 + ema_dist_pct * 3.5).clamp(15.0, 85.0);
    let tech_bull = match rsi_14 {
        Some(rsi) => (rsi * 0.55 + ema_score * 0.45).clamp(8.0, 94.0),
        None => ema_score,
    };

    // 5. Quantitative Risk Score (1-100)
    let vol_component = ann_vol_pct.unwrap_or(28.0 * lev);
    let atr_component = atr_14_pct.unwrap_or(2.0 * lev) * 9.5;
    let raw_sc = (vol_component * 0.72 + atr_component * 0.45 + (lev - 1.0) * 14.0).round();
    let risk_score = (raw_sc as i64).clamp(15, 98) as u32;
    let risk_level = if risk_score >= 82 {
        "Extreme"
    } else if risk_score >= 64 {
        "High"
    } else if risk_score >= 38 {
        "Moderate"
    } else {
        "Low"
    };

    TechnicalRiskMetrics {
        atr_14_pct,
        ann_vol_pct,
        max_dd_pct,
        beta_spx,
        rsi_14,
        tech_bullish_pct: Some(tech_bull.round()),
        risk_score,
        risk_level,
    }
}
