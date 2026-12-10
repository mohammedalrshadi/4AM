import { Router } from 'express';
import { requireAuth, requireRole } from '../middleware/auth.js';

// Admin-only area. Sprint 1 has one check endpoint (used by TC05);
// the Sprint 3 dashboard (F7) adds its routes here.
export function adminRouter(services) {
  const router = Router();
  router.use(requireAuth(services), requireRole('admin'));
  router.get('/status', (req, res) => {
    res.json({ ok: true, message: 'Admin access confirmed', admin: req.auth.profile.email });
  });
  return router;
}
