import { Router } from 'express';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { UUID_RE } from '../constants.js';
import { AppError } from '../errors.js';
import { errorBody } from '../messages.js';
import { validateFacilityUpdate, validateUsagePeriod } from '../validation.js';
import { readBefore, toPage } from './paging.js';
import { addDays, isDate, klDate, klToUtc } from '../time.js';

// Admin-only endpoints: role check (TC05), one day's bookings (US14),
// facility settings (US20), all events (US17), the usage report (US19) and the log of admin actions (US21).
export const AUDIT_PAGE = 50;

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

  // US20: every facility, hidden ones included, with its hours.
  router.get('/facilities', async (req, res) => {
    res.json({ facilities: await services.listAllFacilities(req.auth.token) });
  });

  router.patch('/facilities/:id', async (req, res) => {
    if (!UUID_RE.test(req.params.id)) throw new AppError('FACILITY_NOT_FOUND');
    const { value, fields } = validateFacilityUpdate(req.body);
    if (Object.keys(fields).length) return res.status(400).json(errorBody('INVALID_INPUT', { fields }));
    // affectedBookings: upcoming bookings that no longer fit; they are kept.
    res.json(await services.updateFacility(req.auth.token, req.params.id, value));
  });

  // US17: past and cancelled events too, latest first.
  router.get('/events', async (req, res) => {
    res.json({ events: await services.listEvents(req.auth.token, { all: true }) });
  });

  // US19: use by facility and hour, and cancellations, for ?from= to ?to=
  // (Malaysian dates, both included). Totals only, no names.
  router.get('/usage', async (req, res) => {
    const { value, fields } = validateUsagePeriod(req.query);
    if (Object.keys(fields).length) return res.status(400).json(errorBody('INVALID_INPUT', { fields }));
    const facilities = await services.usageReport(req.auth.token, value);
    // sample: the app then says on screen that the figures are not real.
    res.json({ ...value, sample: Boolean(services.sampleData), facilities });
  });

  // US21: newest first, 50 at a time.
  router.get('/audit', async (req, res) => {
    const rows = await services.listAuditLog(req.auth.token, { before: readBefore(req), limit: AUDIT_PAGE + 1 });
    const { items, nextBefore } = toPage(rows, AUDIT_PAGE);
    res.json({ entries: items, nextBefore });
  });

  return router;
}
