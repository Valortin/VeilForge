import { handleError, num, soso } from "@/lib/sosovalue";
import type { BenchmarkPoint } from "@/lib/types";
export const runtime = "nodejs";
export async function GET(request: Request) {
  try {
    const ticker = new URL(request.url).searchParams.get("ticker");
    if (!ticker) {
      const raw = await soso("/indices", 3600);
      if (!Array.isArray(raw)) throw new Error("Unexpected SSI ticker list.");
      return Response.json({ tickers: raw.filter(t => typeof t === "string").slice(0, 50) });
    }
    if (!/^[a-z0-9_-]{2,32}$/i.test(ticker)) return Response.json({ error: "Invalid SSI ticker." }, { status: 400 });
    const [raw, constituents] = await Promise.all([
      soso(`/indices/${ticker}/klines?interval=1d&limit=90`, 300),
      soso(`/indices/${ticker}/constituents`, 300)
    ]);
    if (!Array.isArray(raw)) throw new Error("Invalid SSI history response.");
    const points: BenchmarkPoint[] = raw.flatMap(item => {
      const k = item as { timestamp?: unknown; close?: unknown };
      const ts = num(k.timestamp), close = num(k.close);
      return ts !== null && close !== null && close > 0 ? [{ date: new Date(ts).toISOString().slice(0, 10), close }] : [];
    }).sort((a,b)=>a.date.localeCompare(b.date));
    return Response.json({ ticker, points, constituents: Array.isArray(constituents) ? constituents : [], provider: "SoSoValue" });
  } catch (e) { return handleError(e); }
}
