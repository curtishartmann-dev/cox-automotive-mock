// KBB curated handlers.
const { stores } = require('../data');

module.exports = function register(app) {
  app.get('/v1/vehicle/:vin', (req, res) => {
    // Deterministic decode from VIN-ish input — pick a stored KBB vehicle.
    const vehicles = [...stores.kbbVehicles.values()];
    const idx = (req.params.vin.charCodeAt(req.params.vin.length - 1) || 0) % vehicles.length;
    res.json({ ...vehicles[idx], vin: req.params.vin });
  });

  app.get('/v1/vehicle/makeModelYear', (req, res) => {
    const year = parseInt(req.query.year, 10) || 2024;
    const state = req.query.state || 'NEW';
    const byMake = {};
    for (const v of stores.kbbVehicles.values()) {
      if (v.year !== year) continue;
      if (!byMake[v.makeName]) byMake[v.makeName] = { makeId: Object.keys(byMake).length + 1, makeName: v.makeName, models: [] };
      byMake[v.makeName].models.push({ modelId: v.vehicleId, modelName: v.modelName, vehicleIds: [v.vehicleId] });
    }
    res.json(Object.values(byMake));
  });

  app.get('/v1/pricing/default/:class', (req, res) => {
    const ids = ([]).concat(req.query.vehicleIds || []).flatMap((v) => String(v).split(','));
    const zipcode = req.query.zipcode || '00000';
    const prices = [];
    for (const id of ids) {
      const v = stores.kbbVehicles.get(String(id));
      if (!v) continue;
      const base = req.params.class === 'used' ? Math.round(v.msrp * 0.78) : v.msrp;
      prices.push(
        { vehicleId: v.vehicleId, priceTypeId: 1, priceType: 'FairPurchasePrice', condition: 'Good', amount: base, zipcode, lastUpdated: new Date().toISOString().slice(0, 10) },
        { vehicleId: v.vehicleId, priceTypeId: 2, priceType: 'TradeIn', condition: 'Good', amount: Math.round(base * 0.85), zipcode, lastUpdated: new Date().toISOString().slice(0, 10) },
        { vehicleId: v.vehicleId, priceTypeId: 3, priceType: 'PrivateParty', condition: 'Good', amount: Math.round(base * 0.92), zipcode, lastUpdated: new Date().toISOString().slice(0, 10) },
        { vehicleId: v.vehicleId, priceTypeId: 4, priceType: 'SuggestedRetail', condition: 'Good', amount: Math.round(base * 1.04), zipcode, lastUpdated: new Date().toISOString().slice(0, 10) },
      );
    }
    res.json({ prices });
  });

  app.get('/v1/cto/default', (req, res) => {
    const ids = ([]).concat(req.query.vehicleIds || []).flatMap((v) => String(v).split(','));
    const id = ids[0];
    const v = stores.kbbVehicles.get(String(id)) || [...stores.kbbVehicles.values()][0];
    const dep = Math.round(v.msrp * 0.35);
    res.json({
      vehicleId: v.vehicleId,
      zipcode: req.query.zipcode || '00000',
      fiveYearTotal: dep + 6500 + 7800 + 9200 + 3100 + 2800 + 2100,
      depreciation: dep,
      fuel: 6500,
      insurance: 7800,
      financing: 9200,
      maintenance: 3100,
      repairs: 2800,
      feesAndTaxes: 2100,
      byYear: [1, 2, 3, 4, 5].map((y) => ({ year: y, total: Math.round((dep + 6500 + 7800 + 9200 + 3100 + 2800 + 2100) / 5) })),
    });
  });
};
