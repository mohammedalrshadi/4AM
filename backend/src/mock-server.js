// Runs the API with in-memory sample data instead of Supabase,
// so the frontend can be developed and demonstrated before Supabase is set up.
// Accounts (password Password123): student@graduate.utm.my, staff@utm.my, admin@utm.my
import { createApp } from './app.js';
import { createMockServices } from './services/mockServices.js';

const port = Number(process.env.PORT) || 4000;
createApp({ services: createMockServices(), corsOrigin: process.env.CORS_ORIGIN || 'http://localhost:5173' })
  .listen(port, () => console.log(`4Sport API (MOCK DATA, no Supabase) on http://localhost:${port}`));
