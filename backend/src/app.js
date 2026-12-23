import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { authRouter } from './routes/auth.js';
import { facilitiesRouter } from './routes/facilities.js';
import { bookingsRouter } from './routes/bookings.js';
import { closuresRouter } from './routes/closures.js';
import { eventsRouter } from './routes/events.js';
import { accountRouter } from './routes/account.js';
import { adminRouter } from './routes/admin.js';
import { noticesRouter } from './routes/notices.js';
import { AppError } from './errors.js';
import { errorBody, statusFor } from './messages.js';

export function createApp({ services, corsOrigin = 'http://localhost:5173' }) {
  const app = express();
  app.use(helmet());
  app.use(cors({ origin: corsOrigin }));
  app.use(express.json({ limit: '100kb' }));

  app.get('/api/health', (req, res) => res.json({ ok: true }));
  app.use('/api/auth', authRouter(services));
  app.use('/api/account', accountRouter(services));
  app.use('/api/facilities', facilitiesRouter(services));
  app.use('/api/bookings', bookingsRouter(services));
  app.use('/api/closures', closuresRouter(services));
  app.use('/api/events', eventsRouter(services));
  app.use('/api/notices', noticesRouter(services));
  app.use('/api/admin', adminRouter(services));

  app.use('/api', (req, res) => res.status(404).json(errorBody('NOT_FOUND')));

  // eslint-disable-next-line no-unused-vars
  app.use((err, req, res, next) => {
    if (err instanceof AppError) return res.status(statusFor(err.code)).json(errorBody(err.code, err.extra));
    if (err.type === 'entity.parse.failed') return res.status(400).json(errorBody('INVALID_INPUT'));
    console.error(err);
    return res.status(500).json(errorBody('SERVER_ERROR'));
  });

  return app;
}
