import { z } from "zod";

export const runtime = "nodejs";
const safe = z.object({
  assetCountBand: z.enum(["few", "several", "many"]),
  concentration: z.enum(["low", "medium", "high", "unknown"]),
  allocationDrift: z.enum(["low", "medium", "high", "unknown"]),
  volatility: z.enum(["low", "medium", "high", "unknown"]),
  rebalancing: z.literal("review-only")
}).strict();
export async function POST(request: Request) {
  try {
    // Accepts only categorical values: never raw holdings, balances, asset names, wallet addresses or a passphrase.
    const data = safe.safeParse(await request.json());
    if (!data.success) return Response.json({ error: "Invalid privacy-safe summary. No account or holding details are accepted." }, { status: 400 });
    if (!process.env.OPENAI_API_KEY) return Response.json({ error: "AI insights need OPENAI_API_KEY. Local insights work without it." }, { status: 503 });
    const response = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST", cache: "no-store", signal: AbortSignal.timeout(20000),
      headers: { Authorization: `Bearer ${process.env.OPENAI_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({ model: process.env.OPENAI_MODEL || "gpt-4o-mini", temperature: 0.1,
        messages: [
          { role: "system", content: "You are a portfolio risk education assistant. You ONLY receive categorical anonymized risk bands, not portfolio holdings. Provide a short 2–3 sentence explanation of general diversification and monitoring considerations. Do not infer positions, claim performance, recommend a specific asset or transaction, claim the user has a profit, or promise any return. No investment advice." },
          { role: "user", content: JSON.stringify(data.data) }
        ]
      })
    });
    if (!response.ok) return Response.json({ error: `AI provider returned ${response.status}.` }, { status: 502 });
    const body = await response.json() as { choices?: { message?: { content?: string } }[] };
    const narrative = body.choices?.[0]?.message?.content?.trim();
    if (!narrative) throw new Error("AI provider returned no text.");
    return Response.json({ narrative: narrative.slice(0, 1200) }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) { return Response.json({ error: error instanceof Error ? error.message : "Unable to produce insights." }, { status: 500 }); }
}
