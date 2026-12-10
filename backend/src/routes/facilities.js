import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import { SPORTS, UUID_RE } from '../constants.js';

// F2: GET / (optional ?sport=) and GET /:id (FB-26)
export function facilitiesRouter(services) {
  const router = Router();
  // Directory needs a signed-in user. If the team decides guests may browse,
  // remove this line and allow anonymous SELECT in the RLS policies.
  router.use(requireAuth(services));

  router.get('/', async (req, res) => {
    const sport = typeof req.query.sport === 'string' ? req.query.sport.toLowerCase() : '';
    if (sport && !SPORTS.includes(sport)) {
      return res.status(400).json({ error: 'Unknown sport', allowed: SPORTS });
    }
    const facilities = await services.listFacilities(req.auth.token, { sport: sport || undefined });
    return res.json({ facilities });
  });

  router.get('/:id', async (req, res) => {
    const notFound = () => res.status(404).json({ error: 'Facility not found' });
    if (!UUID_RE.test(req.params.id)) return notFound();
    const facility = await services.getFacility(req.auth.token, req.params.id);
    return facility ? res.json({ facility }) : notFound();
  });

  return router;
}
