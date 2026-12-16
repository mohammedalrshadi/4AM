import { Router } from 'express';
import { requireAuth, requireRole } from '../middleware/auth.js';

// Admin-only check endpoint (TC05). The full dashboard (F7) comes in Sprint 3.
export function adminRouter(services) {
  const router = Router();
  router.use(requireAuth(services), requireRole('admin'));
  router.get('/status', (req, res) => {
    res.json({ ok: true, admin: req.auth.profile.email });
  });
  return router;
}
