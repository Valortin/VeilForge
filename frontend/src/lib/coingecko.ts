const BASE = "https://api.coingecko.com/api/v3";
export const CURRENCY_IDS: Record<string,string> = {
 BTC:"bitcoin", ETH:"ethereum", SOL:"solana", LINK:"chainlink", AVAX:"avalanche-2",
 UNI:"uniswap", AAVE:"aave", TAO:"bittensor", BNB:"binancecoin", ADA:"cardano",
 DOT:"polkadot", RENDER:"render-token", FET:"fetch-ai", RNDR:"render-token", XRP:"ripple",
 ATOM:"cosmos", AKT:"akash-network", GRT:"the-graph", AR:"arweave",
 CRV:"curve-dao-token", MKR:"maker", LDO:"lido-dao", COMP:"compound-governance-token", PENDLE:"pendle", FIL:"filecoin",
 LTC:"litecoin", DOGE:"dogecoin", NEAR:"near", ARB:"arbitrum", OP:"optimism", SUI:"sui"
};
export class MarketError extends Error { constructor(message: string, public status = 502) { super(message); } }
export async function marketFetch(path: string, revalidate = 60): Promise<unknown> {
 const key=process.env.COINGECKO_DEMO_API_KEY;
 const response=await fetch(`${BASE}${path}`, { headers:{Accept:"application/json", ...(key?{"x-cg-demo-api-key":key}:{})}, next:{revalidate}, signal:AbortSignal.timeout(15000) });
 if (!response.ok) { if(response.status===429) throw new MarketError("CoinGecko rate limit reached. Try again later, add a demo key or import your own CSV.",429);
  if(response.status===401||response.status===403) throw new MarketError("CoinGecko rejected your demo API key or access tier.",response.status);
  throw new MarketError(`CoinGecko API returned HTTP ${response.status}.`,response.status); }
 try { return await response.json(); } catch { throw new MarketError("Market provider returned invalid JSON."); }
}
export const numberOrNull=(v:unknown):number|null=>typeof v==="number" && Number.isFinite(v) ? v : null;
export function handleMarketError(error:unknown):Response {
 const err=error instanceof MarketError ? error : new MarketError(error instanceof Error ? error.message : "Market data unavailable.");
 return Response.json({error:err.message},{status:err.status});
}
