import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import { errorBody } from '../messages.js';

// US22, NFR-P3: a copy of everything stored about the user, and deleting the
// account. Both work only on the signed-in user's own account.
export function accountRouter(services) {
  const router = Router();
  router.use(requireAuth(services));

  router.get('/export', async (req, res) => {
    const data = await services.exportMyData(req.auth.token);
    res.set('Cache-Control', 'no-store').json({ exportedAt: new Date(services.now ? services.now() : Date.now()).toISOString(), ...data });
  });

  // The password is asked again, so a phone left signed in is not enough. A
  // wrong one is a field error, not a 401, which would sign the user out.
  router.post('/delete', async (req, res) => {
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const deleted = password && await services.deleteAccount({ email: req.auth.profile.email, password });
    if (!deleted) return res.status(400).json(errorBody('INVALID_INPUT', { fields: { password: password ? 'wrong_password' : 'required' } }));
    res.json({ ok: true });
  });

  return router;
}
