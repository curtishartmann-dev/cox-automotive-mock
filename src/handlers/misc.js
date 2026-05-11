// Dealertrack, vAuto, Dealer.com, Xtime curated handlers.

const { stores } = require('../data');
const { v4: uuid } = require('uuid');

module.exports = function register(app) {
  // ---- Dealertrack — Credit Applications ----
  app.post('/dealertrack/credit-applications', (req, res) => {
    const id = `app-${uuid().slice(0, 8)}`;
    const app2 = { ...req.body, applicationId: id, status: 'SUBMITTED' };
    stores.creditApplications.set(id, app2);
    res.status(202).json({ applicationId: id, status: 'SUBMITTED' });
  });

  app.post('/dealertrack/leads', (req, res) => {
    res.status(201).json({ leadId: `lead-${uuid().slice(0, 8)}`, ...req.body });
  });

  app.get('/dealertrack/lenders', (req, res) => {
    res.json({
      lenders: [
        { lenderId: 'LEN-Wells', name: 'Wells Fargo Auto', relationshipStatus: 'ACTIVE' },
        { lenderId: 'LEN-CapOne', name: 'Capital One Auto Finance', relationshipStatus: 'ACTIVE' },
        { lenderId: 'LEN-Ally', name: 'Ally Financial', relationshipStatus: 'ACTIVE' },
        { lenderId: 'LEN-Chase', name: 'Chase Auto', relationshipStatus: 'PENDING' },
      ],
    });
  });

  app.post('/dealertrack/payoff-quotes', (req, res) => {
    const goodThrough = new Date(Date.now() + 10 * 86400000).toISOString().slice(0, 10);
    res.json({
      quoteId: `pq-${uuid().slice(0, 8)}`,
      payoffAmount: Math.round(8000 + Math.random() * 22000),
      goodThroughDate: goodThrough,
      perDiem: Math.round(Math.random() * 15 * 100) / 100,
    });
  });

  app.post('/dealertrack/contracts', (req, res) => {
    const id = `contract-${uuid().slice(0, 8)}`;
    res.status(201).location(`/dealertrack/contracts/${id}`).json({ contractId: id });
  });

  app.post('/dealertrack/contracts/:contractId/signing', (_req, res) => {
    res.status(202).json({ status: 'INITIATED', envelopeId: `env-${uuid().slice(0, 8)}` });
  });

  app.post('/dealertrack/title-transactions', (req, res) => {
    const id = `tt-${uuid().slice(0, 8)}`;
    const tx = { ...req.body, transactionId: id, status: 'SUBMITTED', submittedAt: new Date().toISOString() };
    stores.titleTransactions.set(id, tx);
    res.status(201).json(tx);
  });

  app.get('/dealertrack/title-transactions/:transactionId', (req, res) => {
    const tx = stores.titleTransactions.get(req.params.transactionId);
    if (!tx) return res.status(404).json({ status: 404, code: 'NOT_FOUND', message: 'Transaction not found.' });
    res.json(tx);
  });

  app.post('/dealertrack/documents', (req, res) => {
    res.status(201).json({ documentId: `doc-${uuid().slice(0, 8)}`, accepted: true });
  });

  // ---- vAuto ----
  app.post('/vauto/appraisals', (req, res) => {
    const id = `appraisal-${uuid().slice(0, 8)}`;
    const a = { ...req.body, appraisalId: id, createdAt: new Date().toISOString() };
    stores.appraisals.set(id, a);
    res.status(201).location(`/vauto/appraisals/${id}`).json(a);
  });

  app.get('/vauto/appraisals/:appraisalId', (req, res) => {
    const a = stores.appraisals.get(req.params.appraisalId);
    if (!a) return res.status(404).json({ status: 404, code: 'NOT_FOUND', message: 'Appraisal not found.' });
    res.json(a);
  });

  app.get('/vauto/obd-realtime/:vin', (req, res) => {
    res.json({
      vin: req.params.vin,
      odometer: 12000 + Math.floor(Math.random() * 40000),
      fuelLevel: Math.round(Math.random() * 100) / 100,
      engineHours: Math.round(Math.random() * 4000),
      diagnosticTroubleCodes: Math.random() > 0.7 ? ['P0420'] : [],
      readAt: new Date().toISOString(),
    });
  });

  // ---- Dealer.com ----
  app.get('/dealercom/inventory-feed', (_req, res) =>
    res.json({ count: stores.inventoryVehicles.size, items: [...stores.inventoryVehicles.values()] }));

  app.post('/dealercom/leads', (req, res) => {
    res.status(201).json({ leadId: `dc-lead-${uuid().slice(0, 8)}`, ...req.body });
  });

  // ---- Xtime ----
  app.post('/xtime/appointments', (req, res) => {
    const id = `svc-appt-${uuid().slice(0, 8)}`;
    const a = { ...req.body, appointmentId: id, status: 'SCHEDULED' };
    stores.serviceAppointments.set(id, a);
    res.status(201).location(`/xtime/appointments/${id}`).json(a);
  });

  app.get('/xtime/appointments/:appointmentId', (req, res) => {
    const a = stores.serviceAppointments.get(req.params.appointmentId);
    if (!a) return res.status(404).json({ status: 404, code: 'NOT_FOUND', message: 'Appointment not found.' });
    res.json(a);
  });

  app.get('/xtime/service-catalog', (_req, res) => {
    res.json({
      operations: [
        { operationCode: 'OIL-CHG', description: 'Synthetic Oil Change', defaultPrice: 79.95, estimatedDurationMinutes: 45 },
        { operationCode: 'TIRE-ROT', description: 'Tire Rotation', defaultPrice: 29.95, estimatedDurationMinutes: 30 },
        { operationCode: 'BRAKE-INSP', description: 'Brake Inspection', defaultPrice: 0, estimatedDurationMinutes: 30 },
        { operationCode: 'MULTI-PT', description: 'Multi-Point Inspection', defaultPrice: 0, estimatedDurationMinutes: 30 },
        { operationCode: 'ALIGN-4W', description: '4-Wheel Alignment', defaultPrice: 149.95, estimatedDurationMinutes: 60 },
        { operationCode: 'BATT-REPL', description: 'Battery Replacement', defaultPrice: 199.95, estimatedDurationMinutes: 45 },
        { operationCode: 'AC-SERV', description: 'A/C Service', defaultPrice: 169.95, estimatedDurationMinutes: 60 },
      ],
    });
  });
};
