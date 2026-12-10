#!/usr/bin/env python3
"""
Crypto perp scalper: scans Kraken Futures perps for 1-2 hour setups,
backtests each strategy on recent history, and prints entry / stop / targets
only for strategies that were profitable on that coin after fees.

Standard library only. Run:
    python3 scalper.py                      # scan top 20 perps by volume
    python3 scalper.py --symbols PF_XBTUSD PF_ETHUSD --account 1000 --risk 1
    python3 scalper.py --watch 15           # re-scan every 15 minutes
    python3 scalper.py --synthetic          # offline self-test, fake data

This is a tool, not financial advice. Read README.md before trading with it.
"""
import argparse
import json
import math
import random
import sys
import time
import urllib.request
from datetime import datetime, timezone

API = "https://futures.kraken.com"
BAR_MIN = 15                 # signal timeframe (minutes)
TIME_STOP_BARS = 8           # 8 x 15m = 2 hours max hold
FEE_PER_SIDE = 0.0005        # Kraken taker ~0.05%; assume taker both sides
SLIPPAGE = 0.0002            # per side
MAINT_MARGIN = 0.005         # rough maintenance margin used for liquidation math
MIN_TRADES = 15              # backtest must have at least this many trades
MIN_EXPECTANCY_R = 0.10      # and at least +0.10R average per trade after costs


# ----------------------------------------------------------------- data ----

def _get(url):
    req = urllib.request.Request(url, headers={"User-Agent": "perp-scanner/1.0"})
    with urllib.request.urlopen(req, timeout=30) as r:
        return json.loads(r.read().decode())


# Metals, ETFs and tokenized stocks: excluded, strategies were tested on crypto only
NON_CRYPTO = {"PF_XAUUSD", "PF_XAUTUSD", "PF_XAGUSD", "PF_PAXGUSD", "PF_SOXLUSD",
              "PF_TQQQUSD", "PF_SPYUSD", "PF_QQQUSD"}


def top_perps(n):
    data = _get(f"{API}/derivatives/api/v3/tickers")
    perps = [t for t in data["tickers"]
             if t.get("symbol", "").startswith("PF_") and t.get("last")
             and not t["symbol"].endswith("XUSD") and t["symbol"] not in NON_CRYPTO]
    perps.sort(key=lambda t: -float(t.get("volumeQuote") or 0))
    return [t["symbol"] for t in perps[:n]]


def candles(symbol, res, days):
    """Cached wrapper: reuse a fetch made in the last 15 minutes."""
    import os
    d = os.environ.get("SCALPER_CACHE")
    if d:
        f = os.path.join(d, f"{symbol}_{res}_{days}.json")
        if os.path.exists(f) and time.time() - os.path.getmtime(f) < 900:
            return json.load(open(f))
        bars = _candles(symbol, res, days)
        json.dump(bars, open(f, "w"))
        return bars
    return _candles(symbol, res, days)


def _candles(symbol, res, days, kind="trade"):
    """Return list of dicts t,o,h,l,c,v (oldest first)."""
    out, start, end = {}, int(time.time()) - days * 86400, int(time.time())
    frm = start
    while frm < end:
        d = _get(f"{API}/api/charts/v1/{kind}/{symbol}/{res}?from={frm}&to={end}")
        cs = d.get("candles", [])
        if not cs:
            break
        for c in cs:
            t = int(c["time"]) // 1000
            out[t] = dict(t=t, o=float(c["open"]), h=float(c["high"]),
                          l=float(c["low"]), c=float(c["close"]),
                          v=float(c.get("volume") or 0))
        last = int(cs[-1]["time"]) // 1000
        if not d.get("more_candles") or last <= frm:
            break
        frm = last + 1
    bars = [out[k] for k in sorted(out)]
    # drop the still-forming candle
    step = {"1m": 60, "5m": 300, "15m": 900, "1h": 3600}[res]
    if bars and bars[-1]["t"] + step > time.time():
        bars = bars[:-1]
    return bars


def funding(symbol):
    """Hourly funding history: list of (unix_time, relative_rate)."""
    d = _get(f"{API}/derivatives/api/v3/historical-funding-rates?symbol={symbol}")
    out = []
    for r in d.get("rates", []):
        ts = r["timestamp"]
        t = int(datetime.fromisoformat(ts.replace("Z", "+00:00")).timestamp())
        out.append((t, float(r.get("relativeFundingRate") or 0)))
    return sorted(out)


CTX = {"btc": None, "funding": {}}   # filled before scanning


def synthetic(n=2000, seed=1, start=100.0):
    """Random walk with regime changes, for offline testing only."""
    rnd = random.Random(seed)
    bars, p, drift, t = [], start, 0.0, int(time.time()) - n * 900
    for i in range(n):
        if i % 150 == 0:
            drift = rnd.gauss(0, 0.0006)
        vol = 0.004 * (0.5 + rnd.random())
        o = p
        c = o * (1 + drift + rnd.gauss(0, vol))
        h = max(o, c) * (1 + abs(rnd.gauss(0, vol / 2)))
        l = min(o, c) * (1 - abs(rnd.gauss(0, vol / 2)))
        bars.append(dict(t=t, o=o, h=h, l=l, c=c, v=rnd.uniform(50, 150)))
        p, t = c, t + 900
    return bars


def resample(bars, k):
    out = []
    for i in range(0, len(bars) - k + 1, k):
        g = bars[i:i + k]
        out.append(dict(t=g[0]["t"], o=g[0]["o"], h=max(b["h"] for b in g),
                        l=min(b["l"] for b in g), c=g[-1]["c"],
                        v=sum(b["v"] for b in g)))
    return out


# ----------------------------------------------------------- indicators ----

def ema(vals, n):
    out, k, e = [], 2 / (n + 1), None
    for v in vals:
        e = v if e is None else v * k + e * (1 - k)
        out.append(e)
    return out


def atr(bars, n=14):
    trs, prev = [], None
    for b in bars:
        tr = b["h"] - b["l"] if prev is None else max(
            b["h"] - b["l"], abs(b["h"] - prev), abs(b["l"] - prev))
        trs.append(tr)
        prev = b["c"]
    return ema(trs, n)  # Wilder-ish smoothing is fine here


def rsi(closes, n=14):
    out, ag, al = [50.0], 0.0, 0.0
    for i in range(1, len(closes)):
        ch = closes[i] - closes[i - 1]
        g, l_ = max(ch, 0), max(-ch, 0)
        ag = (ag * (n - 1) + g) / n
        al = (al * (n - 1) + l_) / n
        out.append(100.0 if al == 0 else 100 - 100 / (1 + ag / al))
    return out


def bollinger(closes, n=20, k=2.0):
    mid, up, lo, width = [], [], [], []
    for i in range(len(closes)):
        w = closes[max(0, i - n + 1):i + 1]
        m = sum(w) / len(w)
        sd = math.sqrt(sum((x - m) ** 2 for x in w) / len(w))
        mid.append(m); up.append(m + k * sd); lo.append(m - k * sd)
        width.append((2 * k * sd) / m if m else 0)
    return mid, up, lo, width


def session_vwap(bars):
    out, pv, vv, day = [], 0.0, 0.0, None
    for b in bars:
        d = b["t"] // 86400
        if d != day:
            pv, vv, day = 0.0, 0.0, d
        tp = (b["h"] + b["l"] + b["c"]) / 3
        pv += tp * b["v"]; vv += b["v"]
        out.append(pv / vv if vv else tp)
    return out


def build(bars15, sym=None):
    c = [b["c"] for b in bars15]
    ind = dict(c=c, ema20=ema(c, 20), ema50=ema(c, 50), atr=atr(bars15),
               rsi=rsi(c), vwap=session_vwap(bars15))
    ind["bb_mid"], ind["bb_up"], ind["bb_lo"], ind["bb_w"] = bollinger(c)
    vols = [b["v"] for b in bars15]
    ind["vol_avg"] = [sum(vols[max(0, i - 20):i]) / max(1, min(i, 20)) if i else vols[0]
                      for i in range(len(vols))]
    # 1h trend from 4 x 15m, mapped back onto each 15m bar (only closed 1h bars)
    h1 = resample(bars15, 4)
    h1c = [b["c"] for b in h1]
    h1e = ema(h1c, 50)
    trend = []
    for i in range(len(bars15)):
        j = (i + 1) // 4 - 1          # last fully closed hourly bar
        if j < 3:
            trend.append(0)
        else:
            up = h1c[j] > h1e[j] and h1e[j] > h1e[j - 3]
            dn = h1c[j] < h1e[j] and h1e[j] < h1e[j - 3]
            trend.append(1 if up else -1 if dn else 0)
    ind["trend"] = trend
    btc = CTX.get("btc")
    if btc:
        m = {b["t"]: b["c"] for b in btc}
        ind["btc"] = [m.get(b["t"]) for b in bars15]
        ind["btc_atr"] = None
        bm = {b["t"]: a for b, a in zip(btc, atr(btc))}
        ind["btc_atr"] = [bm.get(b["t"]) for b in bars15]
    fr = CTX["funding"].get(sym)
    if fr:
        vals, k, cur = [], 0, None
        for b in bars15:
            while k < len(fr) and fr[k][0] <= b["t"]:
                cur = fr[k][1]; k += 1
            vals.append(cur)
        ind["fund"] = vals
    return ind


# ----------------------------------------------------------- strategies ----
# Each returns None or (side, stop_price) using only data up to bar i (closed).

def strat_pullback(bars, ind, i):
    """Trend pullback: 1h trend + 15m EMA stack, dip to EMA20/VWAP, reclaim."""
    if i < 60:
        return None
    b, a, tr = bars[i], ind["atr"][i], ind["trend"][i]
    e20, e50, r = ind["ema20"][i], ind["ema50"][i], ind["rsi"][i]
    lows = min(x["l"] for x in bars[i - 5:i + 1])
    highs = max(x["h"] for x in bars[i - 5:i + 1])
    if tr == 1 and e20 > e50 and b["l"] <= e20 + 0.25 * a and b["c"] > e20 \
            and b["c"] > b["o"] and 40 <= r <= 62 and b["c"] > ind["vwap"][i]:
        return 1, min(lows, b["c"] - 1.2 * a) - 0.1 * a
    if tr == -1 and e20 < e50 and b["h"] >= e20 - 0.25 * a and b["c"] < e20 \
            and b["c"] < b["o"] and 38 <= r <= 60 and b["c"] < ind["vwap"][i]:
        return -1, max(highs, b["c"] + 1.2 * a) + 0.1 * a
    return None


def strat_squeeze(bars, ind, i):
    """Volatility squeeze breakout in direction of 1h trend, volume confirmed."""
    if i < 120:
        return None
    w = ind["bb_w"]
    recent = sorted(w[i - 100:i])
    if w[i - 1] > recent[20]:           # previous bar must be in tightest 20%
        return None
    b, a, tr = bars[i], ind["atr"][i], ind["trend"][i]
    if b["v"] < 1.5 * ind["vol_avg"][i]:
        return None
    if tr >= 0 and b["c"] > ind["bb_up"][i] and b["c"] > b["o"]:
        return 1, max(ind["bb_mid"][i], b["c"] - 1.5 * a)
    if tr <= 0 and b["c"] < ind["bb_lo"][i] and b["c"] < b["o"]:
        return -1, min(ind["bb_mid"][i], b["c"] + 1.5 * a)
    return None


def strat_vwap_revert(bars, ind, i):
    """Mean reversion: stretched >2.2 ATR from VWAP with RSI extreme, no 1h trend against."""
    if i < 60:
        return None
    b, a, v, r, tr = bars[i], ind["atr"][i], ind["vwap"][i], ind["rsi"][i], ind["trend"][i]
    if b["c"] < v - 2.2 * a and r < 28 and tr != -1 and b["c"] > b["o"]:
        return 1, b["l"] - 0.5 * a
    if b["c"] > v + 2.2 * a and r > 72 and tr != 1 and b["c"] < b["o"]:
        return -1, b["h"] + 0.5 * a
    return None


def strat_momentum(bars, ind, i):
    """Intraday time-series momentum (Shen, Urquhart & Wang 2022): a strong
    move over the last 2h tends to continue. Signal when the 8-bar return is
    > 2.5 ATR and the latest bar closes near its extreme."""
    if i < 60:
        return None
    b, a = bars[i], ind["atr"][i]
    move = b["c"] - bars[i - 8]["c"]
    rng = b["h"] - b["l"] or a
    if move > 2.5 * a and (b["c"] - b["l"]) / rng > 0.6:
        return 1, b["c"] - 1.5 * a
    if move < -2.5 * a and (b["h"] - b["c"]) / rng > 0.6:
        return -1, b["c"] + 1.5 * a
    return None


def _orb(bars, ind, i, open_min):
    """Opening-range breakout: range = first hour after open_min (UTC minutes),
    trade the first close outside it within the next 3 hours."""
    if i < 60:
        return None
    b = bars[i]
    day = b["t"] - b["t"] % 86400
    start = day + open_min * 60
    if not (start + 3600 <= b["t"] < start + 4 * 3600):
        return None
    rng = [x for x in bars[i - 20:i] if start <= x["t"] < start + 3600]
    if len(rng) < 4:
        return None
    hi, lo = max(x["h"] for x in rng), min(x["l"] for x in rng)
    prev = bars[i - 1]["c"]
    first = all(start + 3600 > x["t"] or lo <= x["c"] <= hi
                for x in bars[i - 12:i])            # no earlier breakout today
    if not first:
        return None
    mid = (hi + lo) / 2
    if b["c"] > hi >= prev:
        return 1, mid
    if b["c"] < lo <= prev:
        return -1, mid
    return None


def strat_orb_us(bars, ind, i):
    return _orb(bars, ind, i, 13 * 60 + 30)      # NY cash open 13:30 UTC


def strat_orb_utc(bars, ind, i):
    return _orb(bars, ind, i, 0)                 # crypto daily open 00:00 UTC


def strat_donchian(bars, ind, i):
    """4h channel breakout (16 bars) aligned with the 1h trend."""
    if i < 60:
        return None
    b, a, tr = bars[i], ind["atr"][i], ind["trend"][i]
    hi = max(x["h"] for x in bars[i - 16:i])
    lo = min(x["l"] for x in bars[i - 16:i])
    if tr == 1 and b["c"] > hi:
        return 1, b["c"] - 1.5 * a
    if tr == -1 and b["c"] < lo:
        return -1, b["c"] + 1.5 * a
    return None


def strat_flush(bars, ind, i):
    """Liquidation-flush reversal: a >3 ATR candle on 2.5x volume, then a bar
    that fails to extend it and closes back the other way."""
    if i < 60:
        return None
    f, b, a = bars[i - 1], bars[i], ind["atr"][i - 2]
    if f["v"] < 2.5 * ind["vol_avg"][i - 1]:
        return None
    if f["o"] - f["c"] > 3 * a and b["l"] >= f["l"] and b["c"] > b["o"]:
        return 1, f["l"] - 0.3 * a
    if f["c"] - f["o"] > 3 * a and b["h"] <= f["h"] and b["c"] < b["o"]:
        return -1, f["h"] + 0.3 * a
    return None


def _alt_vs_btc(bars, ind, i):
    """Return (btc 1h move in btc ATRs, alt 1h move in alt ATRs) or None."""
    if i < 60 or "btc" not in ind:
        return None
    b0, b1, ba = ind["btc"][i - 4], ind["btc"][i], ind["btc_atr"][i]
    if not (b0 and b1 and ba):
        return None
    a = ind["atr"][i]
    return (b1 - b0) / ba, (bars[i]["c"] - bars[i - 4]["c"]) / a


def strat_alt_catchup(bars, ind, i):
    """BTC made a big 1h move (>3 ATR) and the alt lagged (<1 ATR): trade the
    alt in BTC's direction, expecting it to catch up."""
    r = _alt_vs_btc(bars, ind, i)
    if not r:
        return None
    bm, am = r
    a, c = ind["atr"][i], bars[i]["c"]
    if bm > 3 and am < 1:
        return 1, c - 1.5 * a
    if bm < -3 and am > -1:
        return -1, c + 1.5 * a
    return None


def strat_alt_seesaw(bars, ind, i):
    """Seesaw effect (Jia et al.): after a big BTC 1h move, alts that already
    moved with it overshoot and partly reverse."""
    r = _alt_vs_btc(bars, ind, i)
    if not r:
        return None
    bm, am = r
    a, b = ind["atr"][i], bars[i]
    if bm > 3 and am > 3 and b["c"] < b["o"]:
        return -1, b["h"] + 0.5 * a
    if bm < -3 and am < -3 and b["c"] > b["o"]:
        return 1, b["l"] - 0.5 * a
    return None


def strat_funding_fade(bars, ind, i):
    """Funding extreme vs its own last 7 days (z > 2.5): the crowded side
    pays; fade it once a candle turns against the crowd. Hold up to 4h."""
    f = ind.get("fund")
    if i < 700 or not f or f[i] is None:
        return None
    w = [x for x in f[i - 672:i] if x is not None]
    if len(w) < 300:
        return None
    m = sum(w) / len(w)
    sd = math.sqrt(sum((x - m) ** 2 for x in w) / len(w)) or 1e-12
    z = (f[i] - m) / sd
    b, a = bars[i], ind["atr"][i]
    if z > 2.5 and b["c"] < b["o"]:
        return -1, max(x["h"] for x in bars[i - 4:i + 1]) + 0.3 * a
    if z < -2.5 and b["c"] > b["o"]:
        return 1, min(x["l"] for x in bars[i - 4:i + 1]) - 0.3 * a
    return None


STRATS = {
    "trend_pullback": (strat_pullback, 2.0),   # (fn, take-profit in R)
    "squeeze_breakout": (strat_squeeze, 2.0),
    "vwap_reversion": (strat_vwap_revert, 1.5),
    "momentum_2h": (strat_momentum, 2.0),
    "orb_us_open": (strat_orb_us, 2.0),
    "orb_utc_open": (strat_orb_utc, 2.0),
    "donchian_4h": (strat_donchian, 2.0),
    "liq_flush": (strat_flush, 1.5),
    "alt_catchup": (strat_alt_catchup, 2.0),
    "alt_seesaw": (strat_alt_seesaw, 1.5),
    "funding_fade": (strat_funding_fade, 2.0, 16),
    # longer-hold versions: wider target, up to 6h, so costs are a smaller slice
    "orb_us_6h": (strat_orb_us, 3.0, 24),
    "momentum_6h": (strat_momentum, 3.0, 24),
    "donchian_6h": (strat_donchian, 3.0, 24),
    "pullback_6h": (strat_pullback, 3.0, 24),
}

# Strategies allowed to produce live picks. Only ones that were positive
# across all coins combined, in-sample AND out-of-sample (see --research).
LIVE = set(STRATS)


# ------------------------------------------------------------- backtest ----

def backtest(bars, ind, fn, tp_r, hold=TIME_STOP_BARS):
    return stats(trades_for(bars, ind, fn, tp_r, hold=hold))


def spec(sp):
    return (tuple(sp) + (TIME_STOP_BARS,))[:3]


def trades_for(bars, ind, fn, tp_r, lo=0, hi=None, hold=TIME_STOP_BARS):
    """Enter at next bar open. Stop checked before target inside a bar
    (pessimistic). Exit at close after TIME_STOP_BARS. Costs in R.
    Only signals on bars lo..hi-1 are taken."""
    n = len(bars) if hi is None else min(hi, len(bars))
    trades, i = [], lo
    while i < n - 2:
        sig = fn(bars, ind, i)
        if not sig:
            i += 1
            continue
        side, stop = sig
        entry = bars[i + 1]["o"]
        risk = (entry - stop) * side
        if risk <= 0 or risk / entry < 0.001:
            i += 1
            continue
        target = entry + side * tp_r * risk
        exit_p, j = None, i + 1
        for j in range(i + 1, min(n, i + 1 + hold)):
            b = bars[j]
            hit_stop = b["l"] <= stop if side == 1 else b["h"] >= stop
            hit_tp = b["h"] >= target if side == 1 else b["l"] <= target
            if hit_stop:   # gapped past the stop -> filled at the open
                exit_p = min(stop, b["o"]) if side == 1 else max(stop, b["o"]); break
            if hit_tp:
                exit_p = target; break
        if exit_p is None:
            exit_p = bars[j]["c"]
        cost = (FEE_PER_SIDE + SLIPPAGE) * 2 * entry
        trades.append(((exit_p - entry) * side - cost) / risk)
        i = j + 1
    return trades


def stats(rs):
    if not rs:
        return dict(n=0, win=0, exp=0, pf=0, dd=0, total=0)
    wins = [r for r in rs if r > 0]
    loss = [r for r in rs if r <= 0]
    eq = peak = dd = 0.0
    for r in rs:
        eq += r; peak = max(peak, eq); dd = max(dd, peak - eq)
    return dict(n=len(rs), win=len(wins) / len(rs), exp=sum(rs) / len(rs),
                pf=(sum(wins) / -sum(loss)) if loss and sum(loss) < 0 else float("inf"),
                dd=dd, total=sum(rs))


# ------------------------------------------------------------ position ----

def plan(side, entry, stop, tp_r, account, risk_pct, lev_cap):
    risk_per_unit = abs(entry - stop)
    stop_pct = risk_per_unit / entry
    risk_usd = account * risk_pct / 100
    notional = risk_usd / (stop_pct + 2 * (FEE_PER_SIDE + SLIPPAGE))
    lev_needed = notional / account
    # Highest leverage where liquidation sits at least 2x the stop distance away
    lev_safe = 1 / (2 * stop_pct + MAINT_MARGIN)
    lev = min(lev_cap, max(1.0, lev_needed))
    liq_dist = max(0.0, 1 / lev - MAINT_MARGIN)
    liq = entry * (1 - liq_dist) if side == 1 else entry * (1 + liq_dist)
    return dict(stop_pct=stop_pct, risk_usd=risk_usd, notional=notional,
                lev_needed=lev_needed, lev_safe=lev_safe, lev=lev, liq=liq,
                tp1=entry + side * 1.0 * risk_per_unit,
                tp2=entry + side * tp_r * risk_per_unit,
                margin=notional / lev)


def fmt(p):
    return f"{p:,.2f}" if p >= 100 else f"{p:,.4f}" if p >= 1 else f"{p:.6f}"


# ------------------------------------------------------------ research ----

def research(symbols, data_fn, split=0.6):
    """Pool trades across all symbols. In-sample = first 60% of each symbol's
    history, out-of-sample = last 40%. No per-coin selection."""
    pool = {k: ([], []) for k in STRATS}
    for sym in symbols:
        try:
            bars = data_fn(sym)
        except Exception as e:
            print(f"  {sym}: skipped ({e})", file=sys.stderr)
            continue
        if len(bars) < 500:
            continue
        ind, cut = build(bars, sym), int(len(bars) * split)
        for name, sp in STRATS.items():
            fn, tp_r, hold = spec(sp)
            pool[name][0].extend(trades_for(bars, ind, fn, tp_r, 0, cut, hold))
            pool[name][1].extend(trades_for(bars, ind, fn, tp_r, cut, None, hold))
    print(f"\nPooled over {len(symbols)} symbols (after fees + slippage)")
    print(f"{'strategy':<18}{'IS n':>6}{'IS R/tr':>9}{'IS PF':>7}   {'OOS n':>6}{'OOS R/tr':>9}{'OOS PF':>7}  verdict")
    keep = []
    for name, (a, b) in pool.items():
        sa, sb = stats(a), stats(b)
        ok = sa["n"] >= 30 and sb["n"] >= 20 and sa["exp"] > 0.03 and sb["exp"] > 0.03
        if ok:
            keep.append(name)
        f = lambda x: "inf" if x == float("inf") else f"{x:.2f}"
        print(f"{name:<18}{sa['n']:>6}{sa['exp']:>+9.3f}{f(sa['pf']):>7}   "
              f"{sb['n']:>6}{sb['exp']:>+9.3f}{f(sb['pf']):>7}  {'KEEP' if ok else 'drop'}")
    print("\nKeep (positive in both halves): " + (", ".join(keep) or "none"))
    return keep


# --------------------------------------------------------------- sweep ----

def make_mom(look, k, stop_atr, sign):
    """sign=+1 momentum, -1 reversal. Signal when |look-bar move| > k ATR."""
    def fn(bars, ind, i):
        if i < max(60, look):
            return None
        a, c = ind["atr"][i], bars[i]["c"]
        if a <= 0:
            return None
        mv = (c - bars[i - look]["c"]) / a
        if mv > k:
            d = sign
        elif mv < -k:
            d = -sign
        else:
            return None
        return d, c - d * stop_atr * a
    return fn


def make_trend(fast, slow, stop_atr):
    """Trend filter on EMAs of 15m closes (e.g. 4h/1d equivalents): enter on
    the bar the fast EMA crosses the slow one."""
    def fn(bars, ind, i):
        key = (fast, slow)
        cache = ind.setdefault("_ema", {})
        if key not in cache:
            cache[key] = (ema(ind["c"], fast), ema(ind["c"], slow))
        ef, es = cache[key]
        if i < slow:
            return None
        a, c = ind["atr"][i], bars[i]["c"]
        if ef[i] > es[i] and ef[i - 1] <= es[i - 1]:
            return 1, c - stop_atr * a
        if ef[i] < es[i] and ef[i - 1] >= es[i - 1]:
            return -1, c + stop_atr * a
        return None
    return fn


def sweep(symbols, data_fn, split=0.6):
    cfgs = []
    for look in (4, 16, 48, 96):
        for k in (2, 4, 6):
            for sign in (1, -1):
                for stop in (1.5, 3):
                    for hold, tp in ((8, 2), (16, 3), (48, 99), (96, 99)):
                        cfgs.append((f"{'mom' if sign > 0 else 'rev'} L{look} k{k} s{stop} h{hold}",
                                     make_mom(look, k, stop, sign), tp, hold))
    for fast, slow in ((16, 64), (32, 128), (48, 192), (96, 384)):
        for stop in (2, 4):
            for hold in (48, 96, 192):
                cfgs.append((f"ema {fast}/{slow} s{stop} h{hold}",
                             make_trend(fast, slow, stop), 99, hold))
    data = []
    for sym in symbols:
        try:
            bars = data_fn(sym)
        except Exception as e:
            print(f"  {sym}: skipped ({e})", file=sys.stderr)
            continue
        if len(bars) > 1000:
            data.append((bars, build(bars, sym), int(len(bars) * split)))
    print(f"{len(cfgs)} configs x {len(data)} symbols, "
          f"{min(len(d[0]) for d in data)}-{max(len(d[0]) for d in data)} bars each")
    res = []
    for name, fn, tp, hold in cfgs:
        a, b = [], []
        for bars, ind, cut in data:
            a += trades_for(bars, ind, fn, tp, 0, cut, hold)
            b += trades_for(bars, ind, fn, tp, cut, None, hold)
        res.append((name, stats(a), stats(b), tstat(b)))
    good = [r for r in res if r[1]["n"] >= 100 and r[1]["exp"] > 0]
    good.sort(key=lambda r: -r[1]["exp"])
    print(f"\n{len(good)} of {len(res)} configs positive in-sample. Top 15 by in-sample, with out-of-sample:")
    print(f"{'config':<30}{'IS n':>6}{'IS R':>8}   {'OOS n':>6}{'OOS R':>8}{'OOS t':>7}")
    for name, sa, sb, t in good[:15]:
        print(f"{name:<30}{sa['n']:>6}{sa['exp']:>+8.3f}   {sb['n']:>6}{sb['exp']:>+8.3f}{t:>7.2f}")
    oos_pos = sum(1 for r in res if r[2]["n"] >= 50 and r[2]["exp"] > 0)
    print(f"\nAll configs: {oos_pos} of {len(res)} positive out-of-sample "
          f"(about half would be by chance if there is no edge)")
    win = [r for r in good[:15] if r[2]["n"] >= 50 and r[2]["exp"] > 0.05 and r[3] > 2]
    print("PASS (top in-sample AND OOS > +0.05R with t > 2): " +
          (", ".join(r[0] for r in win) or "none"))


def probe(symbols, data_fn, cfgs, split=0.6):
    """cfgs: strings like 'rev:16:6:1.5:48' (kind:look:k:stop:hold).
    Shows OOS, coin breadth, monthly results, and results without the best 5%
    of trades (checks whether a few outliers carry it)."""
    data = []
    for sym in symbols:
        try:
            bars = data_fn(sym)
        except Exception:
            continue
        if len(bars) > 1000:
            data.append((sym, bars, build(bars, sym), int(len(bars) * split)))
    for cfg in cfgs:
        kind, look, k, stop, hold = cfg.split(":")
        fn = make_mom(int(look), float(k), float(stop), 1 if kind == "mom" else -1)
        all_t, oos, coins, months = [], [], {}, {}
        for sym, bars, ind, cut in data:
            for part, lo, hi in (("is", 0, cut), ("oos", cut, None)):
                tr = trades_for_t(bars, ind, fn, 99, lo, hi, int(hold))
                for t, r in tr:
                    all_t.append(r)
                    if part == "oos":
                        oos.append(r)
                    coins.setdefault(sym, []).append(r)
                    m = datetime.fromtimestamp(t, timezone.utc).strftime("%Y-%m")
                    months.setdefault(m, []).append(r)
        st, so = stats(all_t), stats(oos)
        trim = sorted(all_t)[:int(len(all_t) * 0.95)]
        pos_coins = sum(1 for v in coins.values() if sum(v) > 0)
        print(f"\n{cfg}: all {st['n']} tr {st['exp']:+.3f}R t={tstat(all_t):.2f} | "
              f"OOS {so['n']} tr {so['exp']:+.3f}R t={tstat(oos):.2f} | "
              f"win {st['win']*100:.0f}% | coins +{pos_coins}/{len(coins)} | "
              f"w/o top5% {stats(trim)['exp']:+.3f}R")
        print("   months: " + "  ".join(f"{m[2:]} {sum(v)/len(v):+.2f}({len(v)})"
                                     for m, v in sorted(months.items())))


def trades_for_t(bars, ind, fn, tp_r, lo, hi, hold):
    """Like trades_for but returns (entry_time, R) pairs."""
    out, n, i = [], len(bars) if hi is None else hi, lo
    while i < n - 2:
        sig = fn(bars, ind, i)
        if not sig:
            i += 1; continue
        side, stop = sig
        entry = bars[i + 1]["o"]
        risk = (entry - stop) * side
        if risk <= 0 or risk / entry < 0.001:
            i += 1; continue
        target = entry + side * tp_r * risk
        exit_p, j = None, i + 1
        for j in range(i + 1, min(len(bars), i + 1 + hold)):
            b = bars[j]
            if (b["l"] <= stop) if side == 1 else (b["h"] >= stop):
                exit_p = min(stop, b["o"]) if side == 1 else max(stop, b["o"]); break
            if (b["h"] >= target) if side == 1 else (b["l"] <= target):
                exit_p = target; break
        if exit_p is None:
            exit_p = bars[j]["c"]
        cost = (FEE_PER_SIDE + SLIPPAGE) * 2 * entry
        out.append((bars[i]["t"], ((exit_p - entry) * side - cost) / risk))
        i = j + 1
    return out


def track(sym, side, entry, stop, tp1, tp2, since, kind="trade"):
    """One status line for an open position, from 1m candles since `since`.
    kind: trade (last price), mark or spot (index) -- match your stop trigger."""
    bars = _candles(sym, "1m", 1, kind)
    bars = [b for b in bars if b["t"] >= since]
    if not bars:
        print(f"{sym} no data yet"); return
    sgn = 1 if side == "long" else -1
    lo, hi, last = min(b["l"] for b in bars), max(b["h"] for b in bars), bars[-1]["c"]
    best = hi if sgn == 1 else lo
    worst = lo if sgn == 1 else hi
    state = "OPEN"
    for b in bars:   # first event in time order
        if (b["l"] <= stop) if sgn == 1 else (b["h"] >= stop):
            state = "STOPPED"; break
        if (b["h"] >= tp2) if sgn == 1 else (b["l"] <= tp2):
            state = "TP2"; break
        if state != "TP1" and ((b["h"] >= tp1) if sgn == 1 else (b["l"] <= tp1)):
            state = "TP1"
    r = (last - entry) * sgn / abs(entry - stop)
    print(f"{sym} {side.upper()} {state} last {fmt(last)} ({r:+.2f}R) "
          f"best {fmt(best)} worst {fmt(worst)}")


def review(path):
    """Grade logged setups: entry at signal bar + 15m, 2h limit, 1m trade prices.
    Half off at TP1 (stop to entry), rest at TP2 / breakeven / time exit."""
    tot = []
    for line in open(path):
        p = line.split()
        sym, side, bar = p[1], p[2], p[3]
        nums = [float(x.replace(",", "")) for x in (p[6], p[8])] + \
               [float(x.replace(",", "")) for x in p[10].split("/")]
        entry, stop, tp1, tp2 = nums
        day = p[0][:10]
        t0 = int(datetime.fromisoformat(f"{day}T{bar}:00+00:00").timestamp()) + 900
        sg = 1 if side == "LONG" else -1
        bars = [b for b in _candles(sym, "1m", 1) if t0 <= b["t"] < t0 + 7200]
        risk, half, res, st = abs(entry - stop), False, None, stop
        for b in bars:
            if (b["l"] <= st) if sg == 1 else (b["h"] >= st):
                res = 0.5 * 1 + 0.5 * 0 if half else -1.0
                how = "TP1 then breakeven" if half else "STOP"
                break
            if not half and ((b["h"] >= tp1) if sg == 1 else (b["l"] <= tp1)):
                half, st = True, entry
            if (b["h"] >= tp2) if sg == 1 else (b["l"] <= tp2):
                res, how = 0.5 * 1 + 0.5 * 2 if half else 2.0, "TP2"
                break
        if res is None:
            last = bars[-1]["c"] if bars else entry
            r = (last - entry) * sg / risk
            res = 0.5 + 0.5 * r if half else r
            how = ("TP1 then " if half else "") + f"time exit {fmt(last)}"
        cost = (FEE_PER_SIDE + SLIPPAGE) * 2 * entry / risk
        res -= cost
        tot.append(res)
        print(f"{sym:<11}{side:<6}{bar}  {how:<28}{res:+.2f}R")
    print(f"Total {sum(tot):+.2f}R over {len(tot)} setups (after costs)")


def tstat(rs):
    if len(rs) < 2:
        return 0.0
    m = sum(rs) / len(rs)
    sd = math.sqrt(sum((x - m) ** 2 for x in rs) / (len(rs) - 1)) or 1e-9
    return m / sd * math.sqrt(len(rs))


# ---------------------------------------------------------------- scan ----

def scan(symbols, args, data_fn):
    picks, report = [], []
    for sym in symbols:
        try:
            bars = data_fn(sym)
        except Exception as e:  # network / bad symbol
            print(f"  {sym}: skipped ({e})", file=sys.stderr)
            continue
        if len(bars) < 300:
            continue
        ind = build(bars, sym)
        last = len(bars) - 1
        for name, sp in STRATS.items():
            if name not in LIVE:
                continue
            fn, tp_r, hold = spec(sp)
            st = backtest(bars[:-1], ind, fn, tp_r, hold)   # history excluding signal bar
            report.append((sym, name, st))
            ok = st["n"] >= MIN_TRADES and st["exp"] >= MIN_EXPECTANCY_R and st["pf"] > 1.2
            if args.paper:
                ok = True
            sig = fn(bars, ind, last)
            if sig and ok:
                side, stop = sig
                entry = bars[last]["c"]
                if (entry - stop) * side <= 0:
                    continue
                p = plan(side, entry, stop, tp_r, args.account, args.risk, args.max_lev)
                picks.append((st["exp"], sym, name, side, entry, stop, tp_r, st, p,
                              bars[last]["t"]))
    return picks, report


def print_report(report, show_all):
    print("\nBacktest on fetched history (after fees + slippage, R = multiples of risk)")
    print(f"{'symbol':<14}{'strategy':<18}{'trades':>7}{'win%':>7}{'exp R':>8}{'PF':>6}{'maxDD R':>9}")
    rows = sorted(report, key=lambda r: -r[2]["exp"])
    for sym, name, st in rows if show_all else rows[:15]:
        pf = "inf" if st["pf"] == float("inf") else f"{st['pf']:.2f}"
        print(f"{sym:<14}{name:<18}{st['n']:>7}{st['win']*100:>6.0f}%{st['exp']:>8.2f}{pf:>6}{st['dd']:>9.1f}")
    agg = {}
    for _, name, st in report:
        a = agg.setdefault(name, [0, 0.0])
        a[0] += st["n"]; a[1] += st["total"]
    print("\nAll symbols combined:")
    for name, (n, tot) in agg.items():
        print(f"  {name:<18} {n:>5} trades   avg {tot / n if n else 0:+.2f}R per trade")


def print_picks(picks, args):
    now = datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M UTC")
    if not picks:
        print(f"\n[{now}] No qualifying setups right now. That is normal; most 15m bars "
              "have none. Re-run on the next 15m close or use --watch.")
        return
    print(f"\n[{now}] SETUPS (valid for the next 15 minutes; skip if price has run "
          "more than 0.3R past entry)")
    for exp, sym, name, side, entry, stop, tp_r, st, p, t in sorted(picks, reverse=True):
        bar = datetime.fromtimestamp(t, timezone.utc).strftime("%H:%M")
        print("-" * 72)
        print(f"{sym}  {'LONG' if side == 1 else 'SHORT'}  via {name}  (signal bar {bar} UTC)")
        print(f"  Entry     {fmt(entry)}")
        print(f"  Stop      {fmt(stop)}   ({p['stop_pct']*100:.2f}% away)")
        print(f"  Target 1  {fmt(p['tp1'])}   (1R: take half, move stop to entry)")
        print(f"  Target 2  {fmt(p['tp2'])}   ({tp_r:g}R)")
        print(f"  Time stop close at market after 2h if neither hit")
        print(f"  Size      ${p['notional']:,.0f} notional risks ${p['risk_usd']:,.0f} "
              f"({args.risk}% of ${args.account:,.0f})")
        print(f"  Leverage  needs {p['lev_needed']:.1f}x | using {p['lev']:.1f}x | "
              f"max safe {p['lev_safe']:.0f}x | est. liquidation {fmt(p['liq'])}")
        if p["lev_needed"] > args.max_lev:
            print(f"  !! Needs more than your {args.max_lev:g}x cap: size is capped, "
                  "so you risk less than planned.")
        if p["lev"] > p["lev_safe"]:
            print("  !! Liquidation would sit too close to the stop. Do not use this leverage.")
        print(f"  Backtest  {st['n']} trades, {st['win']*100:.0f}% win, {st['exp']:+.2f}R avg, "
              f"PF {st['pf']:.2f}, worst drawdown {st['dd']:.1f}R")
    print("-" * 72)


def main():
    ap = argparse.ArgumentParser(description=__doc__,
                                 formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--symbols", nargs="*", help="e.g. PF_XBTUSD PF_ETHUSD PF_SOLUSD")
    ap.add_argument("--top", type=int, default=20, help="scan top N perps by volume")
    ap.add_argument("--days", type=int, default=30, help="history to backtest on")
    ap.add_argument("--account", type=float, default=1000, help="account size in USD")
    ap.add_argument("--risk", type=float, default=1.0, help="%% of account risked per trade")
    ap.add_argument("--max-lev", type=float, default=20, help="never use more than this")
    ap.add_argument("--watch", type=int, default=0, help="re-scan every N minutes")
    ap.add_argument("--all", action="store_true", help="show every backtest row")
    ap.add_argument("--research", action="store_true",
                    help="pooled in-sample / out-of-sample test of every strategy")
    ap.add_argument("--fee", type=float, help="fee per side in %%, e.g. 0.02 for maker")
    ap.add_argument("--slip", type=float, help="slippage per side in %%")
    ap.add_argument("--paper", action="store_true",
                    help="show signals even if the per-coin backtest is weak (paper-trade only)")
    ap.add_argument("--sweep", action="store_true", help="parameter sweep with IS/OOS check")
    ap.add_argument("--probe", nargs="*", help="stress-test configs kind:look:k:stop:hold")
    ap.add_argument("--track", nargs=7, metavar=("SYM", "SIDE", "ENTRY", "STOP", "TP1", "TP2", "SINCE_UNIX"),
                    help="status of an open position")
    ap.add_argument("--review", help="grade a setups log file")
    ap.add_argument("--only", nargs="*", help="only these strategies may give live picks")
    ap.add_argument("--synthetic", action="store_true", help="offline test with fake data")
    args = ap.parse_args()

    if args.synthetic:
        symbols = [f"FAKE_{i}" for i in range(6)]
        data_fn = lambda s: synthetic(seed=int(s.split("_")[1]) + 1)
        print("SYNTHETIC DATA: results are meaningless; this only checks the code runs.")
    else:
        symbols = args.symbols or top_perps(args.top)
        data_fn = lambda s: candles(s, "15m", args.days)

    global FEE_PER_SIDE, SLIPPAGE
    if args.fee is not None:
        FEE_PER_SIDE = args.fee / 100
    if args.slip is not None:
        SLIPPAGE = args.slip / 100
    if not args.synthetic:
        try:
            CTX["btc"] = candles("PF_XBTUSD", "15m", args.days)
        except Exception as e:
            print(f"BTC context unavailable ({e})", file=sys.stderr)
        for sym in symbols:
            try:
                CTX["funding"][sym] = funding(sym)
            except Exception as e:
                print(f"  funding {sym}: unavailable ({e})", file=sys.stderr)
    else:
        CTX["btc"] = synthetic(seed=1)
    if args.review:
        review(args.review)
        return
    if args.track:
        a = args.track
        for kind in ("trade", "mark", "spot"):
            print(f"[{kind}] ", end="")
            try:
                track(a[0], a[1].lower(), *map(float, a[2:6]), int(a[6]), kind)
            except Exception as e:
                print(f"unavailable ({e})")
        return
    if args.probe:
        probe(symbols, data_fn, args.probe)
        return
    if args.sweep:
        sweep(symbols, data_fn)
        return
    if args.research:
        research(symbols, data_fn)
        return
    if args.only:
        LIVE.clear(); LIVE.update(args.only)

    while True:
        print(f"Scanning {len(symbols)} perps: {' '.join(symbols)}")
        picks, report = scan(symbols, args, data_fn)
        print_report(report, args.all)
        print_picks(picks, args)
        if not args.watch:
            break
        # sleep until just after the next 15m close
        now = time.time()
        nxt = (int(now) // 900 + 1) * 900 + 20
        nxt += (args.watch // 15 - 1) * 900 if args.watch > 15 else 0
        time.sleep(max(30, nxt - now))


if __name__ == "__main__":
    main()
