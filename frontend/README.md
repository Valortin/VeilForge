# IndexForge AI

**An explainable crypto index builder and research workspace.**

IndexForge AI turns natural-language investment ideas into transparent portfolio rules, constructs deterministic asset weights, simulates returns using observed daily prices, compares with SoSoValue indexes, and generates manual rebalancing plans. This repository contains the **Next.js frontend** and built-in server-side API adapters.

> Research only. IndexForge AI does not place orders, hold funds, issue tokens or guarantee investment returns. SoDEX and ValueChain integration are future work, **not implemented** in this release.

## What works in this release

- Responsive dark-themed desktop and mobile workspace.
- Index builder with natural-language prompt parsing (OpenAI powered if configured; clearly labeled deterministic rules fallback otherwise).
- Configurable starter universes and manually selected assets.
- Equal-weight, market-cap and capped-market-cap portfolio construction with input validation.
- Backtesting using actual SoSoValue daily prices or user-imported CSV historical data.
- Annualized historical volatility, drawdown, cumulative return and 7/30/60/90-day rebalance schedules.
- SSI benchmark ticker list, historical closes and reported constituents (requires SoSoValue API access).
- Manual allocation drift detection and trade-*suggestion* export. **No execution.**
- Browser-local saved indexes, JSON export and CSV reports.
- Clear missing-data and API-error states instead of invented market values.

## Quick start

You can copy the entire `frontend/` folder into your existing `indexforge/frontend` directory, or clone the repository:

```bash
cd indexforge/frontend
npm install
cp .env.example .env.local
npm run dev
```

Windows PowerShell alternative to `cp`:

```powershell
Copy-Item .env.example .env.local
```

Open http://localhost:3000.

The **Data Center** lets you import actual market snapshots and historical price CSV files even without API keys. Download the blank templates there. With a valid SoSoValue key the application requests live snapshots via its own server routes.

### Environment variables (`frontend/.env.local`)

```dotenv
SOSOVALUE_API_KEY=your_sosovalue_key
OPENAI_API_KEY=your_optional_openai_key
OPENAI_MODEL=gpt-4o-mini
```

Keys must remain **server-side**. Never add `NEXT_PUBLIC_` to the secret names and never commit `.env.local`. Restart the development server after editing environment variables.

SoSoValue API: https://sosovalue.com/developer/docs

## Directory layout

```text
indexforge/
├── README.md
└── frontend/
    ├── src/app/page.tsx                # Main workspace
    ├── src/app/globals.css             # Layout + responsive theme
    ├── src/app/api/status/route.ts     # Integration status
    ├── src/app/api/market/route.ts     # SoSoValue currency snapshots
    ├── src/app/api/history/route.ts    # SoSoValue currency daily klines
    ├── src/app/api/indices/route.ts    # SSI tickers, holdings and klines
    ├── src/app/api/interpret/route.ts  # OpenAI prompt -> index specification
    ├── src/components/                 # Functional application UI
    ├── src/lib/engine.ts               # Deterministic index/backtest logic
    ├── src/lib/imports.ts              # CSV input and export
    ├── src/lib/interpret.ts            # Key-free transparent parser
    ├── src/lib/sosovalue.ts            # Authenticated server-only fetch
    ├── tests/                          # Portfolio and import unit tests
    └── .env.example
```

## Real data connections

Official SoSoValue v1 endpoints accessed server-side:

- `GET /currencies`
- `GET /currencies/{currency_id}/market-snapshot`
- `GET /currencies/{currency_id}/klines?interval=1d&limit=90`
- `GET /indices`
- `GET /indices/{index_ticker}/constituents`
- `GET /indices/{index_ticker}/klines?interval=1d&limit=90`

The API key goes in `x-soso-api-key`, not client JavaScript. Historical daily candles are generally limited to the most recent **three months**. Some instruments/tickers may not be returned; the UI displays provider warnings. Snapshot calls are cached for 60 seconds and historical data for five minutes.

## CSV import formats

Market snapshot CSV (upload first):

```csv
symbol,name,price,marketCap,volume24h
```

Daily history CSV (after selecting a market source):

```csv
date,symbol,close
```

Market-cap weighting requires positive market capitalization values; equal-weight does not. Backtesting requires at least **seven overlapping daily dates** across the selected assets. No synthetic prices are bundled or presented as live data.

## How the calculations work

**Weights:** equal weight `1/N`, market cap `cap / sum(cap)` or capped market cap (redistribution until all individual weights satisfy the selected cap).

**Backtest:** buy current index constituents at the first common historical closing prices, hold constant units, rebalance at the specified interval, subtract turnover-based basis-point fees, then calculate daily portfolio values. Metrics are derived from observed price points.

**Limitations:** choosing today's constituents for a backtest introduces survivorship/selection bias. Daily closes are not guaranteed execution prices. The tool does not model taxes, slippage beyond user-selected fees, corporate actions, price-feed revisions or liquidity constraints. Results are research illustrations, not investment advice.

## Commands

```bash
npm run dev
npm run build
npm run start
npm run typecheck
npm test
```

## Security and deployment

- `OPENAI_API_KEY` and `SOSOVALUE_API_KEY` live only on the server.
- Client applications receive normalized data, not API credentials.
- Data imports are validated and errors are visible.
- Saved indexes are currently in **localStorage**, not synced across devices.
- Before a public production launch, add authentication, per-user quotas/rate limiting to protect metered upstream APIs, persistent storage (e.g. Supabase) and monitoring.
- SoDEX/ValueChain trading is not included; do not represent this project as an executable financial product.

## Buildathon

Created for the SoSoValue WaveHack concept: AI-assisted, transparent on-chain finance research with actionable portfolio analysis. This version emphasizes a working core and accurate data handling before extending to on-chain integrations.

## Official references

- https://sosovalue.com/developer/docs
- https://sosovalue.com/developer/data/currency
- https://sosovalue.com/developer/data/index

## Status

**Source-code deliverable** — dependencies and API credentials must be installed locally for a running deployment. Browser-local persistence and CSV-based research are implemented; Supabase accounts, FastAPI analytics, SoDEX execution and ValueChain features remain on the roadmap.
