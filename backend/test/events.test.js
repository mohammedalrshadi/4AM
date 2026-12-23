import { test } from 'node:test';
import assert from 'node:assert/strict';
import { setup, at, FUTSAL } from './helpers.js';

const DAY = '2026-12-20';
const event = (extra = {}) => ({
  titleEn: 'Futsal Cup', titleMs: 'Piala Futsal', sport: 'futsal', facilityId: FUTSAL, capacity: 1,
  start: at(DAY, '10:00'), end: at(DAY, '12:00'), registrationDeadline: at('2026-12-19', '18:00'), ...extra,
});
const post = (as, who, url, body) => as(who).post(`/api/events${url}`, body);
const create = async (as, extra) => (await post(as, 'admin-token', '', event(extra))).body.event;
const register = (as, who, id) => post(as, who, `/${id}/register`);
const kinds = async (as, who) => (await as(who).get('/api/notices')).body.notices.map((n) => `${n.kind}${n.read ? '' : ' unread'}`);

test('US17 only admins create, edit or cancel events, or see who registered', async () => {
  const { as, req } = setup();
  const { id } = await create(as);
  for (const who of ['student-token', 'staff-token']) {
    assert.equal((await post(as, who, '', event())).status, 403);
    assert.equal((await as(who).patch(`/api/events/${id}`, { capacity: 9 })).status, 403);
    assert.equal((await post(as, who, `/${id}/cancel`, { reason: 'x' })).status, 403);
    assert.equal((await as(who).get(`/api/events/${id}/registrations`)).status, 403);
    assert.equal((await as(who).get('/api/admin/events')).status, 403);
  }
  assert.equal((await req().get('/api/events')).status, 401);
});

test('US17 a new event is listed, and its time can no longer be booked', async () => {
  const { as } = setup();
  const res = await post(as, 'admin-token', '', event());
  assert.equal(res.status, 201);
  const { events } = (await as('student-token').get('/api/events')).body;
  assert.equal(events.length, 1);
  assert.deepEqual(events[0].facilityName, { en: 'UTM KL Futsal Court', ms: 'Gelanggang Futsal UTM KL' });
  assert.deepEqual([events[0].registered, events[0].waitlisted, events[0].myStatus], [0, 0, null]);
  assert.equal((await as('student-token').post('/api/bookings', { facilityId: FUTSAL, start: at(DAY, '11:00') })).body.code, 'SLOT_TAKEN');
  const { slots } = (await as('student-token').get(`/api/facilities/${FUTSAL}/availability?date=${DAY}`)).body;
  assert.deepEqual(slots.filter((s) => s.status === 'closed').map((s) => s.reason), ['event', 'event']);
  assert.equal((await as('admin-token').get(`/api/admin/bookings?date=${DAY}`)).body.bookings.length, 0);
});

test('US17 bad values are refused with an error on each field', async () => {
  const { as } = setup();
  const bad = await post(as, 'admin-token', '', { titleEn: ' ', titleMs: 'x'.repeat(121), sport: 'chess', facilityId: 'x', capacity: 0, start: '2026-12-20T10:00', end: 5 });
  assert.equal(bad.status, 400);
  assert.deepEqual(bad.body.fields, {
    titleEn: 'required', titleMs: 'too_long', sport: 'required', facilityId: 'required', capacity: 'out_of_range',
    start: 'invalid_time', end: 'invalid_time', registrationDeadline: 'invalid_time',
  });
  const late = await post(as, 'admin-token', '', event({ end: at(DAY, '09:00'), registrationDeadline: at(DAY, '11:00') }));
  assert.deepEqual(late.body.fields, { end: 'end_before_start', registrationDeadline: 'deadline_after_start' });
  assert.equal((await as('admin-token').get('/api/admin/events')).body.events.length, 0);
});

test('US17 an event must fit the facility: hours, sport, closures and other bookings', async () => {
  const { as } = setup();
  const code = async (extra) => (await post(as, 'admin-token', '', event(extra))).body.code;
  assert.equal(await code({ start: at(DAY, '18:00'), end: at(DAY, '20:00') }), 'OUTSIDE_HOURS'); // Sunday closes at 19:00
  assert.equal(await code({ end: at('2026-12-21', '11:00') }), 'OUTSIDE_HOURS');
  assert.equal(await code({ start: at('2026-12-16', '09:00'), end: at('2026-12-16', '11:00'), registrationDeadline: at('2026-12-15', '09:00') }), 'IN_PAST');
  assert.equal(await code({ sport: 'tennis' }), 'INVALID_INPUT');
  await as('student-token').post('/api/bookings', { facilityId: FUTSAL, start: at(DAY, '11:00') });
  assert.equal(await code(), 'EVENT_CLASH');
  await as('admin-token').post('/api/closures', { scope: 'all', start: at(DAY, '08:00'), end: at(DAY, '19:00'), reasonCategory: 'haze' });
  assert.equal(await code(), 'FACILITY_CLOSED');
});

test('US18 the waitlist fills a freed place in order, and tells the person', async () => {
  const { as } = setup();
  const { id } = await create(as);
  assert.equal((await register(as, 'student-token', id)).body.event.myStatus, 'registered');
  assert.equal((await register(as, 'student-token', id)).body.code, 'ALREADY_REGISTERED');
  await register(as, 'student2-token', id);
  const third = (await register(as, 'staff-token', id)).body.event;
  assert.deepEqual([third.registered, third.waitlisted, third.myStatus, third.myPosition], [1, 2, 'waitlisted', 2]);

  const left = await post(as, 'student-token', `/${id}/unregister`);
  assert.equal(left.body.event.myStatus, null);
  assert.equal((await post(as, 'student-token', `/${id}/unregister`)).body.code, 'NOT_REGISTERED');
  assert.equal((await as('student2-token').get(`/api/events/${id}`)).body.event.myStatus, 'registered');
  assert.equal((await as('staff-token').get(`/api/events/${id}`)).body.event.myPosition, 1);
  assert.deepEqual(await kinds(as, 'student-token'), ['event.registered']);
  assert.deepEqual(await kinds(as, 'student2-token'), ['event.promoted unread', 'event.waitlisted']);
  const { registrations } = (await as('admin-token').get(`/api/events/${id}/registrations`)).body;
  assert.deepEqual(registrations.map((r) => [r.name, r.status]), [['Ali Hassan', 'registered'], ['Lee Wei Ming', 'waitlisted']]);
});

test('US18 registration stops at the deadline, but people can still leave until the start', async () => {
  const { as, clock } = setup();
  const { id } = await create(as);
  await register(as, 'student-token', id);
  await register(as, 'student2-token', id);
  clock.t = Date.parse(at('2026-12-19', '18:00'));
  assert.equal((await register(as, 'staff-token', id)).body.code, 'REGISTRATION_CLOSED');
  assert.equal((await post(as, 'student-token', `/${id}/unregister`)).status, 200);
  assert.equal((await as('student2-token').get(`/api/events/${id}`)).body.event.myStatus, 'registered');
  clock.t = Date.parse(at(DAY, '10:00'));
  assert.equal((await post(as, 'student2-token', `/${id}/unregister`)).body.code, 'EVENT_STARTED');
  assert.equal((await as('student-token').get('/api/events')).body.events.length, 1);
  clock.t = Date.parse(at(DAY, '12:00'));
  assert.equal((await as('student-token').get('/api/events')).body.events.length, 0);
});

test('US17 editing: more places let people in, fewer than registered is refused, time is fixed', async () => {
  const { as } = setup();
  const { id } = await create(as);
  await register(as, 'student-token', id);
  await register(as, 'student2-token', id);
  const patch = (body) => as('admin-token').patch(`/api/events/${id}`, body);
  const { event: e } = (await patch({ capacity: 2, titleEn: 'Futsal Cup 2026' })).body;
  assert.deepEqual([e.registered, e.waitlisted, e.title.en], [2, 0, 'Futsal Cup 2026']);
  assert.equal((await patch({ capacity: 1 })).body.code, 'CAPACITY_TOO_LOW');
  assert.equal((await patch({ registrationDeadline: at(DAY, '11:00') })).body.code, 'DEADLINE_AFTER_START');
  assert.deepEqual((await patch({ start: at(DAY, '11:00'), capacity: 501 })).body.fields, { start: 'invalid', capacity: 'out_of_range' });
  const [log] = (await as('admin-token').get('/api/admin/audit')).body.entries;
  assert.equal(log.action, 'event.updated');
  assert.deepEqual(log.details.changes, [{ field: 'titleEn', from: 'Futsal Cup', to: 'Futsal Cup 2026' }, { field: 'capacity', from: 1, to: 2 }]);
});

test('US17 cancelling needs a reason, tells everyone and frees the time', async () => {
  const { as } = setup();
  const { id } = await create(as);
  await register(as, 'student-token', id);
  await register(as, 'student2-token', id);
  assert.equal((await post(as, 'admin-token', `/${id}/cancel`, {})).body.code, 'REASON_REQUIRED');
  const { event: e } = (await post(as, 'admin-token', `/${id}/cancel`, { reason: 'Not enough teams' })).body;
  assert.deepEqual([e.status, e.cancelReason], ['cancelled', 'Not enough teams']);
  assert.equal((await kinds(as, 'student-token'))[0], 'event.cancelled unread');
  assert.equal((await kinds(as, 'student2-token'))[0], 'event.cancelled unread');
  const [notice] = (await as('student-token').get('/api/notices')).body.notices;
  assert.equal(notice.booking, null);
  assert.equal(notice.event.cancelReason, 'Not enough teams');
  assert.equal((await register(as, 'staff-token', id)).body.code, 'EVENT_CANCELLED');
  assert.equal((await as('student-token').get('/api/events')).body.events.length, 0);
  assert.equal((await as('admin-token').get('/api/admin/events')).body.events.length, 1);
  assert.equal((await as('staff-token').post('/api/bookings', { facilityId: FUTSAL, start: at(DAY, '10:00') })).status, 201);
});

test('US17 closing the facility cancels its event with the closure reason', async () => {
  const { as } = setup();
  const { id } = await create(as);
  await register(as, 'student-token', id);
  const res = await as('admin-token').post('/api/closures', { scope: 'outdoor', start: at(DAY, '08:00'), end: at(DAY, '19:00'), reasonCategory: 'haze', note: 'API 120' });
  assert.equal(res.body.cancelledCount, 1);
  const { event: e } = (await as('student-token').get(`/api/events/${id}`)).body;
  assert.deepEqual([e.status, e.cancelReason], ['cancelled', 'Closure: haze: API 120']);
  assert.equal((await kinds(as, 'student-token'))[0], 'event.cancelled unread');
});

test('US17 unknown events are 404', async () => {
  const { as } = setup();
  for (const id of ['abc', '22222222-0000-4000-8000-0000000000ff']) {
    assert.equal((await as('student-token').get(`/api/events/${id}`)).status, 404);
    assert.equal((await register(as, 'student-token', id)).status, 404);
  }
});
