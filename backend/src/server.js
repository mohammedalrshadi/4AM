import { config, missingConfig } from './config.js';
import { createApp } from './app.js';
import { createSupabaseServices } from './services/supabaseServices.js';

const missing = missingConfig();
if (missing.length) {
  console.error(`Missing environment variables: ${missing.join(', ')}. Copy .env.example to .env and fill them in.`);
  process.exit(1);
}

const services = createSupabaseServices({ url: config.supabaseUrl, anonKey: config.supabaseAnonKey });
const app = createApp({ services, corsOrigin: config.corsOrigin });

app.listen(config.port, () => {
  console.log(`4Sport API listening on http://localhost:${config.port}`);
});
