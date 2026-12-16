import { test } from 'node:test';
import assert from 'node:assert/strict';
import { setup, at, FUTSAL, FIELD, BADMINTON, TOMORROW } from './helpers.js';

const haze = { scope: 'outdoor', start: at(TOMORROW, '08:00'), end: at(TOMORROW, '22:00'), reasonCategory: 'haze', note: 'API above 100 (Pekeliling 54/2026)' };

test('only admins create closures', async () => {
  const { as } = setup();
  assert.equal((await as('student-token').post('/api/closures', haze)).status, 403);
  const bad = await as('admin-token').post('/api/closures', { ...haze, end: at(TOMORROW, '07:00') });
  assert.equal(bad.body.fields.end, 'end_before_start');
});

test('a haze closure cancels outdoor bookings, closes slots and leaves indoor courts open', async () => {
  const { as } = setup();
  await as('student-token').post('/api/bookings', { facilityId: FUTSAL, start: at(TOMORROW, '10:00') });
  await as('student-token').post('/api/bookings', { facilityId: BADMINTON, start: at(TOMORROW, '10:00') });
  const res = await as('admin-token').post('/api/closures', haze);
  assert.equal(res.status, 201);
  assert.equal(res.body.cancelledCount, 1);

  const mine = await as('student-token').get('/api/bookings/me');
  assert.equal(mine.body.upcoming.length, 1, 'indoor badminton booking kept');
  assert.match(mine.body.past[0].cancelReason, /haze/);

  const field = await as('student-token').get(`/api/facilities/${FIELD}/availability?date=${TOMORROW}`);
  assert.ok(field.body.slots.every((s) => s.status === 'closed' && s.reason === 'haze'));
  const refused = await as('student2-token').post('/api/bookings', { facilityId: FIELD, start: at(TOMORROW, '15:00') });
  assert.equal(refused.body.code, 'FACILITY_CLOSED');

  const closures = await as('student-token').get('/api/closures');
  assert.equal(closures.body.closures.length, 1);
  const lifted = await as('admin-token').post(`/api/closures/${closures.body.closures[0].id}/lift`);
  assert.equal(lifted.body.closure.active, false);
  assert.equal((await as('student2-token').post('/api/bookings', { facilityId: FIELD, start: at(TOMORROW, '15:00') })).status, 201);
});

test('FR2.1 a closure in force now shows the facility as closed with the reason', async () => {
  const { as } = setup();
  await as('admin-token').post('/api/closures', { scope: 'facility', facilityId: FUTSAL, start: at('2026-12-16', '09:00'), end: at('2026-12-16', '18:00'), reasonCategory: 'maintenance', note: 'Resurfacing' });
  const res = await as('student-token').get(`/api/facilities/${FUTSAL}`);
  assert.deepEqual({ open: res.body.facility.status.open, reason: res.body.facility.status.reason }, { open: false, reason: 'maintenance' });
});
