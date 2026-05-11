// Walks an OpenAPI 3.1 / JSON-Schema fragment and returns a plausible sample
// value. Handles $ref, allOf/oneOf/anyOf, enum, format, type unions, and
// nested objects/arrays. Used as the fallback handler for endpoints that
// don't have a curated handler in src/handlers/*.
//
// Intentionally tolerant — if it can't figure out a schema, it returns null.

const { faker } = require('@faker-js/faker');

// Seed faker so example output is stable between requests during a session.
faker.seed(20260511);

const MAX_DEPTH = 8;
const MAX_ARRAY = 3;

function resolveRef(ref, spec) {
  // "#/components/schemas/Foo" -> spec.components.schemas.Foo
  if (!ref.startsWith('#/')) return null;
  const parts = ref.slice(2).split('/');
  let cur = spec;
  for (const p of parts) {
    if (cur == null) return null;
    cur = cur[p];
  }
  return cur || null;
}

function sampleString(schema) {
  if (schema.example !== undefined) return schema.example;
  if (schema.default !== undefined) return schema.default;
  if (Array.isArray(schema.enum) && schema.enum.length) return schema.enum[0];

  switch (schema.format) {
    case 'date-time': return faker.date.recent().toISOString();
    case 'date': return faker.date.recent().toISOString().slice(0, 10);
    case 'email': return faker.internet.email();
    case 'uri':
    case 'url': return faker.internet.url();
    case 'uuid': return faker.string.uuid();
    case 'password': return '••••••';
    case 'binary': return '<binary>';
  }
  if (schema.pattern && /VIN|17/.test(String(schema.pattern))) {
    return faker.vehicle.vin();
  }
  if (typeof schema.minLength === 'number' || typeof schema.maxLength === 'number') {
    const len = Math.max(schema.minLength || 1, Math.min(schema.maxLength || 8, 8));
    return faker.string.alpha(len);
  }
  return faker.lorem.word();
}

function sampleNumber(schema, isInt) {
  if (schema.example !== undefined) return schema.example;
  if (schema.default !== undefined) return schema.default;
  if (Array.isArray(schema.enum) && schema.enum.length) return schema.enum[0];
  const min = schema.minimum ?? (isInt ? 1 : 0.1);
  const max = schema.maximum ?? (isInt ? 1000 : 9999.99);
  return isInt
    ? faker.number.int({ min: Math.ceil(min), max: Math.floor(max) })
    : Number(faker.number.float({ min, max, fractionDigits: 2 }));
}

function sample(schema, spec, depth = 0, seen = new WeakSet()) {
  if (!schema || typeof schema !== 'object') return null;
  if (depth > MAX_DEPTH) return null;

  // $ref
  if (schema.$ref) {
    const resolved = resolveRef(schema.$ref, spec);
    if (!resolved) return null;
    if (seen.has(resolved)) return null;
    seen.add(resolved);
    return sample(resolved, spec, depth + 1, seen);
  }

  // allOf — merge
  if (Array.isArray(schema.allOf) && schema.allOf.length) {
    let merged = {};
    for (const part of schema.allOf) {
      const piece = sample(part, spec, depth + 1, seen);
      if (piece && typeof piece === 'object' && !Array.isArray(piece)) {
        merged = { ...merged, ...piece };
      } else if (piece != null) {
        return piece;
      }
    }
    return merged;
  }

  // oneOf / anyOf — pick the first
  if (Array.isArray(schema.oneOf) && schema.oneOf.length) {
    return sample(schema.oneOf[0], spec, depth + 1, seen);
  }
  if (Array.isArray(schema.anyOf) && schema.anyOf.length) {
    return sample(schema.anyOf[0], spec, depth + 1, seen);
  }

  if (schema.example !== undefined) return schema.example;
  if (Array.isArray(schema.enum) && schema.enum.length) return schema.enum[0];

  let type = schema.type;
  if (Array.isArray(type)) type = type.find((t) => t !== 'null') || type[0];

  if (!type) {
    if (schema.properties) type = 'object';
    else if (schema.items) type = 'array';
    else return null;
  }

  switch (type) {
    case 'string': return sampleString(schema);
    case 'integer': return sampleNumber(schema, true);
    case 'number': return sampleNumber(schema, false);
    case 'boolean': return faker.datatype.boolean();
    case 'null': return null;
    case 'array': {
      const itemSchema = schema.items || {};
      const n = Math.min(schema.minItems || 1, MAX_ARRAY);
      const len = Math.max(n, Math.min(schema.maxItems || MAX_ARRAY, MAX_ARRAY));
      const arr = [];
      for (let i = 0; i < len; i++) arr.push(sample(itemSchema, spec, depth + 1, seen));
      return arr;
    }
    case 'object': {
      const out = {};
      const props = schema.properties || {};
      for (const [key, child] of Object.entries(props)) {
        out[key] = sample(child, spec, depth + 1, seen);
      }
      if (schema.additionalProperties && typeof schema.additionalProperties === 'object') {
        out.example = sample(schema.additionalProperties, spec, depth + 1, seen);
      }
      return out;
    }
    default:
      return null;
  }
}

// Find the most relevant response schema for an OpenAPI operation object.
function pickResponseSchema(operation) {
  if (!operation || !operation.responses) return { status: 200, schema: null };
  // Prefer 2xx in order: 200, 201, 202, 204, then any 2xx.
  const order = ['200', '201', '202', '204'];
  let status = null;
  for (const code of order) {
    if (operation.responses[code]) { status = code; break; }
  }
  if (!status) {
    status = Object.keys(operation.responses).find((c) => c.startsWith('2'));
  }
  if (!status) return { status: 200, schema: null };
  const resp = operation.responses[status];
  if (!resp || !resp.content) return { status: Number(status), schema: null };
  const json = resp.content['application/json'];
  if (!json) {
    const k = Object.keys(resp.content)[0];
    return { status: Number(status), schema: resp.content[k] ? resp.content[k].schema : null };
  }
  return { status: Number(status), schema: json.schema || null };
}

module.exports = { sample, pickResponseSchema, resolveRef };
