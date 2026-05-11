// Curated handlers for high-value Manheim endpoints. Anything we don't
// register here falls through to the generic schema-sampler in server.js.

const { stores } = require('../data');
const { v4: uuid } = require('uuid');

function paged(items) {
  return { count: items.length, items };
}

module.exports = function register(app) {
  // ---- Locations ----
  app.get('/locations', (req, res) => {
    let items = [...stores.locations.values()];
    const { locationType, country, operatedBy, locationActive } = req.query;
    if (locationType) items = items.filter((l) => l.locationType === locationType);
    if (country) items = items.filter((l) => l.address && l.address.country === country);
    if (operatedBy) items = items.filter((l) => l.operatedBy === operatedBy);
    if (locationActive != null) items = items.filter((l) => String(l.locationActive) === String(locationActive));
    res.json(paged(items));
  });

  app.get('/locations/id/:id', (req, res) => {
    const loc = stores.locations.get(req.params.id);
    if (!loc) return res.status(404).json({ status: 404, code: 'NOT_FOUND', message: `Location ${req.params.id} not found.` });
    res.json(loc);
  });

  // ---- Units ----
  app.post('/units', (req, res) => {
    const id = `unit-${uuid().slice(0, 8)}`;
    const now = new Date().toISOString();
    const unit = {
      ...req.body,
      href: `https://api.manheim.com/units/id/${id}`,
      active: true,
      createdOn: now,
      updatedOn: now,
    };
    stores.units.set(id, unit);
    res.status(201).location(unit.href).json(unit);
  });

  app.get('/units/id/:id', (req, res) => {
    const u = stores.units.get(req.params.id);
    if (!u) return res.status(404).json({ status: 404, code: 'NOT_FOUND', message: 'Unit not found.' });
    res.json(u);
  });

  app.post('/units/id/:id', (req, res) => {
    const u = stores.units.get(req.params.id);
    if (!u) return res.status(404).json({ status: 404, code: 'NOT_FOUND', message: 'Unit not found.' });
    const merged = { ...u, ...req.body, updatedOn: new Date().toISOString() };
    stores.units.set(req.params.id, merged);
    res.json(merged);
  });

  app.get('/units/mine', (req, res) => {
    const limit = Math.min(parseInt(req.query.limit, 10) || 25, 500);
    const items = [...stores.units.values()].slice(0, limit);
    res.json(paged(items));
  });

  // ---- Consignments ----
  app.get('/consignments/id/:id', (req, res) => {
    const c = stores.consignments.get(req.params.id);
    if (!c) return res.status(404).json({ status: 404, code: 'NOT_FOUND', message: 'Consignment not found.' });
    res.json(c);
  });

  app.get('/consignments/mine', (req, res) => {
    res.json(paged([...stores.consignments.values()]));
  });

  app.get('/consignments/unit/:id', (req, res) => {
    const unitHref = `https://api.manheim.com/units/id/${req.params.id}`;
    const items = [...stores.consignments.values()].filter((c) => c.unit && c.unit.href === unitHref);
    res.json(paged(items));
  });

  // ---- Valuations (MMR) ----
  app.get('/valuations/vin/:vin', (req, res) => {
    const cached = stores.valuations.get(req.params.vin);
    if (cached) return res.json(cached);
    // Synthesize a valuation on the fly so any VIN works.
    const base = 15000 + (req.params.vin.charCodeAt(req.params.vin.length - 1) * 100);
    res.json({
      href: `https://api.manheim.com/valuations/vin/${req.params.vin}`,
      count: 1,
      items: [{
        id: `val-${req.params.vin.slice(-6)}`,
        edition: '2026-05-11',
        href: `https://api.manheim.com/valuations/vin/${req.params.vin}`,
        description: { year: 2023, make: 'Honda', model: 'Accord', trim: 'EX' },
        mileage: { adjustedAverage: 42000 },
        adjustedPricing: {
          wholesale: base,
          wholesaleClean: Math.round(base * 1.08),
          wholesaleAverage: base,
          wholesaleRough: Math.round(base * 0.88),
          retail: Math.round(base * 1.25),
        },
        averageOdometer: 42000,
        averageGrade: 3.5,
        sampleSize: 24,
        odometerUnits: 'MILES',
        currency: 'USD',
        bestMatch: true,
        country: 'USA',
        requestedDate: new Date().toISOString().slice(0, 10),
      }],
    });
  });

  app.post('/valuations/batch/vins', (req, res) => {
    const vins = Array.isArray(req.body) ? req.body : [];
    const items = vins.map((s) => {
      const vin = String(s).split('?')[0];
      const cached = stores.valuations.get(vin);
      return cached || { href: `https://api.manheim.com/valuations/vin/${vin}`, count: 0, items: [] };
    });
    res.json({ count: items.length, items });
  });

  app.get('/valuations/edition', (_req, res) => res.json({ edition: '2026-05-11' }));

  app.get('/valuations/years', (_req, res) => {
    const items = [];
    for (let y = 2026; y >= 2005; y--) items.push(y);
    res.json({ items });
  });

  app.get('/valuations/colors', (_req, res) =>
    res.json({ items: ['BLK', 'WHT', 'SLV', 'GRY', 'RED', 'BLU', 'GLD', 'GRN'] }));

  app.get('/valuations/grades', (_req, res) =>
    res.json({ items: ['10', '15', '20', '25', '30', '35', '40', '45', '50'] }));

  app.get('/valuations/regions', (_req, res) =>
    res.json({ items: [
      { id: 'r-se', code: 'SE', name: 'Southeast' },
      { id: 'r-ne', code: 'NE', name: 'Northeast' },
      { id: 'r-mw', code: 'MW', name: 'Midwest' },
      { id: 'r-sw', code: 'SW', name: 'Southwest' },
      { id: 'r-wc', code: 'WC', name: 'West Coast' },
      { id: 'r-na', code: 'NA', name: 'National' },
    ] }));

  // ---- Offerings ----
  app.get('/offerings/ove/id/:id', (req, res) => {
    const o = stores.offerings.get(req.params.id);
    if (!o) return res.status(404).json({ status: 404, code: 'NOT_FOUND', message: 'Offering not found.' });
    res.json(o);
  });

  app.get('/offerings/search', (_req, res) => res.json(paged([...stores.offerings.values()])));

  // ---- Purchases / Sales ----
  app.get('/orders/purchases/customer/:id', (_req, res) =>
    res.json(paged([...stores.purchases.values()])));

  app.get('/orders/purchases/id/:id', (req, res) => {
    const p = stores.purchases.get(req.params.id);
    if (!p) return res.status(404).json({ status: 404, code: 'NOT_FOUND', message: 'Purchase not found.' });
    res.json(p);
  });

  app.get('/transactions/customer/:id', (_req, res) =>
    res.json(paged([...stores.purchases.values()])));

  // ---- Searches ----
  app.post('/searches', (req, res) => {
    const items = [...stores.offerings.values()].slice(0, req.body && req.body.limit ? req.body.limit : 25);
    const id = uuid();
    res
      .status(201)
      .location(`https://api.manheim.com/searches/id/${id}`)
      .json({ href: `https://api.manheim.com/searches/id/${id}`, count: items.length, items });
  });
};
