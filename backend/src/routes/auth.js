import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import { validateLogin, validateRegister } from '../validation.js';

export function toUserDto(profile) {
  return {
    id: profile.id,
    fullName: profile.full_name,
    email: profile.email,
    matricOrStaffNo: profile.matric_or_staff_no,
    role: profile.role,
  };
}

// F1: POST /register, POST /login, GET /me (FB-25)
export function authRouter(services) {
  const router = Router();

  router.post('/register', async (req, res) => {
    const { value, fields } = validateRegister(req.body);
    if (Object.keys(fields).length) {
      return res.status(400).json({ error: 'Please check the highlighted fields', fields });
    }
    const result = await services.signUp(value);
    return res.status(201).json({
      message: result.session
        ? 'Account created'
        : 'Account created. Check your email to confirm it, then sign in.',
      userId: result.userId,
      session: result.session,
      needsEmailConfirmation: !result.session,
    });
  });

  router.post('/login', async (req, res) => {
    const { value, fields } = validateLogin(req.body);
    if (Object.keys(fields).length) {
      return res.status(400).json({ error: 'Please check the highlighted fields', fields });
    }
    const session = await services.signIn(value);
    // AC02: one generic message, whichever field was wrong.
    if (!session) return res.status(401).json({ error: 'Email or password is incorrect' });

    const profile = await services.getProfile(session.accessToken, session.userId);
    if (!profile) return res.status(403).json({ error: 'No profile found for this account' });
    return res.json({ session, user: toUserDto(profile) });
  });

  router.get('/me', requireAuth(services), (req, res) => {
    res.json({ user: toUserDto(req.auth.profile) });
  });

  return router;
}
