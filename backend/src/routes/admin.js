import { Router } from 'express';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { UUID_RE } from '../constants.js';
import { errorBody } from '../messages.js';
import { addDays, isDate, klDate, klToUtc } from '../time.js';

// Admin-only endpoints: role check (TC05) and one day's bookings (US14).
export function adminRouter(services) {
  const router = Router();
  router.use(requireAuth(services), requireRole('admin'));
  router.get('/status', (req, res) => {
    res.json({ ok: true, admin: req.auth.profile.email });
  });
  // US14: who has booked what on one day, so an admin can cancel a single
  // booking with POST /api/bookings/:id/cancel and a reason.
  router.get('/bookings', async (req, res) => {
    const q = (k) => (typeof req.query[k] === 'string' ? req.query[k].trim() : '');
    const date = q('date') || klDate(services.now ? services.now() : Date.now());
    const facilityId = q('facilityId');
    const fields = {};
    if (!isDate(date)) fields.date = 'invalid';
    if (facilityId && !UUID_RE.test(facilityId)) fields.facilityId = 'invalid';
    if (Object.keys(fields).length) return res.status(400).json(errorBody('INVALID_INPUT', { fields }));
    const bookings = await services.listDayBookings(req.auth.token, {
      from: new Date(klToUtc(date)).toISOString(),
      to: new Date(klToUtc(addDays(date, 1))).toISOString(),
      facilityId: facilityId || null,
    });
    bookings.sort((a, b) => Date.parse(a.start) - Date.parse(b.start) || a.facilityName.en.localeCompare(b.facilityName.en));
    res.json({ date, bookings });
  });

  return router;
}
