// F1 role guard (US03, US04, AC05).
export function requireAuth(services) {
  return async (req, res, next) => {
    const match = (req.headers.authorization || '').match(/^Bearer\s+(.+)$/i);
    if (!match) return res.status(401).json({ error: 'Authentication required' });

    const token = match[1];
    const user = await services.getUserFromToken(token);
    if (!user) return res.status(401).json({ error: 'Your session has expired. Please sign in again.' });

    const profile = await services.getProfile(token, user.id);
    if (!profile) return res.status(403).json({ error: 'No profile found for this account' });

    req.auth = { token, user, profile };
    return next();
  };
}

export function requireRole(...roles) {
  return (req, res, next) => {
    if (!roles.includes(req.auth?.profile?.role)) {
      return res.status(403).json({ error: 'You do not have permission to do this' });
    }
    return next();
  };
}
