import { test } from 'node:test';
import assert from 'node:assert/strict';
import { setup, at, TOMORROW, FUTSAL, FIELD } from './helpers.js';
import { SAMPLE_PASSWORD } from '../src/services/mockServices.js';

const book = async (as, who, hhmm, facilityId = FUTSAL) =>
  (await as(who).post('/api/bookings', { facilityId, start: at(TOMORROW, hhmm) })).body.booking;
const createEvent = async (as) => (await as('admin-token').post('/api/events', {
  titleEn: 'Cup', titleMs: 'Piala', sport: 'football', facilityId: FIELD, capacity: 1,
  start: at(TOMORROW, '16:00'), end: at(TOMORROW, '18:00'), registrationDeadline: at(TOMORROW, '12:00'),
})).body.event;
const remove = (as, who, password = SAMPLE_PASSWORD) => as(who).post('/api/account/delete', { password });

test('US22 both need a signed-in user', async () => {
  const { req } = setup();
  assert.equal((await req().get('/api/account/export')).status, 401);
  assert.equal((await req().post('/api/account/delete').send({ password: SAMPLE_PASSWORD })).status, 401);
});

test('US22 the download has everything about the user, in Malaysian time, and nothing about others', async () => {
  const { as } = setup();
  const kept = await book(as, 'student-token', '14:00');
  const own = await book(as, 'student-token', '15:00');
  await as('student-token').post(`/api/bookings/${own.id}/cancel`);
  await book(as, 'student2-token', '17:00');
  const event = await createEvent(as);
  await as('student-token').post(`/api/events/${event.id}/register`);
  await as('student2-token').post(`/api/events/${event.id}/register`);
  await as('admin-token').post(`/api/bookings/${kept.id}/cancel`, { reason: 'Net broken' });

  const res = await as('student-token').get('/api/account/export');
  assert.equal(res.headers['cache-control'], 'no-store');
  const { account, bookings, events, notices, exportedAt, administratorLog } = res.body;
  assert.equal(exportedAt, '2026-12-16T02:00:00.000Z');
  assert.deepEqual([account.name, account.email, account.matricNo, account.role], ['Siti Aminah', 'student@graduate.utm.my', 'A24MJ0001', 'student']);
  assert.deepEqual(bookings.map((b) => [b.reference, b.start, b.status, b.cancelledBy, b.cancelReason]), [
    [kept.reference, at(TOMORROW, '14:00'), 'cancelled', 'administrator', 'Net broken'],
    [own.reference, at(TOMORROW, '15:00'), 'cancelled', 'you', null],
  ]);
  assert.deepEqual(events.map((e) => [e.title.en, e.facility.en, e.start, e.yourStatus]), [['Cup', 'UTM KL Football Field', at(TOMORROW, '16:00'), 'registered']]);
  assert.equal(notices.length, 5);
  assert.deepEqual([notices.at(-1).kind, notices.at(-1).bookingReference, notices.at(-1).readAt], ['booking.cancelled', kept.reference, null]);
  assert.equal(administratorLog, undefined);
  assert.doesNotMatch(JSON.stringify(res.body), /Ali|ali@|Nurul|admin@|u-student|Password123/);
});

test('US22 an admin also gets their own actions', async () => {
  const { as } = setup();
  const b = await book(as, 'student-token', '14:00');
  await as('admin-token').post(`/api/bookings/${b.id}/cancel`, { reason: 'Net broken' });
  const { body } = await as('admin-token').get('/api/account/export');
  assert.deepEqual(body.administratorLog.map((l) => [l.action, l.doneByYou, l.facility.en]), [['booking.cancelled', true, 'UTM KL Futsal Court']]);
  assert.deepEqual(body.bookings, []);
  assert.doesNotMatch(JSON.stringify(body), /Siti|student@/);
});

test('US22 deleting needs the right password, and a wrong one does not sign the user out', async () => {
  const { as } = setup();
  for (const [password, error] of [['', 'required'], [undefined, 'required'], [['x'], 'required'], ['wrong-pass', 'wrong_password']]) {
    const res = await as('student-token').post('/api/account/delete', { password });
    assert.equal(res.status, 400);
    assert.deepEqual(res.body.fields, { password: error });
  }
  assert.equal((await as('student-token').get('/api/auth/me')).status, 200);
});

test('US22 deleting frees bookings and event places, and ends every session', async () => {
  const { as, req } = setup();
  await book(as, 'student-token', '14:00');
  const event = await createEvent(as);
  await as('student-token').post(`/api/events/${event.id}/register`);
  await as('student2-token').post(`/api/events/${event.id}/register`);
  assert.equal((await remove(as, 'student-token')).status, 200);

  assert.equal((await as('student-token').get('/api/auth/me')).status, 401);
  assert.equal((await req().post('/api/auth/login').send({ email: 'student@graduate.utm.my', password: SAMPLE_PASSWORD })).status, 401);
  assert.equal((await as('student2-token').get(`/api/events/${event.id}`)).body.event.myStatus, 'registered');
  assert.equal((await as('student2-token').get('/api/notices')).body.notices[0].kind, 'event.promoted');
  assert.ok(await book(as, 'student2-token', '14:00'));
  const people = (await as('admin-token').get(`/api/events/${event.id}/registrations`)).body.registrations;
  assert.deepEqual(people.map((p) => p.name), ['Ali Hassan']);
  const usage = (await as('admin-token').get(`/api/admin/usage?from=${TOMORROW}&to=${TOMORROW}`)).body.facilities.find((f) => f.facilityId === FUTSAL);
  assert.deepEqual([usage.bookings, usage.cancelled.user], [2, 1]);
});

test('US22 past bookings stay, without a name', async () => {
  const { as, clock } = setup();
  await book(as, 'student-token', '14:00');
  clock.t = Date.parse(at(TOMORROW, '16:00'));
  assert.equal((await remove(as, 'student-token')).status, 200);
  const { bookings } = (await as('admin-token').get(`/api/admin/bookings?date=${TOMORROW}`)).body;
  assert.deepEqual(bookings.map((b) => [b.status, b.holder]), [['confirmed', null]]);
});

test('US22 the only administrator cannot leave', async () => {
  const { as } = setup();
  const res = await remove(as, 'admin-token');
  assert.equal(res.status, 409);
  assert.equal(res.body.code, 'LAST_ADMIN');
  assert.equal((await as('admin-token').get('/api/auth/me')).status, 200);
});
