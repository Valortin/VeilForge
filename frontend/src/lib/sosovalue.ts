const BASE = "https://openapi.sosovalue.com/openapi/v1";
export class SoSoError extends Error {
  constructor(message: string, public status = 502) { super(message); }
}
export async function soso(path: string, revalidate = 60): Promise<unknown> {
  const key = process.env.SOSOVALUE_API_KEY;
  if (!key) throw new SoSoError("SOSOVALUE_API_KEY is not configured. Set it in frontend/.env.local, or import your own CSV files.", 503);
  const res = await fetch(BASE + path, {
    headers: { "x-soso-api-key": key, "Accept": "application/json" },
    next: { revalidate },
    signal: AbortSignal.timeout(12000)
  });
  if (!res.ok) {
    if (res.status === 401 || res.status === 403) throw new SoSoError("SoSoValue rejected the API key. Check its permissions or quota.", res.status);
    if (res.status === 429) throw new SoSoError("SoSoValue rate limit reached. Try again later.", 429);
    throw new SoSoError(`SoSoValue returned HTTP ${res.status}.`, res.status);
  }
  let json: unknown;
  try { json = await res.json(); } catch { throw new SoSoError("SoSoValue returned invalid JSON."); }
  if (json && typeof json === "object" && !Array.isArray(json) && "code" in json) {
    const obj = json as { code?: number | string; message?: string; data?: unknown };
    if (Number(obj.code) !== 0) throw new SoSoError(`SoSoValue: ${obj.message || "API request unsuccessful"}`);
    return obj.data;
  }
  return json;
}
export const num = (value: unknown): number | null => {
  if (value === null || value === undefined || value === "") return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
};
export function handleError(err: unknown) {
  const error = err instanceof SoSoError ? err : new SoSoError(err instanceof Error ? err.message : "Unexpected server error.");
  return Response.json({ error: error.message }, { status: error.status });
}
