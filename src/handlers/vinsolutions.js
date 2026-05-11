// VinSolutions Connect CRM curated handlers.

const { stores } = require('../data');
const { v4: uuid } = require('uuid');

function listFrom(store, queryFilters = {}) {
  const items = [...store.values()].filter((row) =>
    Object.entries(queryFilters).every(([k, v]) => v == null || v === '' || String(row[k]) === String(v))
  );
  return { count: items.length, items };
}

module.exports = function register(app) {
  // ---- Organizations ----
  app.get('/vinsolutions/organizations', (req, res) =>
    res.json(listFrom(stores.vsOrganizations, { parentId: req.query.parentId, status: req.query.status })));

  app.get('/vinsolutions/organizations/:organizationId', (req, res) => {
    const o = stores.vsOrganizations.get(req.params.organizationId);
    if (!o) return res.status(404).json({ status: 404, code: 'NOT_FOUND', message: 'Organization not found.' });
    res.json(o);
  });

  app.patch('/vinsolutions/organizations/:organizationId', (req, res) => {
    const o = stores.vsOrganizations.get(req.params.organizationId);
    if (!o) return res.status(404).json({ status: 404, code: 'NOT_FOUND', message: 'Organization not found.' });
    const merged = { ...o, ...req.body, updatedAt: new Date().toISOString() };
    stores.vsOrganizations.set(req.params.organizationId, merged);
    res.json(merged);
  });

  // ---- Users ----
  app.get('/vinsolutions/users', (req, res) =>
    res.json(listFrom(stores.vsUsers, { organizationId: req.query.organizationId, role: req.query.role, status: req.query.status })));

  app.post('/vinsolutions/users', (req, res) => {
    const id = `vs-user-${uuid().slice(0, 8)}`;
    const user = { ...req.body, id, status: req.body.status || 'ACTIVE', createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() };
    stores.vsUsers.set(id, user);
    res.status(201).location(`/vinsolutions/users/${id}`).json(user);
  });

  app.get('/vinsolutions/users/:userId', (req, res) => {
    const u = stores.vsUsers.get(req.params.userId);
    if (!u) return res.status(404).json({ status: 404, code: 'NOT_FOUND', message: 'User not found.' });
    res.json(u);
  });

  app.patch('/vinsolutions/users/:userId', (req, res) => {
    const u = stores.vsUsers.get(req.params.userId);
    if (!u) return res.status(404).json({ status: 404, code: 'NOT_FOUND', message: 'User not found.' });
    const merged = { ...u, ...req.body, updatedAt: new Date().toISOString() };
    stores.vsUsers.set(req.params.userId, merged);
    res.json(merged);
  });

  app.delete('/vinsolutions/users/:userId', (req, res) => {
    const u = stores.vsUsers.get(req.params.userId);
    if (!u) return res.status(204).end();
    stores.vsUsers.set(req.params.userId, { ...u, status: 'INACTIVE', updatedAt: new Date().toISOString() });
    res.status(204).end();
  });

  // ---- Contacts ----
  app.get('/vinsolutions/contacts', (req, res) => {
    let items = [...stores.vsContacts.values()];
    const { organizationId, email, phone, lastName, status } = req.query;
    if (organizationId) items = items.filter((c) => c.organizationId === organizationId);
    if (email) items = items.filter((c) => (c.email || '').toLowerCase().includes(email.toLowerCase()));
    if (phone) items = items.filter((c) => (c.mobilePhone || '').includes(phone) || (c.homePhone || '').includes(phone));
    if (lastName) items = items.filter((c) => (c.lastName || '').toLowerCase() === lastName.toLowerCase());
    if (status) items = items.filter((c) => c.status === status);
    res.json({ count: items.length, items });
  });

  app.post('/vinsolutions/contacts', (req, res) => {
    const id = `vs-contact-${uuid().slice(0, 8)}`;
    const c = { ...req.body, id, status: req.body.status || 'ACTIVE', createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() };
    stores.vsContacts.set(id, c);
    res.status(201).location(`/vinsolutions/contacts/${id}`).json(c);
  });

  app.get('/vinsolutions/contacts/:contactId', (req, res) => {
    const c = stores.vsContacts.get(req.params.contactId);
    if (!c) return res.status(404).json({ status: 404, code: 'NOT_FOUND', message: 'Contact not found.' });
    res.json(c);
  });

  app.patch('/vinsolutions/contacts/:contactId', (req, res) => {
    const c = stores.vsContacts.get(req.params.contactId);
    if (!c) return res.status(404).json({ status: 404, code: 'NOT_FOUND', message: 'Contact not found.' });
    const merged = { ...c, ...req.body, updatedAt: new Date().toISOString() };
    stores.vsContacts.set(req.params.contactId, merged);
    res.json(merged);
  });

  app.delete('/vinsolutions/contacts/:contactId', (req, res) => {
    const c = stores.vsContacts.get(req.params.contactId);
    if (c) stores.vsContacts.set(req.params.contactId, { ...c, status: 'INACTIVE', updatedAt: new Date().toISOString() });
    res.status(204).end();
  });

  // ---- Leads ----
  app.get('/vinsolutions/leads', (req, res) => {
    let items = [...stores.vsLeads.values()];
    const { organizationId, ownerUserId, status, source } = req.query;
    if (organizationId) items = items.filter((l) => l.organizationId === organizationId);
    if (ownerUserId) items = items.filter((l) => l.ownerUserId === ownerUserId);
    if (status) items = items.filter((l) => l.status === status);
    if (source) items = items.filter((l) => l.source === source);
    res.json({ count: items.length, items });
  });

  app.post('/vinsolutions/leads', (req, res) => {
    const id = `vs-lead-${uuid().slice(0, 8)}`;
    const lead = { ...req.body, id, status: req.body.status || 'NEW', receivedAt: req.body.receivedAt || new Date().toISOString() };
    stores.vsLeads.set(id, lead);
    res.status(201).location(`/vinsolutions/leads/${id}`).json(lead);
  });

  app.post('/vinsolutions/leads/adf', (req, res) => {
    const id = `vs-lead-${uuid().slice(0, 8)}`;
    const lead = { id, status: 'NEW', source: 'ADF', leadType: 'INTERNET', adfXml: typeof req.body === 'string' ? req.body : '<adf>...</adf>', receivedAt: new Date().toISOString() };
    stores.vsLeads.set(id, lead);
    res.status(201).location(`/vinsolutions/leads/${id}`).json(lead);
  });

  app.get('/vinsolutions/leads/:leadId', (req, res) => {
    const l = stores.vsLeads.get(req.params.leadId);
    if (!l) return res.status(404).json({ status: 404, code: 'NOT_FOUND', message: 'Lead not found.' });
    res.json(l);
  });

  app.patch('/vinsolutions/leads/:leadId', (req, res) => {
    const l = stores.vsLeads.get(req.params.leadId);
    if (!l) return res.status(404).json({ status: 404, code: 'NOT_FOUND', message: 'Lead not found.' });
    const merged = { ...l, ...req.body };
    stores.vsLeads.set(req.params.leadId, merged);
    res.json(merged);
  });

  app.post('/vinsolutions/leads/:leadId/assign', (req, res) => {
    const l = stores.vsLeads.get(req.params.leadId);
    if (!l) return res.status(404).json({ status: 404, code: 'NOT_FOUND', message: 'Lead not found.' });
    const userId = req.body && req.body.userId;
    if (!userId) return res.status(400).json({ status: 400, code: 'BAD_REQUEST', message: 'userId is required.' });
    const merged = { ...l, ownerUserId: userId };
    stores.vsLeads.set(req.params.leadId, merged);
    res.json(merged);
  });

  // ---- Appointments ----
  app.get('/vinsolutions/appointments', (req, res) => {
    let items = [...stores.vsAppointments.values()];
    const { organizationId, userId, contactId, status } = req.query;
    if (organizationId) items = items.filter((a) => a.organizationId === organizationId);
    if (userId) items = items.filter((a) => a.ownerUserId === userId);
    if (contactId) items = items.filter((a) => a.contactId === contactId);
    if (status) items = items.filter((a) => a.status === status);
    res.json({ count: items.length, items });
  });

  app.post('/vinsolutions/appointments', (req, res) => {
    const id = `vs-appt-${uuid().slice(0, 8)}`;
    const a = { ...req.body, id, status: req.body.status || 'SCHEDULED', createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() };
    stores.vsAppointments.set(id, a);
    res.status(201).location(`/vinsolutions/appointments/${id}`).json(a);
  });

  app.get('/vinsolutions/appointments/:appointmentId', (req, res) => {
    const a = stores.vsAppointments.get(req.params.appointmentId);
    if (!a) return res.status(404).json({ status: 404, code: 'NOT_FOUND', message: 'Appointment not found.' });
    res.json(a);
  });

  app.patch('/vinsolutions/appointments/:appointmentId', (req, res) => {
    const a = stores.vsAppointments.get(req.params.appointmentId);
    if (!a) return res.status(404).json({ status: 404, code: 'NOT_FOUND', message: 'Appointment not found.' });
    const merged = { ...a, ...req.body, updatedAt: new Date().toISOString() };
    stores.vsAppointments.set(req.params.appointmentId, merged);
    res.json(merged);
  });

  app.delete('/vinsolutions/appointments/:appointmentId', (req, res) => {
    const a = stores.vsAppointments.get(req.params.appointmentId);
    if (a) stores.vsAppointments.set(req.params.appointmentId, { ...a, status: 'CANCELLED', updatedAt: new Date().toISOString() });
    res.status(204).end();
  });

  // ---- Calls ----
  app.get('/vinsolutions/call-details', (req, res) => {
    let items = [...stores.vsCalls.values()];
    if (req.query.contactId) items = items.filter((c) => c.contactId === req.query.contactId);
    if (req.query.direction) items = items.filter((c) => c.direction === req.query.direction);
    res.json({ count: items.length, items });
  });

  app.get('/vinsolutions/call-details/:callId', (req, res) => {
    const c = stores.vsCalls.get(req.params.callId);
    if (!c) return res.status(404).json({ status: 404, code: 'NOT_FOUND', message: 'Call not found.' });
    res.json(c);
  });

  app.get('/vinsolutions/call-details/:callId/recording', (req, res) => {
    // Return a tiny stub WAV — real audio not needed for the demo.
    const stub = Buffer.from('RIFF$\x00\x00\x00WAVEfmt ', 'binary');
    res.set('Content-Type', 'audio/wav').send(stub);
  });

  // ---- Tasks ----
  app.get('/vinsolutions/tasks', (req, res) => {
    let items = [...stores.vsTasks.values()];
    if (req.query.assignedUserId) items = items.filter((t) => t.assignedUserId === req.query.assignedUserId);
    if (req.query.contactId) items = items.filter((t) => t.contactId === req.query.contactId);
    if (req.query.status) items = items.filter((t) => t.status === req.query.status);
    res.json({ count: items.length, items });
  });

  app.post('/vinsolutions/tasks', (req, res) => {
    const id = `vs-task-${uuid().slice(0, 8)}`;
    const t = { ...req.body, id, status: req.body.status || 'OPEN', createdAt: new Date().toISOString() };
    stores.vsTasks.set(id, t);
    res.status(201).location(`/vinsolutions/tasks/${id}`).json(t);
  });

  app.get('/vinsolutions/tasks/:taskId', (req, res) => {
    const t = stores.vsTasks.get(req.params.taskId);
    if (!t) return res.status(404).json({ status: 404, code: 'NOT_FOUND', message: 'Task not found.' });
    res.json(t);
  });

  app.patch('/vinsolutions/tasks/:taskId', (req, res) => {
    const t = stores.vsTasks.get(req.params.taskId);
    if (!t) return res.status(404).json({ status: 404, code: 'NOT_FOUND', message: 'Task not found.' });
    const merged = { ...t, ...req.body };
    if (merged.status === 'COMPLETED' && !merged.completedAt) merged.completedAt = new Date().toISOString();
    stores.vsTasks.set(req.params.taskId, merged);
    res.json(merged);
  });

  // ---- Communications ----
  app.post('/vinsolutions/communications/emails', (req, res) => {
    const id = `vs-email-${uuid().slice(0, 8)}`;
    res.status(202).json({ ...req.body, id, direction: 'OUTBOUND', status: 'QUEUED', sentAt: new Date().toISOString() });
  });

  app.post('/vinsolutions/communications/sms', (req, res) => {
    const id = `vs-sms-${uuid().slice(0, 8)}`;
    res.status(202).json({ ...req.body, id, direction: 'OUTBOUND', status: 'QUEUED', sentAt: new Date().toISOString() });
  });

  // ---- Webhooks ----
  app.get('/vinsolutions/webhooks', (_req, res) => res.json({ count: stores.vsWebhooks.size, items: [...stores.vsWebhooks.values()] }));
  app.post('/vinsolutions/webhooks', (req, res) => {
    const id = `vs-hook-${uuid().slice(0, 8)}`;
    const hook = { ...req.body, id, active: req.body.active !== false, createdAt: new Date().toISOString() };
    stores.vsWebhooks.set(id, hook);
    res.status(201).location(`/vinsolutions/webhooks/${id}`).json(hook);
  });
  app.get('/vinsolutions/webhooks/:webhookId', (req, res) => {
    const h = stores.vsWebhooks.get(req.params.webhookId);
    if (!h) return res.status(404).json({ status: 404, code: 'NOT_FOUND', message: 'Webhook not found.' });
    res.json(h);
  });
  app.delete('/vinsolutions/webhooks/:webhookId', (req, res) => {
    stores.vsWebhooks.delete(req.params.webhookId);
    res.status(204).end();
  });
};
