import { CURRENCY_IDS, handleMarketError, marketFetch, numberOrNull } from "@/lib/coingecko";
import type { Asset } from "@/lib/types";
export const runtime="nodejs";
type Coin={id:string;symbol:string;name:string;current_price:unknown;market_cap:unknown;total_volume:unknown;price_change_percentage_24h:unknown};
export async function GET(request:Request){
 try{
  const query=new URL(request.url).searchParams.get("symbols") || "BTC,ETH,SOL,LINK,AVAX,UNI,AAVE,TAO";
  const wanted=[...new Set(query.split(",").map(s=>s.toUpperCase().trim()).filter(s=>/^[A-Z0-9-]{2,18}$/.test(s)))].slice(0,12);
  if(!wanted.length) return Response.json({error:"Provide at least one supported ticker."},{status:400});
  const matched=wanted.filter(s=>CURRENCY_IDS[s]);
  const warnings=wanted.filter(s=>!CURRENCY_IDS[s]).map(s=>`${s} is not in this app's CoinGecko ID map. Import it using CSV instead.`);
  if(!matched.length) return Response.json({assets:[],warnings,timestamp:new Date().toISOString(),provider:"CoinGecko"});
  const ids=[...new Set(matched.map(s=>CURRENCY_IDS[s]))];
  const raw=await marketFetch(`/coins/markets?vs_currency=usd&ids=${encodeURIComponent(ids.join(","))}&price_change_percentage=24h`,60);
  if(!Array.isArray(raw)) throw new Error("Unexpected market response.");
  const available=new Map((raw as Coin[]).map(c=>[c.id,c]));
  const assets:Asset[]=matched.flatMap(symbol=>{
    const id=CURRENCY_IDS[symbol]; const c=available.get(id);
    const price=c ? numberOrNull(c.current_price) : null;
    if(!c || price===null || price<=0){warnings.push(`Price unavailable for ${symbol}.`);return [];}
    return [{id:c.id,symbol,name:c.name,price,marketCap:numberOrNull(c.market_cap),volume24h:numberOrNull(c.total_volume),change24h:numberOrNull(c.price_change_percentage_24h)}];
  });
  return Response.json({assets,warnings,timestamp:new Date().toISOString(),provider:"CoinGecko"});
 }catch(e){return handleMarketError(e);}
}
