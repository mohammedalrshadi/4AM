import { test } from 'node:test';
import assert from 'node:assert/strict';
import { setup, at, TOMORROW, FUTSAL, FIELD } from './helpers.js';

const usage = async (as, from = TOMORROW, to = TOMORROW) => (await as('admin-token').get(`/api/admin/usage?from=${from}&to=${to}`)).body;
const futsal = (report) => report.facilities.find((f) => f.facilityId === FUTSAL);
const book = async (as, who, hhmm, extra = {}) =>
  (await as(who).post('/api/bookings', { facilityId: FUTSAL, start: at(TOMORROW, hhmm), ...extra })).body.booking;

test('US19 only admins see the usage report', async () => {
  const { as, req } = setup();
  const url = `/api/admin/usage?from=${TOMORROW}&to=${TOMORROW}`;
  for (const who of ['student-token', 'staff-token']) assert.equal((await as(who).get(url)).status, 403);
  assert.equal((await req().get(url)).status, 401);
});

test('US19 the period must be real dates, in order, at most a year', async () => {
  const { as } = setup();
  const fields = async (query) => {
    const res = await as('admin-token').get(`/api/admin/usage${query}`);
    assert.equal(res.status, 400);
    return res.body.fields;
  };
  assert.deepEqual(await fields(''), { from: 'invalid', to: 'invalid' });
  assert.deepEqual(await fields('?from=2026-02-30&to=2026-03-01'), { from: 'invalid' });
  assert.deepEqual(await fields('?from=2026-12-17&to=2026-12-16'), { to: 'end_before_start' });
  assert.deepEqual(await fields('?from=2025-12-16&to=2026-12-17'), { to: 'out_of_range' });
  assert.equal((await as('admin-token').get('/api/admin/usage?from=2025-12-17&to=2026-12-17')).status, 200);
});

test('US19 use by hour counts bookings and events, against opening hours', async () => {
  const { as } = setup();
  await book(as, 'student-token', '18:00', { slots: 2 });
  await as('admin-token').post('/api/events', {
    titleEn: 'Cup', titleMs: 'Piala', sport: 'futsal', facilityId: FUTSAL, capacity: 5,
    start: at(TOMORROW, '10:30'), end: at(TOMORROW, '12:00'), registrationDeadline: at(TOMORROW, '08:00'),
  });
  const report = await usage(as, TOMORROW, '2026-12-19'); // Thursday to Saturday, which closes at 19:00
  assert.deepEqual([report.from, report.to, report.facilities.length], [TOMORROW, '2026-12-19', 8]);
  const { hours, bookings, events } = futsal(report);
  assert.deepEqual([bookings, events], [1, 1]);
  assert.equal(hours[0].hour, 8);
  assert.deepEqual(hours.filter((h) => h.usedMinutes || h.hour === 21), [
    { hour: 10, openMinutes: 180, usedMinutes: 30 }, { hour: 11, openMinutes: 180, usedMinutes: 60 },
    { hour: 18, openMinutes: 180, usedMinutes: 60 }, { hour: 19, openMinutes: 120, usedMinutes: 60 },
    { hour: 21, openMinutes: 120, usedMinutes: 0 },
  ]);
});

test('US19 cancellations are split by who cancelled; closed time is not open time', async () => {
  const { as } = setup();
  const own = await book(as, 'student-token', '14:00');
  await as('student-token').post(`/api/bookings/${own.id}/cancel`);
  const office = await book(as, 'student-token', '15:00');
  await as('admin-token').post(`/api/bookings/${office.id}/cancel`, { reason: 'Net broken' });
  await book(as, 'student2-token', '16:00');
  await book(as, 'staff-token', '20:00');
  await as('admin-token').post('/api/closures', { scope: 'facility', facilityId: FUTSAL, start: at(TOMORROW, '16:30'), end: at(TOMORROW, '18:00'), reasonCategory: 'maintenance' });
  const { bookings, cancelled, hours } = futsal(await usage(as));
  assert.equal(bookings, 4);
  assert.deepEqual(cancelled, { user: 1, office: 1, closure: 1 });
  assert.deepEqual(hours.filter((h) => h.openMinutes < 60), [{ hour: 16, openMinutes: 30, usedMinutes: 0 }]);
  assert.equal(hours.some((h) => h.hour === 17), false);
  assert.deepEqual(hours.filter((h) => h.usedMinutes).map((h) => h.hour), [20]);
});

test('US19 the report never says who booked, and sample figures are marked', async () => {
  const { as } = setup();
  await book(as, 'student-token', '14:00');
  const report = await usage(as);
  assert.equal(report.sample, true);
  assert.doesNotMatch(JSON.stringify(report), /Ali|utm\.my|u-student/);
});

test('US19 a hidden facility appears only if it was booked', async () => {
  const { as } = setup();
  await book(as, 'student-token', '14:00');
  for (const id of [FUTSAL, FIELD]) await as('admin-token').patch(`/api/admin/facilities/${id}`, { settings: { active: false } });
  const ids = (await usage(as)).facilities.map((f) => f.facilityId);
  assert.deepEqual([ids.length, ids.includes(FUTSAL), ids.includes(FIELD)], [7, true, false]);
});
