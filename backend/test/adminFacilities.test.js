import { test } from 'node:test';
import assert from 'node:assert/strict';
import { setup, at, TOMORROW, FUTSAL, FIELD } from './helpers.js';

const url = (id = FUTSAL) => `/api/admin/facilities/${id}`;
const week = (openTime, closeTime) => [0, 1, 2, 3, 4, 5, 6].map((dayOfWeek) => ({ dayOfWeek, openTime, closeTime }));
const book = (as, who, start, slots = 1, facilityId = FUTSAL) => as(who).post('/api/bookings', { facilityId, start, slots });
const save = (as, body, id) => as('admin-token').patch(url(id), body);

test('US20 only admins can list all facilities, change settings or read the log', async () => {
  const { as, req } = setup();
  for (const who of ['student-token', 'staff-token']) {
    assert.equal((await as(who).get('/api/admin/facilities')).status, 403);
    assert.equal((await as(who).patch(url(), { settings: { slotMinutes: 90 } })).status, 403);
    assert.equal((await as(who).get('/api/admin/audit')).status, 403);
  }
  assert.equal((await req().patch(url())).status, 401);
});

test('US20 changed rules apply to new bookings, and everything else stays as it was', async () => {
  const { as } = setup();
  const res = await save(as, { settings: { slotMinutes: 90, maxSlotsPerBooking: 1, detailsConfirmed: true, courtCount: 2 } });
  assert.equal(res.status, 200);
  const { facility } = (await as('student-token').get(`/api/facilities/${FUTSAL}`)).body;
  assert.deepEqual(facility.rules, { slotMinutes: 90, maxSlotsPerBooking: 1, advanceDays: 7, maxActiveBookings: 2, cancelCutoffMinutes: 120 });
  assert.equal(facility.detailsConfirmed, true);
  assert.equal(facility.name.en, 'UTM KL Futsal Court');
  assert.equal((await book(as, 'student-token', at(TOMORROW, '09:30'), 2)).body.code, 'TOO_LONG');
  assert.equal((await book(as, 'student-token', at(TOMORROW, '09:00'))).body.code, 'NOT_ALIGNED');
  assert.equal((await book(as, 'student-token', at(TOMORROW, '09:30'))).status, 201);
  assert.equal((await as('student-token').get(`/api/facilities/${FIELD}`)).body.facility.rules.slotMinutes, 60);
});

test('US20 new hours keep existing bookings and report the ones that no longer fit', async () => {
  const { as } = setup();
  await book(as, 'student-token', at(TOMORROW, '10:00'));
  await book(as, 'student2-token', at(TOMORROW, '14:00'));
  const res = await save(as, { hours: week('12:00', '20:00') });
  assert.equal(res.body.affectedBookings, 1);
  assert.equal((await as('student-token').get('/api/bookings/me')).body.upcoming.length, 1);
  assert.equal((await book(as, 'staff-token', at(TOMORROW, '11:00'))).body.code, 'OUTSIDE_HOURS');
  const { slots } = (await as('staff-token').get(`/api/facilities/${FUTSAL}/availability?date=${TOMORROW}`)).body;
  assert.equal(slots.length, 8);
});

test('US20 a day left out is closed', async () => {
  const { as } = setup();
  await save(as, { hours: week('08:00', '22:00').filter((h) => h.dayOfWeek !== 4) }); // tomorrow is a Thursday
  const day = await as('student-token').get(`/api/facilities/${FUTSAL}/availability?date=${TOMORROW}`);
  assert.deepEqual(day.body.slots, []);
  assert.equal((await book(as, 'student-token', at(TOMORROW, '10:00'))).body.code, 'OUTSIDE_HOURS');
});

test('US20 a hidden facility leaves the directory but not the admin list or My Bookings', async () => {
  const { as } = setup();
  await book(as, 'student-token', at(TOMORROW, '10:00'));
  assert.equal((await save(as, { settings: { active: false } })).body.affectedBookings, 1);
  assert.equal((await as('student-token').get('/api/facilities')).body.facilities.length, 7);
  assert.equal((await as('student-token').get(`/api/facilities/${FUTSAL}`)).status, 404);
  const all = (await as('admin-token').get('/api/admin/facilities')).body.facilities;
  assert.equal(all.length, 8);
  assert.equal(all.find((f) => f.id === FUTSAL).active, false);
  assert.equal((await as('student-token').get('/api/bookings/me')).body.upcoming[0].facilityName.en, 'UTM KL Futsal Court');
});

test('US20 bad values are refused with an error on each field, and nothing is saved', async () => {
  const { as } = setup();
  const res = await save(as, {
    settings: { nameEn: ' ', nameMs: 'x'.repeat(121), contactEmail: 'nope', slotMinutes: 45, advanceDays: 61, courtCount: 0, indoor: 'yes', id: 'x', constructor: 1 },
    hours: [{ dayOfWeek: 1, openTime: '22:00', closeTime: '08:00' }, { dayOfWeek: 2, openTime: '8am', closeTime: '24:00' }],
  });
  assert.equal(res.status, 400);
  assert.deepEqual(res.body.fields, {
    nameEn: 'required', nameMs: 'too_long', contactEmail: 'invalid_email', slotMinutes: 'out_of_range', advanceDays: 'out_of_range',
    courtCount: 'out_of_range', indoor: 'invalid', id: 'invalid', constructor: 'invalid', 'hours.1': 'end_before_start', 'hours.2': 'invalid_time',
  });
  const twice = [{ dayOfWeek: 1, openTime: '08:00', closeTime: '10:00' }, { dayOfWeek: 1, openTime: '12:00', closeTime: '14:00' }];
  for (const hours of [twice, [null], [{ dayOfWeek: 7, openTime: '08:00', closeTime: '10:00' }], 'all day']) {
    assert.equal((await save(as, { hours })).body.fields.hours, 'invalid');
  }
  assert.equal((await save(as, { settings: [] })).status, 400);
  assert.equal((await as('admin-token').get('/api/admin/audit')).body.entries.length, 0);
  assert.equal((await save(as, {}, '22222222-0000-4000-8000-0000000000ff')).status, 404);
  assert.equal((await save(as, {}, 'abc')).status, 404);
});

test('US20 contact details can be cleared', async () => {
  const { as } = setup();
  const { facility } = (await save(as, { settings: { contactEmail: '', contactPhone: null, courtCount: null } })).body;
  assert.deepEqual(facility.contact, { email: null, phone: null });
});

test('US21 the log shows who changed what, newest first', async () => {
  const { as } = setup();
  const { booking } = (await book(as, 'student-token', at(TOMORROW, '10:00'))).body;
  await as('admin-token').post(`/api/bookings/${booking.id}/cancel`, { reason: 'Court repair' });
  const { closureId } = (await as('admin-token').post('/api/closures', {
    scope: 'outdoor', start: at(TOMORROW, '08:00'), end: at(TOMORROW, '12:00'), reasonCategory: 'haze', note: 'API 120',
  })).body;
  await as('admin-token').post(`/api/closures/${closureId}/lift`);
  await save(as, { settings: { slotMinutes: 90, nameEn: 'UTM KL Futsal Court' }, hours: week('10:00', '20:00') });
  await save(as, { settings: { slotMinutes: 90 } }); // nothing new, so not logged

  const { entries, nextBefore } = (await as('admin-token').get('/api/admin/audit')).body;
  assert.equal(nextBefore, null);
  assert.deepEqual(entries.map((e) => e.action), ['facility.updated', 'closure.lifted', 'closure.created', 'booking.cancelled']);
  assert.ok(entries.every((e) => e.actorName === 'Nurul Admin'));
  const [updated, , closed, cancelled] = entries;
  assert.equal(updated.facilityName.en, 'UTM KL Futsal Court');
  assert.deepEqual(updated.details.changes, [{ field: 'slotMinutes', from: 60, to: 90 }]);
  assert.deepEqual(updated.details.hours.from[1], { dayOfWeek: 1, openTime: '08:00', closeTime: '22:00' });
  assert.deepEqual(updated.details.hours.to[1], { dayOfWeek: 1, openTime: '10:00', closeTime: '20:00' });
  assert.equal(closed.details.note, 'API 120');
  assert.equal(cancelled.details.reference, booking.reference);
  assert.equal(cancelled.details.reason, 'Court repair');
});

test('US21 users cancelling their own bookings are not in the log', async () => {
  const { as } = setup();
  const { booking } = (await book(as, 'student-token', at(TOMORROW, '10:00'))).body;
  await as('student-token').post(`/api/bookings/${booking.id}/cancel`);
  assert.equal((await as('admin-token').get('/api/admin/audit')).body.entries.length, 0);
});

test('US21 the log comes in pages of 50', async () => {
  const { as } = setup();
  for (let i = 1; i <= 52; i += 1) await save(as, { settings: { location: `Block ${i}` } });
  const first = (await as('admin-token').get('/api/admin/audit')).body;
  assert.equal(first.entries.length, 50);
  assert.equal(first.nextBefore, first.entries[49].id);
  const second = (await as('admin-token').get(`/api/admin/audit?before=${first.nextBefore}`)).body;
  assert.deepEqual(second.entries.map((e) => e.details.changes[0].to), ['Block 2', 'Block 1']);
  assert.equal(second.nextBefore, null);
  assert.equal((await as('admin-token').get('/api/admin/audit?before=abc')).status, 400);
});
