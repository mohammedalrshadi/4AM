import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import { UUID_RE } from '../constants.js';
import { AppError } from '../errors.js';
import { errorBody } from '../messages.js';
import { validateBooking } from '../validation.js';

// F4: create, list own, cancel (Sprint 2).
export function bookingsRouter(services) {
  const router = Router();
  router.use(requireAuth(services));

  router.post('/', async (req, res) => {
    const { value, fields } = validateBooking(req.body);
    if (Object.keys(fields).length) return res.status(400).json(errorBody('INVALID_INPUT', { fields }));
    const booking = await services.createBooking(req.auth.token, value);
    res.status(201).json({ booking });
  });

  router.get('/me', async (req, res) => {
    const bookings = await services.listMyBookings(req.auth.token, req.auth.user.id);
    const now = services.now ? services.now() : Date.now();
    res.json({
      upcoming: bookings.filter((b) => b.status === 'confirmed' && Date.parse(b.end) > now)
        .sort((a, b) => Date.parse(a.start) - Date.parse(b.start)),
      past: bookings.filter((b) => !(b.status === 'confirmed' && Date.parse(b.end) > now))
        .sort((a, b) => Date.parse(b.start) - Date.parse(a.start)),
    });
  });

  router.post('/:id/cancel', async (req, res) => {
    if (!UUID_RE.test(req.params.id)) throw new AppError('BOOKING_NOT_FOUND');
    const reason = typeof req.body?.reason === 'string' ? req.body.reason.trim().slice(0, 300) : '';
    const booking = await services.cancelBooking(req.auth.token, req.params.id, reason || null);
    res.json({ booking });
  });

  return router;
}
