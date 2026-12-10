import { test } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { createMockServices } from '../src/services/mockServices.js';

const app = createApp({ services: createMockServices() });
const asStudent = (req) => req.set('Authorization', 'Bearer student-token');

test('directory requires a signed-in user', async () => {
  assert.equal((await request(app).get('/api/facilities')).status, 401);
});

test('TC06 "All" lists facilities for all six sports and hides inactive ones', async () => {
  const res = await asStudent(request(app).get('/api/facilities'));
  assert.equal(res.status, 200);
  const sports = new Set(res.body.facilities.map((f) => f.sport));
  assert.deepEqual([...sports].sort(), ['badminton', 'basketball', 'football', 'futsal', 'tennis', 'volleyball']);
  assert.ok(!res.body.facilities.some((f) => f.name === 'Closed Field'));
});

test('TC07 filtering by sport returns only that sport', async () => {
  const res = await asStudent(request(app).get('/api/facilities?sport=Badminton'));
  assert.equal(res.status, 200);
  assert.ok(res.body.facilities.length > 0);
  assert.ok(res.body.facilities.every((f) => f.sport === 'badminton'));
});

test('an unknown sport is rejected', async () => {
  const res = await asStudent(request(app).get('/api/facilities?sport=cricket'));
  assert.equal(res.status, 400);
  assert.equal(res.body.allowed.length, 6);
});

test('TC08 detail returns weekly hours; unknown or malformed ids give 404', async () => {
  const ok = await asStudent(request(app).get('/api/facilities/11111111-0000-4000-8000-000000000002'));
  assert.equal(ok.status, 200);
  assert.equal(ok.body.facility.sport, 'badminton');
  assert.equal(ok.body.facility.operatingHours.length, 7);

  const unknown = await asStudent(request(app).get('/api/facilities/2b1f0c4e-1234-4abc-8def-000000000000'));
  assert.equal(unknown.status, 404);
  assert.equal(unknown.body.error, 'Facility not found');

  assert.equal((await asStudent(request(app).get('/api/facilities/not-a-uuid'))).status, 404);
  assert.equal((await asStudent(request(app).get('/api/facilities/11111111-0000-4000-8000-000000000099'))).status, 404);
});
