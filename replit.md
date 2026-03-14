# AgriMatch AI — Ontario Agricultural Profitability Engine

## Overview
Full-stack agricultural decision tool for Ontario farmers. Enter crop, quantity, and costs to see true net profit across 16 Canadian buyers (12 Ontario + 4 national export hubs). Features: Leaflet map, live Yahoo Finance prices for 8 crops, Open-Meteo weather, GPT-5.2 AI advice, streaming AI Market Intelligence, What-If Profit Planner, and 5-page multi-tab app.

## Architecture

### Artifacts
- `artifacts/agrimatch` — React + Vite frontend (path: `/`)
- `artifacts/api-server` — Express backend API (path: `/api`)

### Libraries
- `lib/api-spec` — OpenAPI spec (source of truth) + Orval codegen
- `lib/api-client-react` — Generated React Query hooks + TypeScript types
- `lib/api-zod` — Generated Zod validators for Express routes
- `lib/db` — Drizzle ORM schema + PostgreSQL client
- `lib/integrations-openai-ai-server` — OpenAI client via Replit AI Integrations

## Backend: api-server

### Key File
`artifacts/api-server/src/routes/agrimatch.ts`

### Endpoints
| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/agrimatch/commodity-price?crop=wheat` | Real price from Yahoo Finance (ZW=F, ZC=F, ZS=F, ZR=F, CT=F) |
| GET | `/api/agrimatch/ontario-cities` | 12 Ontario cities with live Open-Meteo weather |
| POST | `/api/agrimatch/calculate` | Profitability scores per city (requires crop, quantity, marketPrice, fuelCostPerMile) |
| POST | `/api/agrimatch/ai-advice` | SSE streaming GPT-5.2 AI advice |

### External APIs
- **Yahoo Finance (yahoo-finance2 v3)**: Real commodity futures prices; grain futures are in cents/bushel so divide by 100
- **Open-Meteo**: Free weather API, no key needed, fetched per city on each request
- **OpenAI via Replit AI Integrations**: Model `gpt-5.2`, max 8192 tokens, SSE streaming

### Ontario Cities
12 cities seeded: Toronto, Ottawa, Hamilton, London, Kitchener, Windsor, Barrie, Guelph, Kingston, Sudbury, Thunder Bay, Peterborough. Farm reference is Guelph.

### Profitability Score Formula
- Net Revenue = (marketPrice + premium - transportPerBushel - siloFeePerBushel) × quantity
- Score scaled 0-100; penalty -12 for travel alerts, -5 for wait time > 2hrs
- Labels: Excellent (81-100), Good (61-80), Fair (41-60), Poor (0-40)

## Frontend: agrimatch

### Key Components
- `src/pages/Dashboard.tsx` — 3-column layout: sidebar | map | city panel
- `src/components/OntarioMap.tsx` — react-leaflet map, CircleMarkers per city
- `src/components/CityDetailPanel.tsx` — slides in from right on city click
- `src/components/ScoreGauge.tsx` — 0-100 arc gauge with framer-motion
- `src/components/AiAdvicePanel.tsx` — SSE streaming AI advice display
- `src/hooks/use-ai-advice.ts` — SSE streaming hook (fetch + ReadableStream)

### Map Details
- react-leaflet MapContainer center [45.5, -79.5], zoom 6
- CartoDB Positron tile layer
- CircleMarker color: green (score≥75), amber (≥50), red (<50)
- Markers sized by population (8-16px radius)
- Travel alert markers animate with CSS keyframe pulse

### Vite Config
Deduplication: `["react", "react-dom", "react-leaflet", "leaflet"]` — critical for preventing duplicate React instances with Leaflet

### Theme
Deep forest green: `--primary: 142 71% 28%` in light mode, `142 61% 42%` in dark mode. Fonts: Outfit (display), DM Sans (body).

## Database
PostgreSQL via `DATABASE_URL`. Drizzle ORM. Tables: `conversations`, `messages` (for OpenAI chat history — not primary feature).

## Running
- Frontend: `pnpm --filter @workspace/agrimatch run dev`
- Backend: `pnpm --filter @workspace/api-server run dev`
- Both configured as workflows and always running

## Codegen
After editing `lib/api-spec/openapi.yaml`, run: `pnpm --filter @workspace/api-spec run codegen`
