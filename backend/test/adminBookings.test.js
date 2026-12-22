import { test } from 'node:test';
import assert from 'node:assert/strict';
import { setup, at, NOW, TOMORROW, FUTSAL, FIELD } from './helpers.js';

const book = (as, who, facilityId, start) => as(who).post('/api/bookings', { facilityId, start, slots: 1 });
const list = (as, who, query = '') => as(who).get(`/api/admin/bookings${query}`);

test('US14 only admins can list other people\'s bookings', async () => {
  const { as, req } = setup();
  assert.equal((await req().get('/api/admin/bookings')).status, 401);
  assert.equal((await list(as, 'student-token')).status, 403);
  assert.equal((await list(as, 'staff-token')).status, 403);
  assert.equal((await list(as, 'admin-token')).status, 200);
});

test('US14 admins see one day\'s bookings with the holder, filtered by facility', async () => {
  const { as } = setup();
  await book(as, 'staff-token', FIELD, at(TOMORROW, '12:00'));
  await book(as, 'student-token', FUTSAL, at(TOMORROW, '08:00'));
  await book(as, 'student-token', FUTSAL, at('2026-12-18', '08:00'));

  const day = (await list(as, 'admin-token', `?date=${TOMORROW}`)).body;
  assert.equal(day.date, TOMORROW);
  assert.deepEqual(day.bookings.map((b) => b.holder.name), ['Siti Aminah', 'Lee Wei Ming'], 'ordered by start time');
  assert.equal(day.bookings[0].holder.email, 'student@graduate.utm.my');

  const field = (await list(as, 'admin-token', `?date=${TOMORROW}&facilityId=${FIELD}`)).body.bookings;
  assert.deepEqual(field.map((b) => b.facilityId), [FIELD]);
  assert.equal((await list(as, 'admin-token')).body.date, '2026-12-16', 'defaults to today in Malaysia');
});

test('US14 a cancelled booking leaves the list and its owner sees the reason', async () => {
  const { as } = setup();
  await book(as, 'student-token', FUTSAL, at(TOMORROW, '08:00'));
  const [b] = (await list(as, 'admin-token', `?date=${TOMORROW}`)).body.bookings;
  assert.equal((await as('admin-token').post(`/api/bookings/${b.id}/cancel`, { reason: 'Broken goalpost' })).status, 200);
  assert.equal((await list(as, 'admin-token', `?date=${TOMORROW}`)).body.bookings.length, 0);
  const mine = (await as('student-token').get('/api/bookings/me')).body.past[0];
  assert.equal(mine.cancelReason, 'Broken goalpost');
  assert.equal(mine.holder, undefined, 'holder details are only in the admin list');
});

test('US14 a bad date or facility id is a 400', async () => {
  const { as } = setup();
  for (const q of ['?date=17-12-2026', '?date=2026-02-30', '?date=2026-13-01', '?facilityId=abc']) {
    assert.equal((await list(as, 'admin-token', q)).status, 400, q);
  }
});

test('FR4.5 a booking carries its own facility\'s cancellation cut-off', async () => {
  const { as } = setup();
  await book(as, 'student-token', FUTSAL, at(TOMORROW, '08:00'));
  const mine = await as('student-token').get('/api/bookings/me');
  assert.equal(mine.body.upcoming[0].cancelCutoffMinutes, 120);
});

test('sample bookings fill the same three futsal slots on every day of the week', async () => {
  for (let i = 0; i < 7; i += 1) {
    const { as, clock } = setup({ sampleBookings: true, now: () => NOW + i * 86400000 });
    clock.t = NOW + i * 86400000;
    const date = new Date(clock.t + 32 * 3600000).toISOString().slice(0, 10); // tomorrow in Malaysia
    const { slots } = (await as('student-token').get(`/api/facilities/${FUTSAL}/availability?date=${date}`)).body;
    assert.equal(slots.filter((s) => s.status === 'booked').length, 3, date);
  }
});
