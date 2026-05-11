// Cox Automotive Mock Backend
// ----------------------------
// Express app that:
//   1. Loads the consolidated OpenAPI 3.1 spec.
//   2. Mounts curated CRUD handlers for ~30 popular endpoints (real state).
//   3. Registers a generic schema-sampler handler for every other OpenAPI op,
//      so all 159 endpoints respond with plausible data.
//   4. Serves interactive Swagger UI at GET /docs.
//   5. Serves the raw spec at GET /openapi.yaml and GET /openapi.json.
//   6. Issues realistic-looking OAuth tokens at /oauth2/token.oauth2.
//
// Deployed on Render with `render.yaml`.

const express = require('express');
const cors = require('cors');
const morgan = require('morgan');
const yaml = require('js-yaml');
const swaggerUi = require('swagger-ui-express');
const path = require('path');
const fs = require('fs');

const { seedAll, stores } = require('./src/data');
const { tokenHandler, introspectHandler, authMiddleware } = require('./src/auth');
const { sample, pickResponseSchema } = require('./src/lib/sampler');

const registerManheim = require('./src/handlers/manheim');
const registerVinSolutions = require('./src/handlers/vinsolutions');
const registerBridge = require('./src/handlers/bridge');
const registerKbb = require('./src/handlers/kbb');
const registerMisc = require('./src/handlers/misc');

// ---------------------------------------------------------------------------
// Load + seed
// ---------------------------------------------------------------------------
const SPEC_PATH = path.join(__dirname, 'openapi.yaml');
const SPEC_TEXT = fs.readFileSync(SPEC_PATH, 'utf8');
const spec = yaml.load(SPEC_TEXT);

seedAll();

// ---------------------------------------------------------------------------
// App setup
// ---------------------------------------------------------------------------
const app = express();
app.set('etag', false);
app.use(cors());
app.use(morgan('tiny'));
app.use(express.json({ limit: '4mb' }));
app.use(express.urlencoded({ extended: true, limit: '4mb' }));
// Accept XML (ADF leads) and audio uploads as raw text.
app.use(express.text({ type: ['application/xml', 'text/xml'], limit: '2mb' }));
app.use(authMiddleware);

// ---------------------------------------------------------------------------
// Documentation + spec routes
// ---------------------------------------------------------------------------
app.get('/healthz', (_req, res) => res.json({ status: 'ok', uptime: process.uptime() }));

app.get('/openapi.yaml', (_req, res) => res.set('Content-Type', 'text/yaml').send(SPEC_TEXT));
app.get('/openapi.json', (_req, res) => res.json(spec));

app.use('/docs', swaggerUi.serve, swaggerUi.setup(spec, {
  customSiteTitle: 'Cox Automotive Mock API',
  swaggerOptions: { docExpansion: 'none', filter: true, tryItOutEnabled: true },
}));

app.get('/', (_req, res) => {
  res.type('html').send(`
    <!doctype html>
    <html><head><meta charset="utf-8"><title>Cox Automotive Mock API</title>
    <style>
      body{font-family:system-ui,Segoe UI,Inter,Arial,sans-serif;max-width:760px;margin:48px auto;padding:0 16px;color:#1f2937;line-height:1.55}
      a{color:#2563eb}
      h1{margin-bottom:0}
      code{background:#f3f4f6;padding:2px 6px;border-radius:4px;font-size:.92em}
      .pill{display:inline-block;background:#eef2ff;color:#3730a3;border-radius:99px;padding:2px 10px;font-size:.85em;margin-right:6px}
      ul{padding-left:1.2em}
    </style></head>
    <body>
      <h1>Cox Automotive Mock API</h1>
      <p style="color:#6b7280;margin-top:4px">Simulated backend for the consolidated Cox Automotive OpenAPI surface — covers <b>Manheim</b>, <b>Cox Bridge / Deal API</b>, <b>KBB</b>, <b>vAuto</b>, <b>Dealer.com</b>, <b>Dealertrack</b>, <b>VinSolutions Connect CRM</b>, and <b>Xtime</b>.</p>

      <p>
        <span class="pill">${Object.keys(spec.paths || {}).length} paths</span>
        <span class="pill">in-memory state</span>
        <span class="pill">wide-open auth</span>
      </p>

      <h3>Try it</h3>
      <ul>
        <li><a href="/docs">Interactive Swagger UI</a></li>
        <li><a href="/openapi.yaml">openapi.yaml</a> · <a href="/openapi.json">openapi.json</a></li>
        <li><a href="/healthz">/healthz</a></li>
      </ul>

      <h3>Examples</h3>
      <ul>
        <li><code>GET /locations</code> — Manheim auction locations</li>
        <li><code>GET /units/mine</code> — your seeded inventory units</li>
        <li><code>GET /valuations/vin/1HGCV1F30JA000001</code> — MMR valuation (any VIN works)</li>
        <li><code>GET /vinsolutions/contacts</code> — Connect CRM contacts</li>
        <li><code>GET /vinsolutions/leads?status=NEW</code> — new leads</li>
        <li><code>GET /bridge/deals</code> — Deal API records</li>
        <li><code>GET /xtime/service-catalog</code> — service operations</li>
      </ul>

      <p style="color:#6b7280;font-size:.92em;margin-top:32px">
        Auth: <code>POST /oauth2/token.oauth2</code> returns a bearer token, but no endpoint actually validates it — this is a demo backend. State resets when the instance restarts.
      </p>
    </body></html>
  `);
});

// ---------------------------------------------------------------------------
// OAuth endpoints (shared by all product families)
// ---------------------------------------------------------------------------
app.post('/oauth2/token.oauth2', tokenHandler);
app.post('/oauth2/introspect.oauth2', introspectHandler);

// ---------------------------------------------------------------------------
// Curated handlers (real state)
// ---------------------------------------------------------------------------
registerManheim(app);
registerVinSolutions(app);
registerBridge(app);
registerKbb(app);
registerMisc(app);

// ---------------------------------------------------------------------------
// Generic handlers for every OpenAPI op not already registered.
// Express doesn't expose a "is this path registered?" check cheaply, so we
// keep our own set of "curated path keys" and skip those during auto-mount.
// ---------------------------------------------------------------------------
function openapiPathToExpress(p) {
  return p.replace(/\{([^}]+)\}/g, ':$1');
}

function collectRegisteredKeys(stack, prefix = '') {
  const out = new Set();
  for (const layer of stack || []) {
    if (layer.route && layer.route.path) {
      const methods = Object.keys(layer.route.methods);
      for (const m of methods) out.add(`${m.toUpperCase()} ${prefix}${layer.route.path}`);
    } else if (layer.handle && layer.handle.stack) {
      // Sub-routers — ignored, we don't use any.
    }
  }
  return out;
}

const registered = collectRegisteredKeys(app._router.stack);

let mountedCount = 0;
for (const [openapiPath, item] of Object.entries(spec.paths || {})) {
  const expressPath = openapiPathToExpress(openapiPath);
  for (const method of ['get', 'post', 'put', 'patch', 'delete']) {
    if (!item[method]) continue;
    const key = `${method.toUpperCase()} ${expressPath}`;
    if (registered.has(key)) continue;
    const operation = item[method];

    app[method](expressPath, (req, res) => {
      const { status, schema } = pickResponseSchema(operation);
      if (status === 204) return res.status(204).end();
      if (!schema) {
        // Echo request body on POST/PUT/PATCH so the demo feels alive.
        if (['post', 'put', 'patch'].includes(method) && req.body && Object.keys(req.body).length) {
          return res.status(status).json({ ...req.body, _generated: true });
        }
        return res.status(status).json({ ok: true });
      }
      const body = sample(schema, spec);
      res.status(status).json(body);
    });
    mountedCount++;
  }
}

// ---------------------------------------------------------------------------
// 404 + error handlers
// ---------------------------------------------------------------------------
app.use((req, res) => {
  res.status(404).json({ status: 404, code: 'NOT_FOUND', message: `No route for ${req.method} ${req.path}` });
});

app.use((err, _req, res, _next) => {
  console.error(err);
  res.status(500).json({ status: 500, code: 'INTERNAL', message: err.message || 'Internal server error.' });
});

// ---------------------------------------------------------------------------
// Listen
// ---------------------------------------------------------------------------
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`Cox Automotive Mock API listening on :${PORT}`);
  const total = Object.values(spec.paths || {}).reduce(
    (acc, item) => acc + ['get', 'post', 'put', 'patch', 'delete'].filter((m) => item[m]).length,
    0,
  );
  console.log(`  • Paths in spec: ${Object.keys(spec.paths || {}).length}`);
  console.log(`  • Operations:    ${total}`);
  console.log(`  • Curated:       ${total - mountedCount}`);
  console.log(`  • Auto-mocked:   ${mountedCount}`);
  console.log(`  • Seed counts:   ${Object.entries(stores).map(([k, v]) => `${k}=${v.size}`).join(', ')}`);
  console.log(`  • Docs:          /docs`);
});
