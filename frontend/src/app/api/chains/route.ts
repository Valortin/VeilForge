import { z } from "zod";

export const runtime = "nodejs";
const addressSchema = z.object({ address: z.string().regex(/^0x[0-9a-fA-F]{40}$/) }).strict();
const CHAINS = [
  { id: "ethereum", name: "Ethereum", chainId: 1, rpc: process.env.ETHEREUM_RPC_URL || "https://ethereum-rpc.publicnode.com", explorer: "https://etherscan.io/address/" },
  { id: "base", name: "Base", chainId: 8453, rpc: process.env.BASE_RPC_URL || "https://mainnet.base.org", explorer: "https://basescan.org/address/" },
  { id: "arbitrum", name: "Arbitrum One", chainId: 42161, rpc: process.env.ARBITRUM_RPC_URL || "https://arb1.arbitrum.io/rpc", explorer: "https://arbiscan.io/address/" }
] as const;
function asEther(raw: string): string {
  if (!/^0x[0-9a-fA-F]+$/.test(raw)) throw new Error("Malformed RPC balance.");
  const wei = BigInt(raw);
  const whole = wei / 10n ** 18n;
  const fraction = ((wei % 10n ** 18n) / 10n ** 12n).toString().padStart(6, "0").replace(/0+$/, "");
  return `${whole}${fraction ? `.${fraction}` : ""}`;
}
async function rpcCall(url: string, method: string, params: unknown[]): Promise<unknown> {
  const res = await fetch(url, { method: "POST", cache: "no-store", signal: AbortSignal.timeout(7500),
    headers: { "Content-Type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }) });
  if (!res.ok) throw new Error(`RPC HTTP ${res.status}`);
  const body = await res.json() as { result?: unknown; error?: { message?: string } };
  if (body.error) throw new Error("RPC request rejected");
  return body.result;
}
export async function POST(request: Request) {
  const parsed = addressSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Enter a valid public EVM address (0x + 40 hex characters)." }, { status: 400 });
  const { address } = parsed.data;
  const results = await Promise.all(CHAINS.map(async chain => {
    try {
      const chainIdHex = await rpcCall(chain.rpc, "eth_chainId", []);
      if (BigInt(String(chainIdHex)) !== BigInt(chain.chainId)) throw new Error("RPC chain mismatch");
      const balance = await rpcCall(chain.rpc, "eth_getBalance", [address, "latest"]);
      return { id: chain.id, name: chain.name, chainId: chain.chainId, symbol: "ETH", balance: asEther(String(balance)), explorerUrl: `${chain.explorer}${address}` };
    } catch { return { id: chain.id, name: chain.name, chainId: chain.chainId, symbol: "ETH", balance: null, error: "Provider unavailable or rate limited" }; }
  }));
  return Response.json({ address, networks: results, checkedAt: new Date().toISOString(), notice: "Public native ETH balances only. This does not bridge assets, reveal shielded Midnight holdings, or sign transactions." }, { headers: { "Cache-Control": "no-store" } });
}
