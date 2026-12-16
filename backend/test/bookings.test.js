import { test } from 'node:test';
import assert from 'node:assert/strict';
import { setup, at, FUTSAL, SHARED, BADMINTON, TOMORROW } from './helpers.js';

const book = (as, token, facilityId, start, slots = 1) => as(token).post('/api/bookings', { facilityId, start, slots });

test('FR4.7 a booking gets a reference and shows under My Bookings', async () => {
  const { as } = setup();
  const res = await book(as, 'student-token', FUTSAL, at(TOMORROW, '10:00'));
  assert.equal(res.status, 201);
  assert.match(res.body.booking.reference, /^4S-[0-9A-F]{8}$/);
  assert.equal(res.body.booking.facilityName.en, 'UTM KL Futsal Court');
  const mine = await as('student-token').get('/api/bookings/me');
  assert.equal(mine.body.upcoming.length, 1);
});

test('FR4.1 a second booking for the same slot gets 409 SLOT_TAKEN', async () => {
  const { as } = setup();
  await book(as, 'student-token', FUTSAL, at(TOMORROW, '10:00'), 2);
  const res = await book(as, 'student2-token', FUTSAL, at(TOMORROW, '11:00'));
  assert.equal(res.status, 409);
  assert.equal(res.body.code, 'SLOT_TAKEN');
  assert.match(res.body.errorMs, /Maaf/);
});

test('FR4.1 a shared court blocks the other sport', async () => {
  const { as } = setup();
  await book(as, 'student-token', SHARED, at(TOMORROW, '10:00'));
  assert.equal((await book(as, 'staff-token', SHARED, at(TOMORROW, '10:00'))).body.code, 'SLOT_TAKEN');
});

test('FR4.2 back-to-back bookings are accepted', async () => {
  const { as } = setup();
  assert.equal((await book(as, 'student-token', FUTSAL, at(TOMORROW, '10:00'))).status, 201);
  assert.equal((await book(as, 'student2-token', FUTSAL, at(TOMORROW, '11:00'))).status, 201);
});

test('FR4.3 rule violations each give their own code', async () => {
  const { as } = setup();
  const cases = [
    [at('2026-12-16', '09:00'), 1, 'IN_PAST'],
    [at(TOMORROW, '10:30'), 1, 'NOT_ALIGNED'],
    [at(TOMORROW, '07:00'), 1, 'OUTSIDE_HOURS'],
    [at(TOMORROW, '21:00'), 2, 'OUTSIDE_HOURS'],
    [at('2026-12-24', '10:00'), 1, 'BEYOND_WINDOW'],
    [at(TOMORROW, '10:00'), 3, 'TOO_LONG'],
  ];
  for (const [start, slots, code] of cases) {
    const res = await book(as, 'student-token', FUTSAL, start, slots);
    assert.equal(res.body.code, code, `${start} x${slots}`);
    assert.equal(res.status, 422);
  }
  const weekend = await book(as, 'student-token', FUTSAL, at('2026-12-19', '19:00'));
  assert.equal(weekend.body.code, 'OUTSIDE_HOURS', 'Saturday closes at 19:00');
});

test('invalid input is a 400 with field errors', async () => {
  const { as } = setup();
  const res = await as('student-token').post('/api/bookings', { facilityId: 'x', start: '2026-12-17 10:00' });
  assert.equal(res.status, 400);
  assert.deepEqual(Object.keys(res.body.fields).sort(), ['facilityId', 'start']);
});

test('FR4.4 at most 2 active bookings per facility', async () => {
  const { as } = setup();
  await book(as, 'student-token', FUTSAL, at(TOMORROW, '10:00'));
  await book(as, 'student-token', FUTSAL, at(TOMORROW, '12:00'));
  const third = await book(as, 'student-token', FUTSAL, at(TOMORROW, '14:00'));
  assert.equal(third.body.code, 'LIMIT_REACHED');
  assert.equal((await book(as, 'student-token', BADMINTON, at(TOMORROW, '14:00'))).status, 201, 'other facilities unaffected');
});

test('FR4.5 users cancel their own booking until 2 hours before; the slot frees up', async () => {
  const { as, clock } = setup();
  const { booking } = (await book(as, 'student-token', FUTSAL, at(TOMORROW, '10:00'))).body;
  assert.equal((await as('student2-token').post(`/api/bookings/${booking.id}/cancel`)).status, 404, 'not someone else\'s');
  const res = await as('student-token').post(`/api/bookings/${booking.id}/cancel`);
  assert.equal(res.body.booking.status, 'cancelled');
  assert.equal((await book(as, 'student2-token', FUTSAL, at(TOMORROW, '10:00'))).status, 201);
  assert.equal((await as('student-token').post(`/api/bookings/${booking.id}/cancel`)).body.code, 'ALREADY_CANCELLED');

  const late = (await book(as, 'student-token', FUTSAL, at(TOMORROW, '14:00'))).body.booking;
  clock.t = Date.parse(at(TOMORROW, '12:30'));
  const tooLate = await as('student-token').post(`/api/bookings/${late.id}/cancel`);
  assert.equal(tooLate.body.code, 'TOO_LATE_TO_CANCEL');
  const mine = await as('student-token').get('/api/bookings/me');
  assert.equal(mine.body.past.length, 1, 'cancelled booking listed under past');
});

test('FR4.6 admins cancel any booking but must give a reason', async () => {
  const { as } = setup();
  const { booking } = (await book(as, 'student-token', FUTSAL, at(TOMORROW, '10:00'))).body;
  assert.equal((await as('admin-token').post(`/api/bookings/${booking.id}/cancel`)).body.code, 'REASON_REQUIRED');
  const res = await as('admin-token').post(`/api/bookings/${booking.id}/cancel`, { reason: 'Court repair' });
  assert.equal(res.body.booking.cancelReason, 'Court repair');
  const mine = await as('student-token').get('/api/bookings/me');
  assert.equal(mine.body.past[0].cancelledByOther, true);
});
