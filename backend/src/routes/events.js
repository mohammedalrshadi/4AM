import { Router } from 'express';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { UUID_RE } from '../constants.js';
import { AppError } from '../errors.js';
import { errorBody } from '../messages.js';
import { validateEvent, validateEventUpdate } from '../validation.js';

// F6 sporting events: everyone signed in can browse, register and leave (US18);
// only admins create, edit and cancel, and see who registered (US17).
export function eventsRouter(services) {
  const router = Router();
  const admin = requireRole('admin');
  router.use(requireAuth(services));
  router.param('id', (req, res, next, id) => {
    if (!UUID_RE.test(id)) throw new AppError('EVENT_NOT_FOUND');
    next();
  });

  // Published events that have not ended, soonest first.
  router.get('/', async (req, res) => {
    res.json({ events: await services.listEvents(req.auth.token) });
  });

  router.get('/:id', async (req, res) => {
    res.json({ event: await services.getEvent(req.auth.token, req.params.id) });
  });

  router.post('/:id/register', async (req, res) => {
    res.json({ event: await services.registerForEvent(req.auth.token, req.params.id) });
  });

  router.post('/:id/unregister', async (req, res) => {
    res.json({ event: await services.unregisterFromEvent(req.auth.token, req.params.id) });
  });

  router.post('/', admin, async (req, res) => {
    const { value, fields } = validateEvent(req.body);
    if (Object.keys(fields).length) return res.status(400).json(errorBody('INVALID_INPUT', { fields }));
    res.status(201).json({ event: await services.createEvent(req.auth.token, value) });
  });

  router.patch('/:id', admin, async (req, res) => {
    const { value, fields } = validateEventUpdate(req.body);
    if (Object.keys(fields).length) return res.status(400).json(errorBody('INVALID_INPUT', { fields }));
    res.json({ event: await services.updateEvent(req.auth.token, req.params.id, value) });
  });

  router.post('/:id/cancel', admin, async (req, res) => {
    const reason = typeof req.body?.reason === 'string' ? req.body.reason.trim().slice(0, 300) : '';
    res.json({ event: await services.cancelEvent(req.auth.token, req.params.id, reason) });
  });

  router.get('/:id/registrations', admin, async (req, res) => {
    res.json({ registrations: await services.listRegistrations(req.auth.token, req.params.id) });
  });

  return router;
}
