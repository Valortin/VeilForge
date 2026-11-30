export type Theme = "AI & Compute" | "DeFi" | "Layer 1" | "Infrastructure" | "Custom";
export type Weighting = "equal" | "market-cap" | "capped";
export type DataSource = "none" | "sosovalue" | "csv" | "saved";
export type Asset = {
  id: string;
  symbol: string;
  name: string;
  price: number;
  marketCap: number | null;
  volume24h: number | null;
  change24h: number | null;
};
export type Candle = { id: string; date: string; close: number };
export type BenchmarkPoint = { date: string; close: number };
export type Composition = { asset: Asset; weight: number };
export type StoredIndex = {
  id: string;
  name: string;
  theme: Theme;
  weighting: Weighting;
  maxWeight: number;
  createdAt: string;
  source: DataSource;
  composition: Composition[];
};
export type BacktestPoint = { date: string; value: number; drawdown: number };
export type BacktestResult = {
  points: BacktestPoint[];
  initialValue: number;
  finalValue: number;
  totalReturn: number;
  annualVolatility: number;
  maxDrawdown: number;
  observationCount: number;
  from: string;
  to: string;
};
export type RebalanceInstruction = {
  symbol: string;
  target: number;
  current: number;
  drift: number;
  usdChange: number;
  action: "BUY" | "SELL" | "HOLD";
};
export type IndexSpec = {
  title: string;
  theme: Theme;
  risk: "conservative" | "moderate" | "aggressive";
  weighting: Weighting;
  maxWeight: number;
  candidateSymbols: string[];
  rationale: string;
};
