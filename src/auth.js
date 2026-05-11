// Mock OAuth 2.0 token + introspection endpoints. Demo configuration is
// "wide open" — protected routes do NOT validate the bearer token, but the
// token endpoint returns a realistic-looking response so that clients which
// hit /oauth2/token.oauth2 first will keep working unchanged.

const { faker } = require('@faker-js/faker');

const ISSUED_TOKENS = new Map(); // token -> { scope, client_id, exp }

function randomToken() {
  return faker.string.alphanumeric({ length: 32 });
}

function tokenHandler(req, res) {
  const body = req.body || {};
  const grant = body.grant_type || 'client_credentials';
  const scope = body.scope || 'openid profile';

  // Try to extract clientId from Basic auth header for realism.
  let clientId = 'mock-client';
  const authHeader = req.headers['authorization'] || '';
  if (authHeader.startsWith('Basic ')) {
    try {
      const decoded = Buffer.from(authHeader.slice(6), 'base64').toString('utf8');
      clientId = decoded.split(':')[0] || 'mock-client';
    } catch (_) {}
  }

  const access_token = randomToken();
  const expires_in = 3600;
  ISSUED_TOKENS.set(access_token, {
    scope,
    client_id: clientId,
    grant_type: grant,
    exp: Math.floor(Date.now() / 1000) + expires_in,
  });

  res.status(200).json({
    access_token,
    token_type: 'bearer',
    expires_in,
    scope,
  });
}

function introspectHandler(req, res) {
  const token = (req.body && req.body.token) || '';
  const meta = ISSUED_TOKENS.get(token);
  if (!meta) {
    return res.status(200).json({ active: false });
  }
  res.status(200).json({
    active: true,
    scope: meta.scope,
    client_id: meta.client_id,
    exp: meta.exp,
    iss: 'https://api.manheim.com',
    sub: `mock:${meta.client_id}`,
    manheim_token_type: 'dual',
    grant_type: meta.grant_type,
  });
}

// Permissive middleware — accepts no-token, any-bearer, or anything else.
// Logs what it saw for the request id.
function authMiddleware(_req, _res, next) { next(); }

module.exports = { tokenHandler, introspectHandler, authMiddleware };
