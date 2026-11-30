import type { StoredIndex } from "./types";
import type { VaultEnvelope } from "./privacy";

export type ReviewRequest = { kind: "review-request"; version: 1; id: string; owner: string; reviewer: string; createdAt: string; index: StoredIndex };
export type ReviewResponse = { kind: "review-response"; version: 1; id: string; requestId: string; reviewer: string; createdAt: string; verdict: "approve" | "needs-changes" | "comment"; feedback: string };
export type ReviewDocument = ReviewRequest | ReviewResponse;
export type ReviewEnvelope = Omit<VaultEnvelope, "format"> & { format: "veilforge-review" };

function b64(bytes: Uint8Array): string { let out = ""; for (const b of bytes) out += String.fromCharCode(b); return btoa(out); }
function bytes(input: string): Uint8Array { return Uint8Array.from(atob(input), c => c.charCodeAt(0)); }
async function derive(passphrase: string, salt: Uint8Array) {
  const source = await crypto.subtle.importKey("raw", new TextEncoder().encode(passphrase), "PBKDF2", false, ["deriveKey"]);
  return crypto.subtle.deriveKey({ name: "PBKDF2", salt: new Uint8Array(salt), iterations: 310000, hash: "SHA-256" }, source,
    { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
}
export function validateReviewDocument(value: unknown): ReviewDocument {
  if (!value || typeof value !== "object") throw new Error("Invalid review document.");
  const obj = value as Partial<ReviewDocument>;
  if (obj.version !== 1 || typeof obj.id !== "string" || !/^[0-9a-f-]{20,80}$/i.test(obj.id) ||
      typeof obj.createdAt !== "string" || typeof obj.reviewer !== "string" || obj.reviewer.length > 80) throw new Error("Invalid review metadata.");
  if (obj.kind === "review-request") {
    const request = obj as ReviewRequest;
    if (typeof request.owner !== "string" || request.owner.length > 80 || !request.index ||
        !Array.isArray(request.index.composition) || request.index.composition.length < 2 || request.index.composition.length > 100 ||
        request.index.composition.some(c => !Number.isFinite(c?.weight) || c.weight < 0 || typeof c.asset?.id !== "string"))
      throw new Error("Invalid index review request.");
    return request;
  }
  if (obj.kind === "review-response") {
    const response = obj as ReviewResponse;
    if (!/^[0-9a-f-]{20,80}$/i.test(response.requestId) ||
        !["approve", "needs-changes", "comment"].includes(response.verdict) ||
        typeof response.feedback !== "string" || response.feedback.length > 2000) throw new Error("Invalid review response.");
    return response;
  }
  throw new Error("Unknown review file type.");
}

/** Encrypted local file exchange, not multi-user cloud synchronization or identity-verified signatures. */
export async function encryptReview(document: ReviewDocument, passphrase: string): Promise<ReviewEnvelope> {
  validateReviewDocument(document);
  if (passphrase.length < 12) throw new Error("Use a passphrase of at least 12 characters.");
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await derive(passphrase, salt);
  const cipher = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, new TextEncoder().encode(JSON.stringify(document)));
  return { format: "veilforge-review", version: 1, algorithm: "AES-GCM", kdf: "PBKDF2-SHA256", iterations: 310000,
    salt: b64(salt), iv: b64(iv), data: b64(new Uint8Array(cipher)) };
}
export async function decryptReview(envelope: ReviewEnvelope, passphrase: string): Promise<ReviewDocument> {
  if (!envelope || envelope.format !== "veilforge-review" || envelope.version !== 1 || envelope.iterations !== 310000 ||
      envelope.algorithm !== "AES-GCM" || envelope.kdf !== "PBKDF2-SHA256") throw new Error("Unsupported collaboration file.");
  const salt = bytes(envelope.salt); const iv = bytes(envelope.iv); const data = bytes(envelope.data);
  if (salt.length !== 16 || iv.length !== 12 || data.length < 16 || data.length > 2000000) throw new Error("Invalid encrypted file.");
  try {
    const key = await derive(passphrase, salt);
    // Web Crypto requires ArrayBuffer-backed inputs in newer DOM typings.
    const ivBuffer = new ArrayBuffer(iv.byteLength);
    new Uint8Array(ivBuffer).set(iv);
    const dataBuffer = new ArrayBuffer(data.byteLength);
    new Uint8Array(dataBuffer).set(data);
    const plain = await crypto.subtle.decrypt({ name: "AES-GCM", iv: ivBuffer }, key, dataBuffer);
    return validateReviewDocument(JSON.parse(new TextDecoder().decode(plain)));
  } catch { throw new Error("Incorrect passphrase, tampered file, or invalid review content."); }
}
