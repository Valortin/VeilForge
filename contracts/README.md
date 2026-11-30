# VeilForge AI — Midnight Compact Contract

The `private-allocation.compact` circuit checks a **self-declared, private** largest position and total portfolio value against a public cap in basis points. It increments a public attestation counter when a call succeeds; it does not reveal either private amount.

**Important:** This is a **Compact source prototype**. It is not yet compiled, proven, deployed, or connected to a wallet. A check in the frontend Privacy Vault uses ordinary local JavaScript and **is not a ZK proof**.

## Prerequisites

Midnight Compact compiler 0.36.1, Linux/WSL, Node.js 22+, and a local proof server (Midnight ledger 9 network). See:
- https://docs.midnight.network/getting-started/installation
- https://docs.midnight.network/guides/windows-compact-setup
- https://docs.midnight.network/guides/build-a-private-smart-contract

## Compile (WSL Ubuntu or Linux)

```bash
compact update 0.36.1
cd contracts
npm run compile
```

Inspect generated `managed/private-allocation/contract`, `zkir`, and `keys`. Record a successful compiler log before describing the contract as eligible for judging. Next implement Midnight.js providers, a real local test harness, wallet connection, proof generation, and a Preprod deployment with verifiable receipt.

## Security and privacy

- Only `maxPositionBps` and the aggregate `successfulAttestations` are intended to be public; on-chain calls can still expose transaction metadata.
- Private inputs are self-reported. No proof of ownership of off-chain holdings is asserted.
- The contract does **not** establish an authentic or complete user portfolio, or persist secret holdings.
- No transaction integration is shipped in this frontend.
- Not audited. No real assets or confidential business data should be entrusted to this prototype.
- Midnight-related code in this folder is Apache-2.0 licensed.

## Wave 5: fixed-slot confidential allocation checks

`allocation-policy.compact` adds an eight-position policy check. The caller supplies up to eight private weights (pad unused slots with `0`), each in basis points. The circuit asserts:

- Each weight is between zero and 10,000 basis points.
- All eight weights sum exactly to 10,000 (100%).
- Every weight is at or below the configured *public* maximum.

The intent is to avoid a single unsubstantiated "largest holding" input: the entire supplied set must be internally consistent. **It still proves only that self-declared inputs obey the policy**, not that private holdings exist or are owned by the prover. Current frontend policy checks remain JavaScript-only and are NOT connected to this contract.

To attempt compilation with the supported toolchain:

```bash
compact update 0.36.1
cd contracts
npm run compile:wave5
```

The emitted compiler artefacts must be verified with a local simulator/proof server, Midnight.js 5 compatible wallet connector, and public testnet transaction before claiming an integrated ZK feature. The contract has not been compiled or security-audited in the provided environment.
