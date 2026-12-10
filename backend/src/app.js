import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { authRouter } from './routes/auth.js';
import { facilitiesRouter } from './routes/facilities.js';
import { adminRouter } from './routes/admin.js';
import { HttpError } from './errors.js';

export function createApp({ services, corsOrigin = 'http://localhost:5173' }) {
  const app = express();
  app.use(helmet());
  app.use(cors({ origin: corsOrigin }));
  app.use(express.json({ limit: '100kb' }));

  app.get('/api/health', (req, res) => res.json({ ok: true }));
  app.use('/api/auth', authRouter(services));
  app.use('/api/facilities', facilitiesRouter(services));
  app.use('/api/admin', adminRouter(services));

  app.use('/api', (req, res) => res.status(404).json({ error: 'Not found' }));

  // eslint-disable-next-line no-unused-vars
  app.use((err, req, res, next) => {
    if (err instanceof HttpError) {
      return res.status(err.status).json({ error: err.message, ...(err.details || {}) });
    }
    if (err.type === 'entity.parse.failed') {
      return res.status(400).json({ error: 'Request body must be valid JSON' });
    }
    console.error(err);
    return res.status(500).json({ error: 'Something went wrong. Please try again.' });
  });

  return app;
}
