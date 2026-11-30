import type { Asset, BacktestResult, Candle, Composition, RebalanceInstruction, Weighting } from "./types";

const finite = (v: number) => Number.isFinite(v);

/** Deterministic index construction. Missing market caps never become fictitious figures. */
export function buildComposition(assets: Asset[], weighting: Weighting, maxWeight = 0.4): Composition[] {
  if (assets.length < 2) throw new Error("Select at least two assets to build an index.");
  if (new Set(assets.map(a => a.id)).size !== assets.length) throw new Error("Duplicate assets selected.");
  if (assets.some(a => !(a.price > 0) || !finite(a.price))) throw new Error("Each asset requires a valid positive price.");
  const n = assets.length;
  let weights: number[];
  if (weighting === "equal") {
    weights = assets.map(() => 1 / n);
  } else {
    const caps = assets.map(a => a.marketCap);
    if (caps.some(c => c === null || !finite(c) || c <= 0)) {
      throw new Error("Market-cap weighting requires a positive market cap for every selected asset.");
    }
    const values = caps as number[];
    const sum = values.reduce((a, b) => a + b, 0);
    if (weighting === "market-cap") {
      weights = values.map(v => v / sum);
    } else {
      if (!(maxWeight > 0 && maxWeight <= 1) || maxWeight * n < 1 - 1e-10) {
        throw new Error(`Maximum weight must be at least ${(100 / n).toFixed(1)}% for ${n} assets.`);
      }
      weights = Array(n).fill(0) as number[];
      const active = new Set(values.map((_, i) => i));
      let remaining = 1;
      while (active.size) {
        const remainingCap = [...active].reduce((s, i) => s + values[i], 0);
        const oversized = [...active].filter(i => remaining * values[i] / remainingCap > maxWeight + 1e-12);
        if (!oversized.length) {
          for (const i of active) weights[i] = remaining * values[i] / remainingCap;
          break;
        }
        for (const i of oversized) { weights[i] = maxWeight; remaining -= maxWeight; active.delete(i); }
        if (remaining < -1e-10) throw new Error("Index cap constraints are infeasible.");
      }
    }
  }
  return assets.map((asset, i) => ({ asset, weight: weights[i] }));
}

/** Backtests fixed asset selection with scheduled rebalancing and no lookahead in daily returns.
 * Constituents are selected as of today, so results are retrospective (survivorship bias possible).
 */
export function runBacktest(composition: Composition[], candles: Candle[], opts: { startingValue?: number; rebalanceDays?: number; feeBps?: number } = {}): BacktestResult {
  const startingValue = opts.startingValue ?? 10000;
  const rebalanceDays = opts.rebalanceDays ?? 30;
  const feeBps = opts.feeBps ?? 10;
  if (!finite(startingValue) || startingValue <= 0 || !Number.isInteger(rebalanceDays) || rebalanceDays < 1 || feeBps < 0 || feeBps > 1000) {
    throw new Error("Invalid backtest settings.");
  }
  if (composition.length < 2 || Math.abs(composition.reduce((s, r) => s + r.weight, 0) - 1) > 0.00001) throw new Error("Build a valid portfolio first.");
  const maps = composition.map(({ asset }) => {
    const m = new Map<string, number>();
    for (const c of candles) if (c.id === asset.id && c.close > 0 && finite(c.close) && /^\d{4}-\d{2}-\d{2}$/.test(c.date)) m.set(c.date, c.close);
    return m;
  });
  const dates = [...maps[0].keys()].filter(d => maps.every(m => m.has(d))).sort();
  if (dates.length < 7) throw new Error("At least seven overlapping daily prices are needed. Import more history or request live SoSoValue candles.");
  let units = composition.map((c, i) => startingValue * c.weight / (maps[i].get(dates[0]) as number));
  const points = [] as BacktestResult["points"];
  let high = startingValue;
  for (let t = 0; t < dates.length; t++) {
    const prices = maps.map(m => m.get(dates[t]) as number);
    let value = units.reduce((s, q, i) => s + q * prices[i], 0);
    if (t > 0 && t % rebalanceDays === 0) {
      const existing = units.map((q, i) => q * prices[i]);
      const turnover = existing.reduce((s, v, i) => s + Math.abs(v - value * composition[i].weight), 0) / (2 * value);
      value *= 1 - turnover * feeBps / 10000;
      units = composition.map((c, i) => value * c.weight / prices[i]);
    }
    high = Math.max(high, value);
    points.push({ date: dates[t], value, drawdown: value / high - 1 });
  }
  const daily = points.slice(1).map((p, i) => p.value / points[i].value - 1);
  const mean = daily.reduce((s, x) => s + x, 0) / daily.length;
  const variance = daily.length > 1 ? daily.reduce((s, x) => s + (x - mean) ** 2, 0) / (daily.length - 1) : 0;
  return {
    points, initialValue: startingValue, finalValue: points[points.length - 1].value,
    totalReturn: points[points.length - 1].value / startingValue - 1,
    annualVolatility: Math.sqrt(variance) * Math.sqrt(365),
    maxDrawdown: Math.min(...points.map(p => p.drawdown)), observationCount: points.length,
    from: dates[0], to: dates[dates.length - 1]
  };
}

export function rebalancePlan(composition: Composition[], currentPct: Record<string, number>, portfolioUSD: number, thresholdPct = 2): RebalanceInstruction[] {
  if (!(portfolioUSD > 0 && finite(portfolioUSD))) throw new Error("Enter a portfolio value greater than zero.");
  const total = composition.reduce((s, c) => s + (Number(currentPct[c.asset.id]) || 0), 0);
  if (Math.abs(total - 100) > 0.1) throw new Error(`Current allocations must total 100% (currently ${total.toFixed(1)}%).`);
  return composition.map(({ asset, weight }) => {
    const current = (Number(currentPct[asset.id]) || 0) / 100;
    const drift = weight - current;
    return { symbol: asset.symbol, target: weight, current, drift, usdChange: drift * portfolioUSD, action: Math.abs(drift * 100) < thresholdPct ? "HOLD" : drift > 0 ? "BUY" : "SELL" };
  });
}
