// Cloudflare Worker for emails, reminders and the one-year clean-up. It has no
// web address: only its schedule (wrangler.toml) starts it.
//
// SUPABASE_SECRET_KEY can read and change everything in the database. It is
// kept only here, as a Worker secret; the API and the app never get it.
import { CLEAN_UP, runEmailJob } from './job.js';

// Export nothing but the handler: Cloudflare refuses to start a Worker whose
// main file exports a plain value.
const BREVO = 'https://api.brevo.com/v3/smtp/email';
const NEEDED = ['SUPABASE_URL', 'SUPABASE_SECRET_KEY', 'EMAIL_API_KEY', 'EMAIL_FROM', 'APP_URL'];

async function post(what, url, headers, body) {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json', ...headers },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(15000),
  });
  const text = await res.text();
  if (!res.ok) {
    let code = '';
    try { code = JSON.parse(text).code ?? ''; } catch { /* not JSON */ }
    throw new Error(`${what} answered ${res.status} ${code}`.trim()); // not its message, which can hold an address
  }
  return text ? JSON.parse(text) : null;
}

function supabaseJobs({ SUPABASE_URL, SUPABASE_SECRET_KEY: key }) {
  // Older service_role keys are JWTs and also go in Authorization; sb_secret_ keys must not.
  const headers = { apikey: key, ...(key.startsWith('eyJ') ? { Authorization: `Bearer ${key}` } : {}) };
  const call = (fn, args = {}) => post(fn, `${SUPABASE_URL}/rest/v1/rpc/${fn}`, headers, args);
  return {
    addReminders: () => call('add_reminders'),
    claimEmails: (limit) => call('claim_emails', { p_limit: limit }),
    emailSent: (id) => call('email_sent', { p_notice: id }),
    anonymiseOldBookings: () => call('anonymise_old_bookings'),
  };
}

// To use another email company, change this function and BREVO.
// replyTo: without a domain of our own, Brevo may replace the sender with an
// address of its own, and answers must still reach the team.
const brevoSender = ({ EMAIL_API_KEY, EMAIL_FROM, EMAIL_API_URL = BREVO }) => ({ to, subject, text, html }) =>
  post('Brevo', EMAIL_API_URL, { 'api-key': EMAIL_API_KEY }, {
    sender: { name: '4Sport', email: EMAIL_FROM }, replyTo: { name: '4Sport', email: EMAIL_FROM }, to: [to], subject, textContent: text, htmlContent: html,
  });

export default {
  async scheduled({ cron }, env) {
    const missing = NEEDED.filter((name) => !env[name]);
    if (missing.length) throw new Error(`Missing settings: ${missing.join(', ')}`);
    const db = supabaseJobs(env);
    if (cron === CLEAN_UP) {
      console.log(`Bookings anonymised: ${await db.anonymiseOldBookings()}`);
      return;
    }
    const { sent, failed } = await runEmailJob({ db, send: brevoSender(env), appUrl: env.APP_URL });
    if (sent) console.log(`Emails sent: ${sent}`);
    if (failed) throw new Error(`Email job: ${failed} problem(s), see the log`); // Cloudflare then shows the run as failed
  },
};
