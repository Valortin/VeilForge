import type { BacktestResult, Composition, RebalanceInstruction } from "./types";

export type RiskBand = "low" | "medium" | "high" | "unknown";
export type SafeRiskSummary = {
  assetCountBand: "few" | "several" | "many";
  concentration: RiskBand;
  allocationDrift: RiskBand;
  volatility: RiskBand;
  rebalancing: "review-only";
};
export type PrivateInsight = { title: string; detail: string; severity: "info" | "warning" | "attention" };

/** Runs only in the browser. No portfolio components, amounts or asset names are sent to AI APIs. */
export function assessPortfolio(
  composition: Composition[],
  current: Record<string, number>,
  backtest: BacktestResult | null
): { summary: SafeRiskSummary; insights: PrivateInsight[] } {
  if (composition.length < 2) throw new Error("Build an index to generate portfolio insights.");
  if (composition.some(c => !Number.isFinite(c.weight) || c.weight < 0) || Math.abs(composition.reduce((a, c) => a + c.weight, 0) - 1) > 0.001)
    throw new Error("Portfolio allocations are invalid.");
  const largest = Math.max(...composition.map(c => c.weight));
  const concentration: RiskBand = largest >= 0.4 ? "high" : largest >= 0.25 ? "medium" : "low";
  const currentValues = composition.map(c => current[c.asset.id]);
  const hasCurrent = currentValues.every(v => Number.isFinite(v) && v >= 0) && Math.abs(currentValues.reduce((a, b) => a + b, 0) - 100) <= 0.1;
  const maxDrift = hasCurrent ? Math.max(...composition.map((c, i) => Math.abs(currentValues[i] - c.weight * 100))) : null;
  const allocationDrift: RiskBand = maxDrift === null ? "unknown" : maxDrift >= 5 ? "high" : maxDrift >= 2 ? "medium" : "low";
  const vol = backtest?.annualVolatility;
  const volatility: RiskBand = vol === undefined || !Number.isFinite(vol) ? "unknown" : vol >= 0.7 ? "high" : vol >= 0.35 ? "medium" : "low";
  const summary: SafeRiskSummary = {
    assetCountBand: composition.length <= 3 ? "few" : composition.length <= 7 ? "several" : "many",
    concentration, allocationDrift, volatility, rebalancing: "review-only"
  };
  const insights: PrivateInsight[] = [
    { title: "Allocation concentration", detail: `Largest target weight is ${(largest * 100).toFixed(1)}%. ${concentration === "high" ? "Consider a lower asset cap or broader diversification." : "Review whether the index matches your stated risk constraints."}`, severity: concentration === "high" ? "warning" : "info" },
    maxDrift === null ? { title: "Drift cannot be assessed", detail: "Enter current allocations in Rebalancing to compare them with targets.", severity: "info" } :
      { title: "Rebalancing review", detail: `Largest observed allocation deviation is ${maxDrift.toFixed(1)} percentage points. ${maxDrift >= 2 ? "Review the calculated adjustments before any action." : "No threshold-level drift was detected."}`, severity: maxDrift >= 2 ? "attention" : "info" },
    vol === undefined ? { title: "Historical risk not available", detail: "Import actual historical prices and run a backtest to estimate historical volatility. This will not predict future risk.", severity: "info" } :
      { title: "Historical variability", detail: `Historical annualized volatility was ${(vol * 100).toFixed(1)}% for the selected backtest window. This is a backward-looking estimate.`, severity: volatility === "high" ? "warning" : "info" }
  ];
  return { summary, insights };
}

export function asActionableInstructions(rows: RebalanceInstruction[]): RebalanceInstruction[] {
  return rows.filter(r => r.action !== "HOLD");
}

export function makeRebalanceCsv(rows: RebalanceInstruction[]): string {
  const quote = (value: string | number) => `"${String(value).replace(/"/g, '""')}"`;
  return ["symbol,action,target_percent,current_percent,drift_percent,estimated_usd_change", ...rows.map(r => [r.symbol, r.action, (r.target * 100).toFixed(4), (r.current * 100).toFixed(4), (r.drift * 100).toFixed(4), r.usdChange.toFixed(2)].map(quote).join(","))].join("\n");
}
