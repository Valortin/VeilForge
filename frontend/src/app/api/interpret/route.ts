import { localInterpret } from "@/lib/interpret";
import { z } from "zod";

export const runtime = "nodejs";
const input = z.object({ prompt: z.string().trim().min(8).max(1500), availableSymbols: z.array(z.string().regex(/^[A-Za-z0-9-]{1,20}$/)).max(100) });
const specSchema = z.object({
  title: z.string().min(2).max(70),
  theme: z.enum(["AI & Compute", "DeFi", "Layer 1", "Infrastructure", "Custom"]),
  risk: z.enum(["conservative", "moderate", "aggressive"]),
  weighting: z.enum(["equal", "market-cap", "capped"]),
  maxWeight: z.number().min(0.1).max(1),
  candidateSymbols: z.array(z.string()).max(12),
  rationale: z.string().max(600)
});
export async function POST(request: Request) {
  try {
    const parsed = input.safeParse(await request.json());
    if (!parsed.success) return Response.json({ error: "Enter a prompt (8–1500 characters) and valid asset symbols." }, { status: 400 });
    const { prompt, availableSymbols } = parsed.data;
    if (!process.env.OPENAI_API_KEY) return Response.json({ mode: "rules", spec: localInterpret(prompt, availableSymbols) });
    const response = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST", headers: { "Authorization": `Bearer ${process.env.OPENAI_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: process.env.OPENAI_MODEL || "gpt-4o-mini", temperature: 0.1,
        messages: [
          { role: "system", content: "Translate a public, non-sensitive portfolio research idea into a structured index configuration. Do not request or reveal private holdings. Only select candidateSymbols from the supplied availableSymbols. Never assert market prices, simulated performance, live results, or guaranteed profit. If unclear choose a conservative, transparent interpretation." },
          { role: "user", content: JSON.stringify({ prompt, availableSymbols }) }
        ],
        response_format: { type: "json_schema", json_schema: { name: "index_spec", strict: true, schema: {
          type: "object", additionalProperties: false,
          properties: {
            title: { type: "string" }, theme: { type: "string", enum: ["AI & Compute", "DeFi", "Layer 1", "Infrastructure", "Custom"] },
            risk: { type: "string", enum: ["conservative", "moderate", "aggressive"] },
            weighting: { type: "string", enum: ["equal", "market-cap", "capped"] },
            maxWeight: { type: "number" }, candidateSymbols: { type: "array", items: { type: "string" } }, rationale: { type: "string" }
          }, required: ["title", "theme", "risk", "weighting", "maxWeight", "candidateSymbols", "rationale"]
        } } }
      }), signal: AbortSignal.timeout(20000), cache: "no-store"
    });
    if (!response.ok) return Response.json({ error: `OpenAI returned HTTP ${response.status}. Check your key or model access.` }, { status: 502 });
    const json = await response.json() as { choices?: { message?: { content?: string } }[] };
    const proposed = specSchema.parse(JSON.parse(json.choices?.[0]?.message?.content || "{}"));
    const allowed = new Set(availableSymbols.map(s => s.toUpperCase()));
    const candidateSymbols = [...new Set(proposed.candidateSymbols.map(s => s.toUpperCase()).filter(s => allowed.has(s)))];
    return Response.json({ mode: "ai", spec: { ...proposed, candidateSymbols } });
  } catch (e) { return Response.json({ error: e instanceof Error ? e.message : "Unable to interpret prompt." }, { status: 500 }); }
}
