import { describe, expect, it } from "vitest";
import { assessPortfolio, asActionableInstructions, makeRebalanceCsv } from "../src/lib/wave5";
import { encryptReview, decryptReview, validateReviewDocument, type ReviewRequest, type ReviewResponse } from "../src/lib/collaboration";
import type { Composition } from "../src/lib/types";

const composition: Composition[] = [
  { asset: { id: "btc", symbol: "BTC", name: "Bitcoin", price: 1, marketCap: null, volume24h: null, change24h: null }, weight: 0.6 },
  { asset: { id: "eth", symbol: "ETH", name: "Ethereum", price: 1, marketCap: null, volume24h: null, change24h: null }, weight: 0.4 }
];
const request: ReviewRequest = {
  kind: "review-request", version: 1, id: "a854f1a5-78b4-4c2c-8ac0-fcc5b0f21654", owner: "Owner", reviewer: "Reviewer", createdAt: "2026-11-30T00:00:00Z",
  index: { id: "b7a54e87-fd8f-4ea9-ad12-30e291d946b1", name: "Sensitive Index", theme: "Custom", weighting: "equal", maxWeight: 0.6, createdAt: "2026-11-30T00:00:00Z", source: "csv", composition }
};
const password = "long-and-secret-passphrase";

describe("Wave 5 private portfolio checks", () => {
  it("does not include holdings in the privacy-safe API payload", () => {
    const result = assessPortfolio(composition, { btc: 71, eth: 29 }, null);
    expect(result.summary).toEqual({ assetCountBand: "few", concentration: "high", allocationDrift: "high", volatility: "unknown", rebalancing: "review-only" });
    expect(JSON.stringify(result.summary)).not.toContain("BTC");
    expect(JSON.stringify(result.summary)).not.toContain("btc");
  });
  it("builds a CSV of actionable drift only", () => {
    const rows = asActionableInstructions([
      { symbol: "BTC", action: "SELL", target: .6, current: .7, drift: -.1, usdChange: -100 },
      { symbol: "ETH", action: "HOLD", target: .4, current: .4, drift: 0, usdChange: 0 }
    ]);
    expect(rows).toHaveLength(1);
    expect(makeRebalanceCsv(rows)).toContain('"SELL"');
  });
  it("encrypts review requests and rejects incorrect passphrases", async () => {
    const encrypted = await encryptReview(request, password);
    const raw = JSON.stringify(encrypted);
    expect(raw).not.toContain("Sensitive Index");
    expect(raw).not.toContain("Owner");
    const restored = await decryptReview(encrypted, password);
    expect(restored.kind).toBe("review-request");
    await expect(decryptReview(encrypted, "wrong-password")).rejects.toThrow();
  });
  it("encrypts review responses and validates request linkage data", async () => {
    const reply: ReviewResponse = { kind: "review-response", version: 1, id: "3b854e87-fd8f-4ea9-ad12-30e291d946b1", requestId: request.id, reviewer: "Reviewer", createdAt: "2026-11-30T00:00:00Z", verdict: "needs-changes", feedback: "Reduce concentration" };
    const encrypted = await encryptReview(reply, password);
    expect((await decryptReview(encrypted, password)).kind).toBe("review-response");
    expect(() => validateReviewDocument({ ...reply, verdict: "inject-invalid" })).toThrow();
  });
});
