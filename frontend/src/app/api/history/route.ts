import { handleError, num, soso } from "@/lib/sosovalue";
import type { Candle } from "@/lib/types";
export const runtime = "nodejs";
export async function POST(request: Request) {
  try {
    const body = await request.json() as { ids?: unknown };
    if (!Array.isArray(body.ids) || body.ids.length < 2 || body.ids.length > 12 || body.ids.some(id => typeof id !== "string" || !/^\d{8,25}$/.test(id))) {
      return Response.json({ error: "Provide 2–12 valid SoSoValue currency IDs." }, { status: 400 });
    }
    const ids = [...new Set(body.ids as string[])];
    const candles: Candle[] = [];
    const warnings: string[] = [];
    for (let i = 0; i < ids.length; i += 4) {
      await Promise.all(ids.slice(i, i + 4).map(async id => {
        try {
          const raw = await soso(`/currencies/${id}/klines?interval=1d&limit=90`, 300);
          if (!Array.isArray(raw)) throw new Error("Invalid candle array");
          for (const item of raw) {
            const k = item as { timestamp?: number | string; close?: number | string };
            const close = num(k.close);
            const ts = num(k.timestamp);
            if (close !== null && close > 0 && ts !== null && ts > 0) {
              const date = new Date(ts).toISOString().slice(0, 10);
              candles.push({ id, date, close });
            }
          }
        } catch (e) { warnings.push(`${id}: ${e instanceof Error ? e.message : "unavailable"}`); }
      }));
    }
    return Response.json({ candles, warnings, provider: "SoSoValue", note: "Daily candles, maximum approximately three months." });
  } catch (e) { return handleError(e); }
}
