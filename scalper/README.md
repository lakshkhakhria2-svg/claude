# Perp scalper (1–2 hour trades)

Scans Kraken Futures perpetuals on 15-minute candles and backtests three
strategies on each coin's last 30 days. It prints entry, stop, targets, size and
leverage only when a strategy made money on that coin after fees.

## Run it

You need Python 3, and nothing to install.

```bash
python3 scalper.py --account 1000 --risk 1            # top 20 perps by volume
python3 scalper.py --symbols PF_XBTUSD PF_ETHUSD PF_SOLUSD
python3 scalper.py --watch 15                         # re-scan after every 15m close
python3 scalper.py --all                              # full backtest table
```

It uses Kraken's public price data only. It needs no API keys and never places orders.

## Strategies

| Name | Idea | Stop | Target |
|---|---|---|---|
| trend_pullback | 1h trend up/down, 15m EMA20 > EMA50 (or <), price dips to EMA20 and closes back above it on the VWAP side | below the 6-bar swing or 1.2 ATR | 1R then 2R |
| squeeze_breakout | Bollinger width in its tightest 20%, breakout close with 1.5× volume, not against the 1h trend | BB middle or 1.5 ATR | 1R then 2R |
| vwap_reversion | price stretched more than 2.2 ATR from VWAP, RSI below 28 or above 72, 1h trend not against | beyond the signal candle | 1R then 1.5R |

Every trade closes after 2 hours (8 bars) if neither the stop nor the target is hit.

A setup is printed only if that strategy, on that coin, made at least 15 trades
in the backtest, averaged at least +0.10R per trade and had a profit factor above 1.2. The backtest
counts 0.05% taker fees and 0.02% slippage on each side. If a candle touched both the stop and the target, it counts as a stop.

## Leverage

The scanner sizes from risk, not from leverage. You choose the risk, for example 1% of the account, and the
stop distance sets the position size. Leverage is just the margin needed to
hold that position.

* At **100x**, about a 0.5% move against you liquidates you (less after
  maintenance margin). On a 15m chart, BTC often moves that far in one candle and alts move more. A
  correct trade idea still gets liquidated by noise before it works.
* At **50x** the limit is about 1.5%, and at **20x** about 4.5%.
* The output prints **max safe leverage**: the highest leverage that keeps
  liquidation at least twice as far away as your stop. Never go above it.
* `--max-lev` caps leverage. The default is 20.

## Using it on another exchange

The signals are price levels, so they work on any venue that lists the same coin. Check
the price there first, because perps can differ by a few basis points between exchanges. Exchange
fees and liquidation rules also differ.

## Caveats

* A 30-day backtest is short, and the scanner chooses the best strategy for each coin from that history,
  which flatters the results. Paper-trade or use small size for a few weeks before trusting it.
* Trades are filled at the next candle's open, with no funding cost.
* This is a tool, not financial advice. Most leveraged retail traders lose money.
