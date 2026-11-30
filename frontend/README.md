# VeilForge AI 🌙

**Privacy-preserving portfolio intelligence, built toward the Midnight ecosystem.**

VeilForge AI reuses the original IndexForge dark fintech dashboard with AI-assisted index specifications, real-market-data research, historical simulations, allocation checks and a browser-encrypted private strategy export.

The privacy extension is meaningful new work: a Compact circuit designed to prove that a privately supplied position amount complies with a public position cap. **It has not yet been compiled or deployed in this package.**

## Buildathon and focus

- Program: [Midnight Buildathon — AKINDO](https://app.akindo.io/wave-hacks/jaMZjqPOBsLXvjdG)
- Category: Privacy-first financial research tool
- Wave: 3 (the uploaded competition page contains conflicting schedules; verify the active deadline and official rules).
- Critical technical eligibility: **at least one Compact contract that compiles successfully**. This is not yet evidenced in this package.
- License: New Compact code in `contracts/` is Apache-2.0. Add `midnightntwrk` as a GitHub repository topic.

## Functionality now

| Feature | Status |
|---|---|
| Dashboard, responsive dark design and real data tables | Implemented |
| Index construction, AI/rules interpretation | Implemented (AI optional) |
| Backtesting, rebalancing calculations and CSV imports | Implemented |
| CoinGecko public prices and 90-day history | Implemented adapter (requires network/quota) |
| Local browser saved drafts | Implemented, **not encrypted** |
| Encrypted browser export/import (AES-GCM/PBKDF2) | Implemented, tests supplied |
| Local risk policy preview | Implemented (**not ZK**) |
| Midnight Compact contract | Source supplied, **not compile-verified** |
| Zero-knowledge proof generation, wallet, Preprod transaction | **Not implemented** |

## Run on your existing Windows / Git Bash setup

Keep your existing project path (`indexforge/frontend`) so existing git and VS Code configuration are preserved. Unzip and **merge** the supplied `indexforge/frontend` source into your existing frontend; back up your originals first.

```bash
cd indexforge/frontend
bash scripts/migrate-from-indexforge.sh  # Run once after merging, deletes obsolete files
npm install
cp .env.example .env.local
npm run dev
```

Go to http://localhost:3000. To fix the previously seen Recharts error, `react-redux`, `@reduxjs/toolkit`, and `react-is` are now declared in `package.json`.

Check the build and tests:

```bash
npm run typecheck
npm test
npm run build
```

## Market data and privacy boundaries

Midnight is **not a cryptocurrency price API**. VeilForge uses optional CoinGecko public endpoints and client-uploaded CSVs for pricing, **not** to store portfolio secrets on Midnight. Optional `COINGECKO_DEMO_API_KEY` goes in `frontend/.env.local`. `OPENAI_API_KEY` is optional; enabling AI sends prompts to a third-party service, so do not include private holdings in prompts.

Browser `Save` drafts remain plaintext in localStorage; use **Privacy Vault → Download encrypted index** for a passphrase-encrypted file, and do not lose the passphrase. Local privacy checks are conventional JavaScript; **they do not produce ZK proofs**.

## Architecture

```text
indexforge/                  # Existing folder name can stay
├── frontend/                # Next.js 15 + React 19 + TypeScript
│   ├── src/app/             # Dashboard, API routes
│   ├── src/components/      # VeilForge dashboard, original styling
│   ├── src/lib/             # Portfolio analytics, crypto vault, data provider
│   └── tests/               # Engine and encrypted vault tests
└── contracts/               # Midnight Compact privacy policy prototype
    ├── private-allocation.compact
    ├── README.md
    ├── package.json
    └── LICENSE              # Apache-2.0
```

## Next integration milestone (required for Midnight judging)

1. In WSL2 Ubuntu, install Compact toolchain **0.36.1** and compile `contracts/private-allocation.compact`.
2. Add Midnight.js wallet/connect integration, proof provider and generated contract bindings.
3. Test success and failure proofs locally, then deploy to Midnight Preprod and record transaction IDs.
4. Connect Privacy Vault to real contract calls, then collect reproducible test evidence.
5. Publish a GitHub repository with topic `midnightntwrk`, README, pitch deck, video demo and accurate progress report.

Consult https://docs.midnight.network/getting-started/installation and https://docs.midnight.network/guides/deploy-and-operate; use network-supported SDK versions from the compatibility matrix.

**Security disclaimer:** Prototype software, not financial advice, not audited and no live trading. Strategy encryption protects exported files, not user-provided API prompt data or unencrypted local drafts.

## Safe migration from an existing frontend

Back up/commit first. Extract the new `indexforge/frontend` over your existing `indexforge/frontend` (do not nest another folder). Run `bash scripts/migrate-from-indexforge.sh` from Git Bash, or run `./scripts/migrate-from-indexforge.ps1` in PowerShell to remove obsolete SoSoValue API routes, the old component and logo, then reinstall dependencies. Existing `node_modules` and `package-lock.json` can remain; npm will reconcile them. Your prior saved drafts remain readable via the old localStorage key until new drafts are saved.

---

## Internal iteration: Wave 5 feature update

**Note:** "Wave 5" here names a proposed VeilForge development milestone, **not an official fifth wave** of the three-wave Midnight Buildathon.

This version retains the existing dark-purple Next.js dashboard and adds a **Wave 5 Tools** entry to the sidebar. Features implemented in source:

| Feature | What actually works | Boundaries |
|---|---|---|
| Privacy-safe risk intelligence | Deterministic local concentration, drift, historical volatility assessment | Reports are educational; no prediction or trade execution |
| Opt-in AI explanations | Sends only five categorical risk values to `/api/recommendations` | Requires `OPENAI_API_KEY`; external provider receives summary and request metadata |
| Encrypted collaboration | AES-GCM/PBKDF2 encrypted review request/response files, matching review IDs, tamper/wrong-passphrase rejection | File exchange, not live collaboration; reviewer identity is self-declared; passphrase shared separately |
| Cross-chain portfolio viewer | Reads public native ETH balances on Ethereum, Base, Arbitrum via server-side JSON-RPC | Public addresses only, not Midnight shielded assets; RPCs may rate-limit or fail; no tokens/bridges/transactions |
| Automated drift watch | Recalculates suggested rebalance actions on changes and every 60 seconds with an open browser tab; CSV export | No background jobs, no trade execution, no wallet custody |
| Enhanced Compact policy source | New `contracts/allocation-policy.compact` evaluates a complete eight-slot self-declared allocation and a public cap | Compilation, proof generation, deployment and wallet connectivity are NOT yet verified or provided |

### Update an existing installation

Back up/commit your changes and merge the package's `indexforge/frontend` and `indexforge/contracts` directories over your existing directories. **Do not** create a second nested frontend. If your project has already migrated from IndexForge to VeilForge, do not re-run the old one-time migration script. In Git Bash:

```bash
cd indexforge/frontend
npm install
npm run dev
```

Open http://localhost:3000 and use **Wave 5 Tools** in the sidebar. The package uses the previous frontend dependencies plus the libraries already declared in `package.json`. If you need a new environment file, run `cp .env.example .env.local`, but do not overwrite one containing your keys.

Run `npm run typecheck`, `npm test`, and `npm run build` in your machine after installation. Automated Node-level smoke checks for the Wave 5 privacy utility, review handoff and CSV generation passed in the preparation environment, but a complete Next.js build, live RPC check, and Compact compilation were not available there. These remain required verification steps.

### Environment and privacy

- `OPENAI_API_KEY`: optional, server-only. Opt in separately before sending categorical risk metrics to OpenAI.
- `COINGECKO_DEMO_API_KEY`: optional for market data.
- `ETHEREUM_RPC_URL`, `BASE_RPC_URL`, `ARBITRUM_RPC_URL`: optional trusted server-side read-only RPC endpoints. Defaults are public best-effort endpoints; a failure is reported as unavailable.
- Encrypted collaboration files are created and read in-browser. Sharing the passphrase gives the recipient access to the entire exported portfolio snapshot. There is no cryptographic verification of reviewer identity or granular authorization enforcement.
- Do not store real credentials, secrets, or wallet recovery phrases in this tool. This project has not been security-audited.

### Relevant files

- `frontend/src/components/wave5-tools.tsx` — new navigable tools, no visual redesign
- `frontend/src/lib/collaboration.ts` — encrypted file-based reviewer exchange
- `frontend/src/lib/wave5.ts` — local risk intelligence and plan export
- `frontend/src/app/api/recommendations/route.ts` — sanitized, opt-in AI risk narrative
- `frontend/src/app/api/chains/route.ts` — public, read-only chain balance RPC adapter
- `frontend/tests/wave5.test.ts` — privacy and analytics unit tests
- `contracts/allocation-policy.compact` — next-step research contract, not compile-verified

Live multi-user synchronization, institutional permissions, cross-chain trading, and actual Midnight proof transactions remain separate engineering milestones.
