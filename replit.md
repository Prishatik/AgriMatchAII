# AgriMatch AI Workspace

## Overview

AgriMatch AI is an Agentic Decision Engine for agriculture. It helps small-scale farmers know their true net profit before they sell, by calculating hidden costs (transport, silo fees) across multiple retailers and providing AI-powered cognitive reasoning for selling decisions.

## Stack

- **Monorepo tool**: pnpm workspaces
- **Node.js version**: 24
- **Package manager**: pnpm
- **TypeScript version**: 5.9
- **API framework**: Express 5
- **Database**: PostgreSQL + Drizzle ORM
- **Validation**: Zod (`zod/v4`), `drizzle-zod`
- **API codegen**: Orval (from OpenAPI spec)
- **Build**: esbuild (CJS bundle)
- **Frontend**: React + Vite, Tailwind CSS, Framer Motion
- **AI**: OpenAI GPT-5.2 via Replit AI Integrations (no user API key needed)

## Structure

```text
artifacts-monorepo/
├── artifacts/
│   ├── api-server/         # Express API server
│   └── agrimatch/          # React + Vite frontend (AgriMatch AI dashboard)
├── lib/
│   ├── api-spec/           # OpenAPI spec + Orval codegen config
│   ├── api-client-react/   # Generated React Query hooks
│   ├── api-zod/            # Generated Zod schemas from OpenAPI
│   ├── db/                 # Drizzle ORM schema + DB connection
│   └── integrations-openai-ai-server/  # OpenAI AI integration (server-side)
├── scripts/
├── pnpm-workspace.yaml
├── tsconfig.base.json
├── tsconfig.json
└── package.json
```

## Features

### True-Profit Calculator
- Farmer selects crop type (Wheat, Corn, Soybeans, Rice, Cotton)
- Enters quantity in bushels and fuel cost per mile
- System fetches live commodity price (from `/api/agrimatch/commodity-price`)
- Calculates net revenue across 3 local retailers using:
  `Net Revenue = (Market Price + Premium) - (Distance × Fuel Cost) - Silo Fees`

### Retailer Audit Table
- Shows 3 retailers: GrainCo Central, FarmersFirst Co-op, AgriMarket Express
- Displays profitability score (0-100) with animated gauge visual
- Highlights best retailer with green border
- Shows alerts for weather/regional issues

### AI Advisor
- Powered by OpenAI GPT-5.2 via Replit AI Integrations
- Streams cognitive reasoning via SSE
- Explains "why" behind the recommendation (not just numbers)
- Includes hidden cost analysis and specific dollar advantage

## API Endpoints

- `GET /api/agrimatch/commodity-price?crop=<crop>` — live commodity price data
- `POST /api/agrimatch/calculate` — profitability calculation for all retailers
- `POST /api/agrimatch/ai-advice` — SSE streaming AI advisor recommendation

## Key Files

- `artifacts/agrimatch/src/pages/Dashboard.tsx` — main dashboard UI
- `artifacts/agrimatch/src/components/ScoreGauge.tsx` — animated 0-100 score dial
- `artifacts/agrimatch/src/components/AiAdvicePanel.tsx` — streaming AI advice display
- `artifacts/agrimatch/src/hooks/use-ai-advice.ts` — SSE streaming hook
- `artifacts/api-server/src/routes/agrimatch.ts` — backend business logic
- `lib/api-spec/openapi.yaml` — OpenAPI contract
- `lib/db/src/schema/` — conversations and messages tables

## Environment Variables

- `DATABASE_URL`, `PGHOST`, `PGPORT`, `PGUSER`, `PGPASSWORD`, `PGDATABASE` — auto-provisioned
- `AI_INTEGRATIONS_OPENAI_BASE_URL`, `AI_INTEGRATIONS_OPENAI_API_KEY` — auto-provisioned by Replit AI Integrations
