// Runs the API with in-memory SAMPLE DATA instead of Supabase, so the app can
// be developed and demonstrated before a Supabase project exists.
// Accounts (password Password123): student@graduate.utm.my, ali@graduate.utm.my,
// staff@utm.my, admin@utm.my
// No real email is sent: http://localhost:4000/mock/emails shows what would be.
import express from 'express';
import { createApp } from './app.js';
import { createMockServices } from './services/mockServices.js';
import { runEmailJob } from './email-job/job.js';

const port = Number(process.env.PORT) || 4000;
const corsOrigin = process.env.CORS_ORIGIN || 'http://localhost:5173';
const services = createMockServices({ sampleBookings: true, appUrl: corsOrigin });
// The scheduled email job, writing to that list instead of sending.
const send = async ({ to, subject, text }) => { services.outbox.push({ to: to.email, subject, text }); };
setInterval(() => runEmailJob({ db: services.emailJob, send, appUrl: corsOrigin }).catch(console.error), 5000);
const server = express();
server.get('/mock/emails', (req, res) => res.json(services.outbox)); // only here, never in the real server
server.use(createApp({ services, corsOrigin }));
server.listen(port, () => console.log(`4Sport API (MOCK SAMPLE DATA, no Supabase) on http://localhost:${port}`));
