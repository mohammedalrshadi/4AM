// Runs the API with in-memory SAMPLE DATA instead of Supabase, so the app can
// be developed and demonstrated before a Supabase project exists.
// Accounts (password Password123): student@graduate.utm.my, ali@graduate.utm.my,
// staff@utm.my, admin@utm.my
import { createApp } from './app.js';
import { createMockServices } from './services/mockServices.js';

const port = Number(process.env.PORT) || 4000;
createApp({ services: createMockServices({ sampleBookings: true }), corsOrigin: process.env.CORS_ORIGIN || 'http://localhost:5173' })
  .listen(port, () => console.log(`4Sport API (MOCK SAMPLE DATA, no Supabase) on http://localhost:${port}`));
