# Cox Automotive Mock API

A Node.js + Express backend that simulates the consolidated Cox Automotive
OpenAPI surface — covering **Manheim**, **Cox Bridge / Deal API**,
**Kelley Blue Book**, **vAuto**, **Dealer.com**, **Dealertrack**,
**VinSolutions Connect CRM**, and **Xtime**.

Designed for client-side demos and prototypes against the Cox Automotive
endpoint shapes without needing partner credentials.

## What's inside

- `server.js` — Express app. Loads `openapi.yaml`, mounts Swagger UI at
  `/docs`, and registers an HTTP handler for every operation in the spec
  (~159 endpoints).
- `src/data.js` — In-memory stores + seed generators (faker-driven, deterministic).
- `src/auth.js` — Mock OAuth 2.0 token + introspection endpoints. Demo runs
  *wide open* — `/oauth2/token.oauth2` returns a token but no route validates it.
- `src/handlers/*.js` — Curated CRUD handlers for ~30 popular endpoints that
  read/write the in-memory stores so POST/PATCH/DELETE actually mutate state.
- `src/lib/sampler.js` — Generic fallback: walks the response schema for any
  operation that doesn't have a curated handler and returns a plausible sample
  matching the schema (handles `$ref`, `allOf`, `oneOf`, enums, formats).
- `openapi.yaml` — The consolidated OpenAPI 3.1 spec the server is built from.
- `render.yaml` — Render Blueprint for one-click deploy.

## Run locally

Requires Node 18+.

```bash
npm install
npm start
# → Cox Automotive Mock API listening on :3000
```

Then open <http://localhost:3000/docs> for the interactive Swagger UI.

## Try some endpoints

```bash
# Token (returned but not required on subsequent calls — wide-open demo)
curl -s -X POST http://localhost:3000/oauth2/token.oauth2 \
  -H 'content-type: application/x-www-form-urlencoded' \
  -d 'grant_type=client_credentials&scope=openid profile'

# Manheim
curl -s http://localhost:3000/locations | jq
curl -s http://localhost:3000/units/mine | jq
curl -s http://localhost:3000/valuations/vin/1HGCV1F30JA000001 | jq
curl -s http://localhost:3000/orders/purchases/customer/5000001 | jq

# Cox Bridge — Deal API (real CRUD)
curl -s http://localhost:3000/bridge/deals | jq
curl -s -X POST http://localhost:3000/bridge/deals \
  -H 'content-type: application/json' \
  -d '{"dealerId":"DLR-001","status":"DRAFT","pricing":{"sellingPrice":32500,"termMonths":60,"apr":6.49}}' | jq

# VinSolutions Connect CRM
curl -s http://localhost:3000/vinsolutions/organizations | jq
curl -s "http://localhost:3000/vinsolutions/contacts?status=ACTIVE" | jq
curl -s "http://localhost:3000/vinsolutions/leads?status=NEW" | jq
curl -s -X POST http://localhost:3000/vinsolutions/leads \
  -H 'content-type: application/json' \
  -d '{"organizationId":"vs-org-1","source":"AutoTrader","leadType":"SALES","contact":{"firstName":"Alex","lastName":"Demo","email":"alex@example.com"}}' | jq

# KBB
curl -s 'http://localhost:3000/v1/vehicle/makeModelYear?year=2024&state=NEW' | jq
curl -s 'http://localhost:3000/v1/pricing/default/new?vehicleIds=12345&zipcode=30301' | jq

# Dealertrack
curl -s http://localhost:3000/dealertrack/lenders | jq

# Xtime
curl -s http://localhost:3000/xtime/service-catalog | jq
```

## Deploy to Render

This repo ships with a `render.yaml` Blueprint. Two paths:

### Option A — Render Blueprint (one click)
1. Push this folder to a new GitHub/GitLab repo.
2. In Render, click **New +** → **Blueprint**, point it at the repo.
3. Render reads `render.yaml`, creates a free Web Service, runs `npm install`,
   then `npm start`. Health check at `/healthz`.

### Option B — Manual Web Service
1. **New +** → **Web Service** → connect repo.
2. Runtime: **Node**. Build command: `npm install`. Start command: `npm start`.
3. Add env var `NODE_VERSION=20` (optional).
4. Health check path: `/healthz`.

Render's free tier sleeps after 15 minutes of inactivity. The first request
after sleep takes ~30 seconds. Because state is in-memory, all data resets
when the instance wakes up.

## How endpoints work

Every operation defined in `openapi.yaml` responds with something:

- **Curated handlers** (in `src/handlers/`) cover the most common endpoints
  per product family. These read/write the in-memory `stores`, so a `POST`
  followed by a `GET` returns the data you just created.
- **Auto-mocked handlers** cover everything else. For each operation, the
  server picks the first 2xx response and samples a value from its schema
  (using `$ref`, `allOf`, enum, format hints). POST/PATCH operations without
  a curated handler echo the request body back.

The split is logged on startup:

```
Cox Automotive Mock API listening on :3000
  • Paths in spec: 130
  • Operations:    159
  • Curated:       ~75
  • Auto-mocked:   ~84
```

## Customizing

- **Add or change seed data**: edit `src/data.js`.
- **Add a curated handler**: drop a new module in `src/handlers/` and
  register it from `server.js`. Curated handlers always win over the
  auto-mock because they're registered first.
- **Change auth behavior**: edit `src/auth.js` — the `authMiddleware` is
  applied globally and is currently a no-op.
- **Reset state**: restart the server (or hit `/healthz` after a deploy).

## Caveats

- The spec is the contract; the mock is a stand-in. Real Cox Automotive
  APIs validate input strictly and return product-specific error codes —
  the mock is permissive.
- Manheim endpoints are based on the public `developer.manheim.com`
  documentation. Cox Bridge, vAuto, Dealer.com, Dealertrack, VinSolutions,
  and Xtime paths are partner-gated and the shapes here are illustrative.
- Don't use for production traffic. This is a demo backend.
