import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import { errorBody } from '../messages.js';
import { readBefore, toPage } from './paging.js';

// US16: notices about the user's own bookings (confirmed, cancelled, closed).
export const NOTICE_PAGE = 20;

export function noticesRouter(services) {
  const router = Router();
  router.use(requireAuth(services));

  router.get('/', async (req, res) => {
    const rows = await services.listNotices(req.auth.token, { before: readBefore(req), limit: NOTICE_PAGE + 1 });
    const { items, nextBefore } = toPage(rows, NOTICE_PAGE);
    res.json({ notices: items, nextBefore });
  });

  // For the badge in the navigation bar.
  router.get('/unread', async (req, res) => {
    res.json({ unread: await services.countUnreadNotices(req.auth.token) });
  });

  // Takes the ids that were on screen, so a notice that arrived meanwhile stays unread.
  router.post('/read', async (req, res) => {
    const ids = req.body?.ids;
    if (!Array.isArray(ids) || ids.length > 100 || !ids.every((id) => Number.isSafeInteger(id) && id > 0)) {
      return res.status(400).json(errorBody('INVALID_INPUT', { fields: { ids: 'invalid' } }));
    }
    if (ids.length) await services.markNoticesRead(req.auth.token, ids);
    res.json({ unread: await services.countUnreadNotices(req.auth.token) });
  });

  return router;
}
