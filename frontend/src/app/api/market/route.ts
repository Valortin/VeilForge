import { handleError, num, soso } from "@/lib/sosovalue";
import type { Asset } from "@/lib/types";

export const runtime = "nodejs";
const aliases: Record<string, string[]> = {
  BTC: ["BTC", "BITCOIN"], ETH: ["ETH", "ETHEREUM"], SOL: ["SOL", "SOLANA"],
  BNB: ["BNB", "BINANCE-COIN"], RENDER: ["RENDER", "RNDR"], FET: ["FET", "ASI"],
  TAO: ["TAO", "BITTENSOR"], LINK: ["LINK", "CHAINLINK"], AVAX: ["AVAX", "AVALANCHE-2"]
};
type Currency = { currency_id?: string; symbol?: string; name?: string };

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const wanted = (url.searchParams.get("symbols") || "BTC,ETH,SOL,LINK,AVAX,UNI,AAVE,TAO")
      .split(",").map(s => s.toUpperCase().trim()).filter(s => /^[A-Z0-9-]{2,18}$/.test(s)).slice(0, 12);
    if (!wanted.length) return Response.json({ error: "Provide at least one valid ticker." }, { status: 400 });
    const raw = await soso("/currencies", 3600);
    if (!Array.isArray(raw)) throw new Error("Unexpected currency catalog format.");
    const catalog = raw as Currency[];
    const selected: Currency[] = [];
    const unmatched: string[] = [];
    for (const wantedSymbol of wanted) {
      const names = aliases[wantedSymbol] || [wantedSymbol];
      const row = catalog.find(c => names.includes((c.symbol || "").toUpperCase())) ||
        catalog.find(c => (c.name || "").toUpperCase() === wantedSymbol);
      if (row?.currency_id && !selected.some(s => s.currency_id === row.currency_id)) selected.push(row);
      else unmatched.push(wantedSymbol);
    }
    const assets: Asset[] = [];
    const warnings = unmatched.map(s => `Ticker ${s} was not found in SoSoValue's currency catalog.`);
    for (let i = 0; i < selected.length; i += 4) {
      const block = selected.slice(i, i + 4);
      await Promise.all(block.map(async currency => {
        try {
          const rawSnapshot = await soso(`/currencies/${encodeURIComponent(currency.currency_id!)}/market-snapshot`, 60);
          const snap = rawSnapshot as Record<string, unknown> | null;
          const price = num(snap?.price);
          if (price === null || price <= 0) { warnings.push(`${currency.name || currency.symbol}: missing positive price.`); return; }
          assets.push({
            id: currency.currency_id!, symbol: wanted.find(w => (aliases[w] || [w]).includes((currency.symbol || "").toUpperCase())) || (currency.symbol || currency.name || "?").toUpperCase(),
            name: currency.name || currency.symbol || "Unknown", price,
            marketCap: num(snap?.marketcap), volume24h: num(snap?.turnover_24h),
            change24h: num(snap?.change_pct_24h)
          });
        } catch (e) { warnings.push(`${currency.symbol || currency.name}: ${e instanceof Error ? e.message : "unavailable"}`); }
      }));
    }
    assets.sort((a, b) => wanted.findIndex(s => (aliases[s] || [s]).includes(a.symbol)) - wanted.findIndex(s => (aliases[s] || [s]).includes(b.symbol)));
    return Response.json({ assets, warnings, timestamp: new Date().toISOString(), provider: "SoSoValue" });
  } catch (e) { return handleError(e); }
}
