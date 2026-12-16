import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import { SPORTS, SITES, UUID_RE, DATE_RE } from '../constants.js';
import { AppError } from '../errors.js';
import { errorBody } from '../messages.js';
import { klDate, addDays } from '../time.js';

// F2 directory (FB-26) and F3 availability.
export function facilitiesRouter(services) {
  const router = Router();
  router.use(requireAuth(services));

  router.get('/', async (req, res) => {
    const q = (k) => (typeof req.query[k] === 'string' ? req.query[k].trim() : '');
    const sport = q('sport').toLowerCase();
    const site = q('site').toLowerCase();
    const indoor = q('indoor');
    const fields = {};
    if (sport && !SPORTS.includes(sport)) fields.sport = 'invalid';
    if (site && !SITES.includes(site)) fields.site = 'invalid';
    if (indoor && !['true', 'false'].includes(indoor)) fields.indoor = 'invalid';
    if (Object.keys(fields).length) return res.status(400).json(errorBody('INVALID_INPUT', { fields, allowed: { sport: SPORTS, site: SITES } }));
    const facilities = await services.listFacilities(req.auth.token, {
      sport: sport || undefined,
      site: site || undefined,
      indoor: indoor ? indoor === 'true' : undefined,
      search: q('q').slice(0, 60) || undefined,
    });
    res.json({ facilities });
  });

  const loadFacility = async (req) => {
    if (!UUID_RE.test(req.params.id)) throw new AppError('FACILITY_NOT_FOUND');
    const facility = await services.getFacility(req.auth.token, req.params.id);
    if (!facility) throw new AppError('FACILITY_NOT_FOUND');
    return facility;
  };

  router.get('/:id', async (req, res) => {
    res.json({ facility: await loadFacility(req) });
  });

  // FR3.1, FR3.6: slots for one day, only within the booking window.
  router.get('/:id/availability', async (req, res) => {
    const facility = await loadFacility(req);
    const today = klDate(services.now ? services.now() : Date.now());
    const date = typeof req.query.date === 'string' && req.query.date ? req.query.date : today;
    if (!DATE_RE.test(date) || date < today || date > addDays(today, facility.rules.advanceDays)) {
      throw new AppError('DATE_OUT_OF_RANGE', { firstDate: today, lastDate: addDays(today, facility.rules.advanceDays) });
    }
    const slots = await services.getAvailability(req.auth.token, facility.id, date);
    res.json({ facilityId: facility.id, date, timeZone: 'Asia/Kuala_Lumpur', slotMinutes: facility.rules.slotMinutes, slots });
  });

  return router;
}
