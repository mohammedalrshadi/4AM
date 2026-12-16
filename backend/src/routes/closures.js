import { Router } from 'express';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { UUID_RE } from '../constants.js';
import { AppError } from '../errors.js';
import { errorBody } from '../messages.js';
import { validateClosure } from '../validation.js';

// Facility closures (haze, maintenance…). Everyone signed in can read them;
// only admins create or lift them.
export function closuresRouter(services) {
  const router = Router();
  router.use(requireAuth(services));

  router.get('/', async (req, res) => {
    res.json({ closures: await services.listClosures(req.auth.token) });
  });

  router.post('/', requireRole('admin'), async (req, res) => {
    const { value, fields } = validateClosure(req.body);
    if (Object.keys(fields).length) return res.status(400).json(errorBody('INVALID_INPUT', { fields }));
    const result = await services.createClosure(req.auth.token, value);
    res.status(201).json(result);
  });

  router.post('/:id/lift', requireRole('admin'), async (req, res) => {
    if (!UUID_RE.test(req.params.id)) throw new AppError('CLOSURE_NOT_FOUND');
    res.json({ closure: await services.liftClosure(req.auth.token, req.params.id) });
  });

  return router;
}
