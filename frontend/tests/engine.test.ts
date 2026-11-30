import { describe, expect, it } from "vitest";
import { buildComposition, rebalancePlan, runBacktest } from "../src/lib/engine";
import { importAssets, importHistory } from "../src/lib/imports";
import type { Asset, Candle } from "../src/lib/types";

const a: Asset = { id: "a", symbol: "AAA", name: "A", price: 100, marketCap: 800, volume24h: 100, change24h: null };
const b: Asset = { id: "b", symbol: "BBB", name: "B", price: 100, marketCap: 150, volume24h: 100, change24h: null };
const c: Asset = { id: "c", symbol: "CCC", name: "C", price: 100, marketCap: 50, volume24h: 100, change24h: null };

describe("index construction", () => {
  it("equal weighting sums to one", () => {
    const rows = buildComposition([a,b,c], "equal");
    expect(rows.map(r => r.weight)).toEqual([1/3,1/3,1/3]);
  });
  it("market cap weighting is proportional", () => {
    const rows = buildComposition([a,b,c], "market-cap");
    expect(rows.map(r => r.weight)).toEqual([.8,.15,.05]);
  });
  it("capped weighting redistributes above-cap allocation", () => {
    const rows = buildComposition([a,b,c], "capped", 0.5);
    expect(rows[0].weight).toBeCloseTo(.5);
    expect(rows[1].weight).toBeCloseTo(.375);
    expect(rows[2].weight).toBeCloseTo(.125);
    expect(rows.reduce((s,r)=>s+r.weight,0)).toBeCloseTo(1);
  });
  it("rejects infeasible caps and missing market capitalization", () => {
    expect(()=>buildComposition([a,b],"capped",.4)).toThrow(/at least/);
    expect(()=>buildComposition([a,{...b,marketCap:null}],"market-cap")).toThrow(/requires/);
  });
});

describe("historical backtesting", () => {
  it("simulates daily returns from observed closes", () => {
    const rows = buildComposition([a,b], "equal");
    const candles: Candle[] = Array.from({length:8},(_,i)=>[
      { id:"a", date:`2026-11-${String(i+1).padStart(2,"0")}`, close:100+10*i/7 },
      { id:"b", date:`2026-11-${String(i+1).padStart(2,"0")}`, close:100 }
    ]).flat();
    const report = runBacktest(rows,candles,{startingValue:10000,feeBps:0,rebalanceDays:30});
    expect(report.finalValue).toBeCloseTo(10500);
    expect(report.observationCount).toBe(8);
    expect(report.maxDrawdown).toBeCloseTo(0);
  });
  it("rejects insufficient overlapping history",()=>{
    expect(()=>runBacktest(buildComposition([a,b],"equal"),[])).toThrow(/seven/);
  });
});

describe("rebalance plan",()=>{
  it("proposes a dollar-based adjustment without executing trades",()=>{
    const rows = rebalancePlan(buildComposition([a,b],"equal"),{a:60,b:40},10000,2);
    expect(rows[0].action).toBe("SELL");
    expect(rows[0].usdChange).toBeCloseTo(-1000);
    expect(rows[1].action).toBe("BUY");
  });
  it("rejects current weights that do not total 100%",()=>{
    expect(()=>rebalancePlan(buildComposition([a,b],"equal"),{a:30,b:30},10000)).toThrow(/100%/);
  });
});

describe("CSV imports",()=>{
  it("imports market snapshot and matching history",()=>{
    const assets = importAssets("symbol,name,price,marketCap,volume24h\nBTC,Bitcoin,90000,100000000,1000\nETH,Ethereum,3000,20000000,900\n");
    expect(assets).toHaveLength(2);
    const candles = importHistory("date,symbol,close\n2026-11-01,BTC,90000\n2026-11-01,ETH,3000\n",assets);
    expect(candles).toHaveLength(2);
  });
});
