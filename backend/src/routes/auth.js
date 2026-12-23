import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import { validateForgot, validateLogin, validateRegister, validateReset } from '../validation.js';
import { errorBody } from '../messages.js';
import { AppError } from '../errors.js';
import { toUserDto } from '../dto.js';

// F1: POST /register, /login, /refresh, /logout and GET /me (FB-25);
// POST /forgot and /reset (FB-50)
export function authRouter(services) {
  const router = Router();

  router.post('/register', async (req, res) => {
    const { value, fields } = validateRegister(req.body);
    if (Object.keys(fields).length) return res.status(400).json(errorBody('INVALID_INPUT', { fields }));
    const result = await services.signUp(value);
    res.status(201).json({
      userId: result.userId,
      role: value.role,
      session: result.session,
      user: result.user || null,
      needsEmailConfirmation: !result.session,
    });
  });

  router.post('/login', async (req, res) => {
    const { value, fields } = validateLogin(req.body);
    if (Object.keys(fields).length) return res.status(400).json(errorBody('INVALID_INPUT', { fields }));
    const session = await services.signIn(value);
    if (!session) throw new AppError('BAD_CREDENTIALS'); // AC02: one generic message
    const profile = await services.getProfile(session.accessToken, session.userId);
    if (!profile) throw new AppError('NO_PROFILE');
    res.json({ session, user: toUserDto(profile) });
  });

  // US05: access tokens last about an hour. The app swaps its refresh token for
  // a new session, so nobody is signed out in the middle of a booking.
  router.post('/refresh', async (req, res) => {
    const refreshToken = typeof req.body?.refreshToken === 'string' ? req.body.refreshToken : '';
    const session = refreshToken ? await services.refreshSession(refreshToken) : null;
    if (!session) throw new AppError('SESSION_EXPIRED');
    res.json({ session });
  });

  // FR1.6. The answer is the same whether or not the email has an account, so
  // nobody can use this to find out who is registered.
  router.post('/forgot', async (req, res) => {
    const { value, fields } = validateForgot(req.body);
    if (Object.keys(fields).length) return res.status(400).json(errorBody('INVALID_INPUT', { fields }));
    await services.sendPasswordReset(value.email);
    res.json({ ok: true });
  });

  // The new password is checked first, so a typing mistake doesn't use up the link.
  router.post('/reset', async (req, res) => {
    const { value, fields } = validateReset(req.body);
    if (!value.token) throw new AppError('RESET_LINK_INVALID');
    if (Object.keys(fields).length) return res.status(400).json(errorBody('INVALID_INPUT', { fields }));
    await services.resetPassword(value);
    res.json({ ok: true });
  });

  // Ends this device's session, so its refresh token stops working too.
  router.post('/logout', requireAuth(services), async (req, res) => {
    await services.signOut(req.auth.token);
    res.json({ ok: true });
  });

  router.get('/me', requireAuth(services), (req, res) => {
    res.json({ user: toUserDto(req.auth.profile) });
  });

  return router;
}
