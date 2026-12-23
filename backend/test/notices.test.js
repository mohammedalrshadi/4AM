import { test } from 'node:test';
import assert from 'node:assert/strict';
import { setup, at, TOMORROW, FUTSAL, FIELD } from './helpers.js';

const book = async (as, who, hhmm, facilityId = FUTSAL) =>
  (await as(who).post('/api/bookings', { facilityId, start: at(TOMORROW, hhmm) })).body.booking;
const list = async (as, who, query = '') => (await as(who).get(`/api/notices${query}`)).body;
const unread = async (as, who) => (await as(who).get('/api/notices/unread')).body.unread;

test('US16 notices need a signed-in user', async () => {
  const { req } = setup();
  assert.equal((await req().get('/api/notices')).status, 401);
  assert.equal((await req().get('/api/notices/unread')).status, 401);
  assert.equal((await req().post('/api/notices/read')).status, 401);
});

test('US16 booking and cancelling give notices that are already read', async () => {
  const { as } = setup();
  const b = await book(as, 'student-token', '10:00');
  await as('student-token').post(`/api/bookings/${b.id}/cancel`);
  const { notices, nextBefore } = await list(as, 'student-token');
  assert.deepEqual(notices.map((n) => [n.kind, n.read]), [['booking.cancelled', true], ['booking.confirmed', true]]);
  assert.equal(notices[1].booking.reference, b.reference);
  assert.equal(notices[1].booking.facilityName.ms, 'Gelanggang Futsal UTM KL');
  assert.equal(nextBefore, null);
  assert.equal(await unread(as, 'student-token'), 0);
});

test('US16 a cancellation by an admin is unread, with the reason', async () => {
  const { as } = setup();
  const b = await book(as, 'student-token', '10:00');
  await as('admin-token').post(`/api/bookings/${b.id}/cancel`, { reason: 'Broken goalpost' });
  assert.equal(await unread(as, 'student-token'), 1);
  const [n] = (await list(as, 'student-token')).notices;
  assert.equal(n.kind, 'booking.cancelled');
  assert.equal(n.read, false);
  assert.equal(n.booking.cancelReason, 'Broken goalpost');
  assert.equal(n.booking.cancelledByOther, true);
});

test('US16 a closure notifies every user whose booking it cancels, and nobody else', async () => {
  const { as } = setup();
  await book(as, 'student-token', '10:00');
  await book(as, 'student2-token', '10:00', FIELD);
  await book(as, 'staff-token', '20:00');
  await as('admin-token').post('/api/closures', {
    scope: 'outdoor', start: at(TOMORROW, '08:00'), end: at(TOMORROW, '12:00'), reasonCategory: 'haze', note: 'API 120',
  });
  assert.equal(await unread(as, 'student-token'), 1);
  assert.equal(await unread(as, 'student2-token'), 1);
  assert.equal(await unread(as, 'staff-token'), 0);
  assert.equal(await unread(as, 'admin-token'), 0);
  assert.equal((await list(as, 'student2-token')).notices[0].booking.cancelReason, 'Closure: haze: API 120');
});

test('US16 only the notices shown are marked as read, and only your own', async () => {
  const { as } = setup();
  for (const hhmm of ['10:00', '12:00']) {
    const b = await book(as, 'student-token', hhmm);
    await as('admin-token').post(`/api/bookings/${b.id}/cancel`, { reason: 'Repair' });
  }
  const [newest, , older] = (await list(as, 'student-token')).notices;
  assert.equal((await as('student2-token').post('/api/notices/read', { ids: [newest.id, older.id] })).body.unread, 0);
  assert.equal(await unread(as, 'student-token'), 2);
  assert.equal((await as('student-token').post('/api/notices/read', { ids: [older.id] })).body.unread, 1);
  assert.equal((await list(as, 'student-token')).notices[0].read, false);
  assert.equal((await as('student-token').post('/api/notices/read', { ids: [] })).body.unread, 1);
  for (const ids of [undefined, 'all', ['1'], [0], [1.5], Array(101).fill(1)]) {
    assert.equal((await as('student-token').post('/api/notices/read', { ids })).status, 400);
  }
});

test('US16 notices come in pages of 20', async () => {
  const { as } = setup();
  for (let i = 0; i < 11; i += 1) {
    const b = await book(as, 'student-token', '10:00');
    await as('student-token').post(`/api/bookings/${b.id}/cancel`);
  }
  const first = await list(as, 'student-token');
  assert.equal(first.notices.length, 20);
  const second = await list(as, 'student-token', `?before=${first.nextBefore}`);
  assert.equal(second.notices.length, 2);
  assert.equal(second.nextBefore, null);
  assert.equal((await as('student-token').get('/api/notices?before=x')).status, 400);
});
