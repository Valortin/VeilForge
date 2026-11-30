import Papa from "papaparse";
import type { Asset, Candle } from "./types";

function normalizeHeader(value: string) { return value.trim().toLowerCase().replace(/[^a-z0-9]/g, ""); }
function pick(row: Record<string, string>, ...names: string[]) {
  const map = new Map(Object.entries(row).map(([key, val]) => [normalizeHeader(key), String(val ?? "").trim()]));
  return names.map(n => map.get(normalizeHeader(n))).find(v => v !== undefined) ?? "";
}
function parseCSV(text: string): Record<string, string>[] {
  const result = Papa.parse<Record<string, string>>(text.replace(/^\uFEFF/, ""), { header: true, skipEmptyLines: "greedy", transformHeader: h => h.trim() });
  if (result.errors.length) throw new Error(`CSV parsing error: ${result.errors[0].message}`);
  if (!result.data.length) throw new Error("CSV file is empty.");
  return result.data;
}
function optionalNumber(value: string): number | null {
  if (!value) return null;
  const n = Number(value.replace(/,/g, ""));
  return Number.isFinite(n) ? n : null;
}
export function importAssets(text: string): Asset[] {
  const rows = parseCSV(text);
  const found = new Map<string, Asset>();
  for (const [i, row] of rows.entries()) {
    const symbol = pick(row, "symbol", "ticker").toUpperCase().trim();
    const price = optionalNumber(pick(row, "price", "usdprice", "last"));
    if (!symbol || !Number.isFinite(price) || price === null || price <= 0) {
      throw new Error(`Market CSV row ${i + 2}: symbol and a positive price are required.`);
    }
    if (found.has(symbol)) throw new Error(`Duplicate market CSV symbol: ${symbol}.`);
    found.set(symbol, {
      id: `csv:${symbol}`, symbol, name: pick(row, "name", "asset") || symbol,
      price, marketCap: optionalNumber(pick(row, "marketcap", "market_cap", "cap")),
      volume24h: optionalNumber(pick(row, "volume24h", "volume", "turnover24h")),
      change24h: optionalNumber(pick(row, "change24h", "change"))
    });
  }
  return [...found.values()];
}
export function importHistory(text: string, assets: Asset[]): Candle[] {
  const rows = parseCSV(text);
  const bySymbol = new Map(assets.map(a => [a.symbol.toUpperCase(), a.id]));
  const series = new Map<string, Candle>();
  for (const [i, row] of rows.entries()) {
    const symbol = pick(row, "symbol", "ticker").toUpperCase();
    const date = pick(row, "date", "day");
    const close = optionalNumber(pick(row, "close", "price"));
    const id = bySymbol.get(symbol);
    if (!id) throw new Error(`History CSV row ${i + 2}: ${symbol} is not in the currently loaded asset list.`);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !Number.isFinite(Date.parse(`${date}T00:00:00Z`))) throw new Error(`History CSV row ${i + 2}: invalid date; expected YYYY-MM-DD.`);
    if (close === null || close <= 0) throw new Error(`History CSV row ${i + 2}: close must be positive.`);
    series.set(`${id}:${date}`, { id, date, close });
  }
  return [...series.values()].sort((a, b) => a.date.localeCompare(b.date));
}
export function downloadFile(name: string, content: string, mime = "text/plain;charset=utf-8") {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
  URL.revokeObjectURL(url);
}
export function csvEncode(rows: Record<string, string | number>[]): string {
  if (!rows.length) return "";
  const keys = Object.keys(rows[0]);
  const quote = (value: string | number) => `"${String(value ?? "").replace(/"/g, '""')}"`;
  return [keys.join(","), ...rows.map(r => keys.map(k => quote(r[k])).join(","))].join("\n");
}
