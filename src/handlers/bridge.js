// Cox Bridge — Deal API + Inventory Solutions curated handlers.

const { stores } = require('../data');
const { v4: uuid } = require('uuid');

module.exports = function register(app) {
  // ---- Deals ----
  app.get('/bridge/deals', (req, res) => {
    let items = [...stores.deals.values()];
    if (req.query.dealerId) items = items.filter((d) => d.dealerId === req.query.dealerId);
    if (req.query.status) items = items.filter((d) => d.status === req.query.status);
    if (req.query.updatedSince) {
      const since = new Date(req.query.updatedSince).getTime();
      items = items.filter((d) => new Date(d.updatedAt).getTime() >= since);
    }
    res.json({ count: items.length, items });
  });

  app.post('/bridge/deals', (req, res) => {
    const id = `deal-${uuid().slice(0, 8)}`;
    const now = new Date().toISOString();
    const deal = { ...req.body, id, status: req.body.status || 'DRAFT', createdAt: now, updatedAt: now };
    stores.deals.set(id, deal);
    res.status(201).location(`/bridge/deals/${id}`).json(deal);
  });

  app.get('/bridge/deals/:dealId', (req, res) => {
    const d = stores.deals.get(req.params.dealId);
    if (!d) return res.status(404).json({ status: 404, code: 'NOT_FOUND', message: 'Deal not found.' });
    res.json(d);
  });

  app.patch('/bridge/deals/:dealId', (req, res) => {
    const d = stores.deals.get(req.params.dealId);
    if (!d) return res.status(404).json({ status: 404, code: 'NOT_FOUND', message: 'Deal not found.' });
    const merged = { ...d, ...req.body, updatedAt: new Date().toISOString() };
    stores.deals.set(req.params.dealId, merged);
    res.json(merged);
  });

  // ---- Inventory ----
  app.get('/bridge/inventory/vehicles', (req, res) => {
    let items = [...stores.inventoryVehicles.values()];
    const { dealerId, vin, stockNumber, condition, status } = req.query;
    if (dealerId) items = items.filter((v) => v.dealerId === dealerId);
    if (vin) items = items.filter((v) => v.vin === vin);
    if (stockNumber) items = items.filter((v) => v.stockNumber === stockNumber);
    if (condition) items = items.filter((v) => v.condition === condition);
    if (status) items = items.filter((v) => v.status === status);
    res.json({ count: items.length, items });
  });

  app.get('/bridge/inventory/vehicles/:vehicleId', (req, res) => {
    const v = stores.inventoryVehicles.get(req.params.vehicleId);
    if (!v) return res.status(404).json({ status: 404, code: 'NOT_FOUND', message: 'Vehicle not found.' });
    res.json(v);
  });
};
