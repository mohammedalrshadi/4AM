import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { setup, at, TOMORROW, FUTSAL, FIELD } from './helpers.js';
import { runEmailJob, CLEAN_UP, EMAILS_PER_RUN } from '../src/email-job/job.js';
import { buildEmail, EMAIL_KINDS } from '../src/email-job/emails.js';
import * as workerFile from '../src/email-job/worker.js';

const worker = workerFile.default;
const APP = 'https://app.test';
const MINUTE = 60 * 1000;
const book = async (as, who, hhmm, facilityId = FUTSAL) =>
  (await as(who).post('/api/bookings', { facilityId, start: at(TOMORROW, hhmm) })).body.booking;
const createEvent = async (as) => (await as('admin-token').post('/api/events', {
  titleEn: 'Cup', titleMs: 'Piala', sport: 'football', facilityId: FIELD, capacity: 1,
  start: at(TOMORROW, '16:00'), end: at(TOMORROW, '18:00'), registrationDeadline: at(TOMORROW, '15:00'),
})).body.event;
// Runs the job once and returns "address subject" of what it sent.
async function run(services, { failing = false, log = [] } = {}) {
  const sent = [];
  const send = async (email) => {
    if (failing) throw new Error('Brevo answered 500');
    sent.push(`${email.to.email.split('@')[0]} ${email.subject}`);
  };
  const result = await runEmailJob({ db: services.emailJob, send, appUrl: APP, logError: (m) => log.push(m) });
  return Object.assign(sent, { result });
}

test('US16 booking, cancelling and closing each send one email', async () => {
  const { as, services } = setup();
  const b = await book(as, 'student-token', '10:00');
  await book(as, 'student2-token', '12:00');
  assert.deepEqual([...await run(services)], ['student Booking confirmed: UTM KL Futsal Court', 'ali Booking confirmed: UTM KL Futsal Court']);
  assert.deepEqual([...await run(services)], []);
  await as('student-token').post(`/api/bookings/${b.id}/cancel`);
  await as('admin-token').post('/api/closures', { scope: 'facility', facilityId: FUTSAL, start: at(TOMORROW, '12:00'), end: at(TOMORROW, '13:00'), reasonCategory: 'maintenance' });
  assert.deepEqual([...await run(services)], ['student Booking cancelled: UTM KL Futsal Court', 'ali Booking cancelled: UTM KL Futsal Court']);
});

test('US16 a reminder comes once, two hours before, in the app and by email', async () => {
  const { as, services, clock } = setup();
  await book(as, 'student-token', '14:00');
  const e = await createEvent(as);
  await as('student-token').post(`/api/events/${e.id}/register`);
  await as('student2-token').post(`/api/events/${e.id}/register`);
  await run(services);
  clock.t = Date.parse(at(TOMORROW, '11:59'));
  assert.deepEqual([...await run(services)], []);
  clock.t += MINUTE;
  assert.deepEqual([...await run(services)], ['student Your booking starts soon: UTM KL Futsal Court']);
  assert.deepEqual([...await run(services)], []);
  const [n] = (await as('student-token').get('/api/notices')).body.notices;
  assert.deepEqual([n.kind, n.read], ['booking.reminder', false]);
  clock.t = Date.parse(at(TOMORROW, '14:30'));
  assert.deepEqual([...await run(services)], ['student Your event starts soon: Cup']); // not the waitlist
});

test('US16 no reminder for a booking or event place from the last two hours, or a cancelled booking', async () => {
  const { as, services, clock } = setup();
  const e = await createEvent(as);
  await as('student-token').post(`/api/events/${e.id}/register`);
  await as('student2-token').post(`/api/events/${e.id}/register`);
  const b = await book(as, 'staff-token', '16:00');
  await run(services);
  clock.t = Date.parse(at(TOMORROW, '14:30'));
  await as('student-token').post(`/api/events/${e.id}/unregister`);
  await as('admin-token').post(`/api/bookings/${b.id}/cancel`, { reason: 'Repair' });
  await book(as, 'student-token', '15:00');
  assert.deepEqual([...await run(services)].sort(), ['ali You have a place now: Cup', 'staff Booking cancelled: UTM KL Futsal Court', 'student Booking confirmed: UTM KL Futsal Court']);
});

test('US16 a failed email is tried again later, and news that is out of date is dropped', async () => {
  const { as, services, clock } = setup();
  const b = await book(as, 'student-token', '10:00');
  await book(as, 'student2-token', '12:00');
  const log = [];
  const failed = await run(services, { failing: true, log });
  assert.deepEqual(failed.result, { sent: 0, failed: 2 });
  assert.match(log[0], /^Email job: notice \d+: Brevo answered 500$/);
  assert.deepEqual([...await run(services)], []);
  await as('student-token').post(`/api/bookings/${b.id}/cancel`);
  clock.t += 10 * MINUTE;
  assert.deepEqual([...await run(services)], ['ali Booking confirmed: UTM KL Futsal Court', 'student Booking cancelled: UTM KL Futsal Court']);
});

test('US16 a fault in the reminders does not hold back the emails', async () => {
  const { as, services } = setup();
  await book(as, 'student-token', '10:00');
  services.emailJob.addReminders = async () => { throw new Error('add_reminders answered 500'); };
  const sent = await run(services);
  assert.equal(sent.length, 1);
  assert.deepEqual(sent.result, { sent: 1, failed: 1 });
});

const ITEM = {
  id: 1, kind: 'booking.cancelled', email: 'siti@utm.my', name: 'Siti <b>', language: 'ms', facility_en: 'Futsal Court', facility_ms: 'Gelanggang Futsal',
  start: '2026-12-17T02:00:00Z', end: '2026-12-17T04:00:00Z', reference: '4S-ABC', event_id: null, reason: 'Closure: haze: API > 150',
};

test('US16 an email has both languages, the user\'s own first, in Malaysian time', () => {
  const { to, subject, text, html } = buildEmail(ITEM, APP);
  assert.deepEqual(to, { email: 'siti@utm.my', name: 'Siti <b>' });
  assert.equal(subject, 'Tempahan dibatalkan: Gelanggang Futsal');
  assert.ok(text.indexOf('Gelanggang Futsal') < text.indexOf('Futsal Court'));
  for (const part of ['17 Disember 2026, 10:00–12:00', 'Thursday', '17 December 2026, 10:00–12:00', 'Rujukan: 4S-ABC',
    'Dibatalkan oleh pejabat sukan: Jerebu: API > 150', 'Cancelled by the sports office: Haze: API > 150', `${APP}/my-bookings`]) assert.ok(text.includes(part), part);
  assert.ok(html.includes('Siti &#60;b&#62;') && html.includes('API &#62; 150') && !html.includes('<b>'));
});

test('US16 every kind of notice in the database has an email in both languages', () => {
  const sql = readFileSync(new URL('../../database/migrations/009_emails_and_retention.sql', import.meta.url), 'utf8');
  const kinds = sql.match(/notices_kind_check check \(kind in\s+\(([^)]+)\)/)[1].match(/[a-z]+\.[a-z]+/g);
  assert.deepEqual([...EMAIL_KINDS].sort(), kinds.sort());
  for (const kind of kinds) {
    const event = kind.startsWith('event') ? { event_id: 'e1', title_en: 'Cup', title_ms: 'Piala', reference: null } : {};
    const { subject, text } = buildEmail({ ...ITEM, ...event, kind, name: null, reason: null }, APP);
    assert.doesNotMatch(subject + text, /undefined|null/, kind);
    assert.ok(text.includes(event.event_id ? `${APP}/events/e1` : `${APP}/my-bookings`));
  }
});

const ENV = { SUPABASE_URL: 'https://db.test', SUPABASE_SECRET_KEY: 'sb_secret_x', EMAIL_API_KEY: 'mail-key', EMAIL_FROM: 'sport@app.test', APP_URL: APP };
async function withFetch(answer, fn) {
  const calls = [];
  const real = globalThis.fetch;
  const { log, error } = console;
  Object.assign(console, { log: () => {}, error: () => {} });
  globalThis.fetch = async (url, { headers, body }) => {
    calls.push({ url, headers, body: JSON.parse(body) });
    const [status, data] = answer(url) ?? [204, null];
    return new Response(data === null ? null : JSON.stringify(data), { status });
  };
  try { await fn(); } finally { globalThis.fetch = real; Object.assign(console, { log, error }); }
  return calls;
}

test('US16 the Worker stays within Cloudflare\'s 50 requests and keeps the keys apart', async () => {
  const items = Array.from({ length: EMAILS_PER_RUN }, (_, i) => ({ ...ITEM, id: i + 1 }));
  const calls = await withFetch((url) => (url.endsWith('claim_emails') ? [200, items] : null), () => worker.scheduled({ cron: '*/2 * * * *' }, ENV));
  assert.ok(calls.length <= 50);
  const mails = calls.filter((c) => c.url === 'https://api.brevo.com/v3/smtp/email');
  assert.equal(mails.length, EMAILS_PER_RUN);
  assert.deepEqual(mails[0].body.to, [{ email: 'siti@utm.my', name: 'Siti <b>' }]);
  assert.equal(mails[0].body.replyTo.email, ENV.EMAIL_FROM); // Brevo may replace the sender
  assert.equal(mails[0].headers['api-key'], 'mail-key');
  assert.ok(!JSON.stringify(mails).includes('sb_secret_x'));
  const db = calls.filter((c) => c.url.startsWith('https://db.test'));
  assert.ok(db.every((c) => c.headers.apikey === 'sb_secret_x' && !c.headers.Authorization));
  assert.deepEqual(db.filter((c) => c.url.endsWith('email_sent')).map((c) => c.body.p_notice), items.map((i) => i.id));
});

test('US16 the Worker file exports only its handler, or Cloudflare refuses to start it', () => {
  assert.deepEqual(Object.keys(workerFile), ['default']);
});

test('US16 the Worker reports failures without names or addresses, and missing settings', async () => {
  const failing = (url) => (url.endsWith('claim_emails') ? [200, [ITEM]] : url.includes('brevo') ? [401, { code: 'unauthorized', message: 'siti@utm.my' }] : null);
  let message;
  const calls = await withFetch(failing, () => assert.rejects(worker.scheduled({ cron: '*/2 * * * *' }, ENV), (e) => { message = e.message; return true; }));
  assert.ok(!calls.some((c) => c.url.endsWith('email_sent')));
  assert.doesNotMatch(message, /siti/);
  await assert.rejects(worker.scheduled({ cron: CLEAN_UP }, { ...ENV, EMAIL_API_KEY: '' }), /Missing settings: EMAIL_API_KEY/);
});

test('NFR-P3 the daily run only anonymises old bookings, at the time set in wrangler.toml', async () => {
  const calls = await withFetch(() => [200, 3], () => worker.scheduled({ cron: CLEAN_UP }, ENV));
  assert.deepEqual(calls.map((c) => c.url), ['https://db.test/rest/v1/rpc/anonymise_old_bookings']);
  assert.ok(readFileSync(new URL('../src/email-job/wrangler.toml', import.meta.url), 'utf8').includes(`"${CLEAN_UP}"`));
});
