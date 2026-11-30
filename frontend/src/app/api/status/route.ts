export const runtime = "nodejs";
export async function GET() {
  return Response.json({
    marketConfigured: Boolean(process.env.SOSOVALUE_API_KEY),
    aiConfigured: Boolean(process.env.OPENAI_API_KEY),
    historyDaysMax: 90,
    source: "SoSoValue v1 API",
    storage: "browser-local"
  }, { headers: { "Cache-Control": "no-store" } });
}
