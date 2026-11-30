export const runtime = "nodejs";
export async function GET(){return Response.json({
 marketConfigured:true, aiConfigured:Boolean(process.env.OPENAI_API_KEY), historyDaysMax:90,
 source:"CoinGecko public feed + user CSV", storage:"browser-local; encrypted export available",
 midnightContract:"source-only; compilation and deployment pending"
},{headers:{"Cache-Control":"no-store"}});}
