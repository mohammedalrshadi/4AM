import { test } from 'node:test';
import assert from 'node:assert/strict';
import { setup, FUTSAL, BADMINTON, SHARED, TOMORROW } from './helpers.js';

test('directory requires a signed-in user', async () => {
  const { req } = setup();
  assert.equal((await req().get('/api/facilities')).status, 401);
});

test('TC06 all six sports are covered across UTM KL campus and KSJ', async () => {
  const { as } = setup();
  const res = await as('student-token').get('/api/facilities');
  assert.equal(res.status, 200);
  const sports = new Set(res.body.facilities.flatMap((f) => f.sports));
  assert.deepEqual([...sports].sort(), ['badminton', 'basketball', 'football', 'futsal', 'tennis', 'volleyball']);
  assert.deepEqual([...new Set(res.body.facilities.map((f) => f.site))].sort(), ['kolej_siswa_jaya', 'utmkl_campus']);
});

test('TC07 FR2.2 filters by sport, site, indoor and search', async () => {
  const { as } = setup();
  const basketball = await as('student-token').get('/api/facilities?sport=Basketball');
  assert.equal(basketball.body.facilities.length, 2);
  assert.ok(basketball.body.facilities.some((f) => f.id === SHARED));
  const ksj = await as('student-token').get('/api/facilities?site=kolej_siswa_jaya');
  assert.equal(ksj.body.facilities.length, 4);
  const indoor = await as('student-token').get('/api/facilities?indoor=true');
  assert.deepEqual(indoor.body.facilities.map((f) => f.id), [BADMINTON]);
  const search = await as('student-token').get('/api/facilities?q=gelanggang tenis');
  assert.equal(search.body.facilities.length, 2);
  assert.equal((await as('student-token').get('/api/facilities?sport=cricket')).status, 400);
});

test('FR2.1/FR2.4 facility detail has bilingual names, evidence flags, rules and hours', async () => {
  const { as } = setup();
  const res = await as('student-token').get(`/api/facilities/${BADMINTON}`);
  const f = res.body.facility;
  assert.equal(f.name.ms, 'Gelanggang Badminton KSJ');
  assert.equal(f.existenceConfirmed, false);
  assert.equal(f.detailsConfirmed, false);
  assert.deepEqual(f.rules, { slotMinutes: 60, maxSlotsPerBooking: 2, advanceDays: 7, maxActiveBookings: 2, cancelCutoffMinutes: 120 });
  assert.equal(f.operatingHours.length, 7);
  assert.equal(f.status.open, true);
});

test('TC08 unknown or malformed facility ids give 404', async () => {
  const { as } = setup();
  assert.equal((await as('student-token').get('/api/facilities/2b1f0c4e-1234-4abc-8def-000000000000')).status, 404);
  assert.equal((await as('student-token').get('/api/facilities/not-a-uuid')).status, 404);
});

test('FR3.1 availability lists every slot in KL time with a text status', async () => {
  const { as } = setup({ sampleBookings: true });
  const res = await as('student-token').get(`/api/facilities/${FUTSAL}/availability?date=${TOMORROW}`);
  assert.equal(res.status, 200);
  assert.equal(res.body.timeZone, 'Asia/Kuala_Lumpur');
  assert.equal(res.body.slots.length, 14); // Thursday 08:00–22:00
  assert.equal(res.body.slots[0].start, '2026-12-17T00:00:00.000Z'); // 08:00 +08
  const byHour = Object.fromEntries(res.body.slots.map((s) => [new Date(Date.parse(s.start) + 8 * 3600e3).getUTCHours(), s]));
  assert.equal(byHour[18].status, 'booked');
  assert.equal(byHour[19].status, 'booked');
  assert.equal(byHour[10].status, 'available');
  assert.equal(byHour[18].holderName, null, 'FR3.5 holder hidden from students');
});

test('FR3.5 admins see who holds a slot', async () => {
  const { as } = setup({ sampleBookings: true });
  const res = await as('admin-token').get(`/api/facilities/${FUTSAL}/availability?date=${TOMORROW}`);
  assert.ok(res.body.slots.some((s) => s.holderName === 'Ali Hassan'));
});

test('FR3.6 dates outside today..today+7 are refused', async () => {
  const { as } = setup();
  const past = await as('student-token').get(`/api/facilities/${FUTSAL}/availability?date=2026-12-15`);
  assert.equal(past.status, 422);
  assert.equal(past.body.code, 'DATE_OUT_OF_RANGE');
  assert.equal((await as('student-token').get(`/api/facilities/${FUTSAL}/availability?date=2026-12-24`)).status, 422);
  assert.equal((await as('student-token').get(`/api/facilities/${FUTSAL}/availability?date=2026-12-23`)).status, 200);
});

test('past slots today are marked past', async () => {
  const { as } = setup();
  const res = await as('student-token').get(`/api/facilities/${FUTSAL}/availability`);
  assert.equal(res.body.date, '2026-12-16');
  assert.equal(res.body.slots[0].status, 'past'); // 08:00, now is 10:00
  assert.equal(res.body.slots[3].status, 'available'); // 11:00
});
