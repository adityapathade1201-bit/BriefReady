# BriefReady Deployment Guide

## Prerequisites

- Node.js `26.x` (matching `engines.node` in `package.json`)
- A Google Gemini API key (`GEMINI_API_KEY`)
- Git, GitHub account, and Vercel account

## Local Reproducible Setup

```bash
npm ci
cp .env.example .env.local
# Set GEMINI_API_KEY in .env.local
npm run build
npm run start
```

## Vercel Production Deployment

- **Framework Preset:** Next.js
- **Build Command:** `npm run build`
- **Install Command:** `npm ci`
- **Node.js Runtime:** `26.x`
- **Function Timeout:** `maxDuration = 30` configured on `src/app/api/analyze/route.ts` and `src/app/api/clarify/route.ts`.

### Required Environment Variables (Vercel Project Settings)

Configure these in **Vercel Project Settings -> Environment Variables** (Production & Preview):

| Variable | Value / Notes |
| --- | --- |
| `GEMINI_API_KEY` | Secret Gemini API key (never prefixed with `NEXT_PUBLIC_`) |
| `GEMINI_MODEL` | `gemini-3.5-flash-lite` |
| `MAX_INPUT_CHARACTERS` | `10000` |
| `AI_REQUEST_TIMEOUT_MS` | `30000` |
| `UPSTASH_REDIS_REST_URL` | Optional Upstash Redis REST URL for distributed rate limiting |
| `UPSTASH_REDIS_REST_TOKEN` | Optional Upstash Redis REST token (secret) |

## Verification After Deploy

1. `GET https://<your-domain>/api/health` returns `200` with `"aiConfigured": true`.
2. `/` and `/workspace` load without authentication in an incognito browser.
3. Run a live analysis and clarification check on `/workspace`.
