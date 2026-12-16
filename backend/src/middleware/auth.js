import { AppError } from '../errors.js';

// F1 role guard (US03, US04, FR1.3).
export function requireAuth(services) {
  return async (req, res, next) => {
    const match = (req.headers.authorization || '').match(/^Bearer\s+(.+)$/i);
    if (!match) throw new AppError('AUTH_REQUIRED');
    const token = match[1];
    const user = await services.getUserFromToken(token);
    if (!user) throw new AppError('SESSION_EXPIRED');
    const profile = await services.getProfile(token, user.id);
    if (!profile) throw new AppError('NO_PROFILE');
    req.auth = { token, user, profile };
    next();
  };
}

export function requireRole(...roles) {
  return (req, res, next) => {
    if (!roles.includes(req.auth?.profile?.role)) throw new AppError(roles.includes('admin') ? 'NOT_ADMIN' : 'FORBIDDEN');
    next();
  };
}
