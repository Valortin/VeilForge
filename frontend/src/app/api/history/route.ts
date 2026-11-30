import { CURRENCY_IDS, handleMarketError, marketFetch } from "@/lib/coingecko";
import type { Candle } from "@/lib/types";
export const runtime="nodejs";
export async function POST(request:Request){
 try{
  const body=await request.json() as {ids?:unknown};
  const allowed=new Set(Object.values(CURRENCY_IDS));
  if(!Array.isArray(body.ids)||body.ids.length<2||body.ids.length>12||body.ids.some(id=>typeof id!=="string" || !allowed.has(id)))
   return Response.json({error:"Provide 2–12 supported CoinGecko asset IDs."},{status:400});
  const ids=[...new Set(body.ids as string[])], candles:Candle[]=[],warnings:string[]=[];
  for(const id of ids){
    try{
      const raw=await marketFetch(`/coins/${encodeURIComponent(id)}/market_chart?vs_currency=usd&days=90`,300) as {prices?:unknown};
      if(!Array.isArray(raw.prices)) throw new Error("Invalid historical price response.");
      const daily=new Map<string,number>();
      for(const pair of raw.prices){
        if(!Array.isArray(pair)||pair.length<2)continue;
        const ts=Number(pair[0]),close=Number(pair[1]);
        if(Number.isFinite(ts)&&ts>0&&Number.isFinite(close)&&close>0)daily.set(new Date(ts).toISOString().slice(0,10),close);
      }
      for(const [date,close] of daily) candles.push({id,date,close});
    }catch(e){warnings.push(`${id}: ${e instanceof Error ? e.message : "unavailable"}`);}
  }
  return Response.json({candles,warnings,provider:"CoinGecko",note:"Approximately 90 days of daily closes, subject to provider access and limitations."});
 }catch(e){return handleMarketError(e);}
}
