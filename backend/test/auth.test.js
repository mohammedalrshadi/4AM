import { test } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { createMockServices } from '../src/services/mockServices.js';

const setup = () => {
  const services = createMockServices();
  return { services, app: createApp({ services }) };
};

test('TC01 login with valid credentials returns a session and the student role', async () => {
  const { app } = setup();
  const res = await request(app).post('/api/auth/login').send({ email: 'student@graduate.utm.my', password: 'Password123' });
  assert.equal(res.status, 200);
  assert.equal(res.body.user.role, 'student');
  assert.ok(res.body.session.accessToken);
});

test('TC02 wrong password and unknown email give the same generic error', async () => {
  const { app } = setup();
  const wrong = await request(app).post('/api/auth/login').send({ email: 'student@graduate.utm.my', password: 'nope-nope' });
  const unknown = await request(app).post('/api/auth/login').send({ email: 'ghost@utm.my', password: 'Password123' });
  assert.equal(wrong.status, 401);
  assert.equal(unknown.status, 401);
  assert.equal(wrong.body.error, 'Email or password is incorrect');
  assert.deepEqual(wrong.body, unknown.body);
  assert.equal(wrong.body.session, undefined);
});

test('TC03 empty fields and a bad email are rejected with field errors', async () => {
  const { app } = setup();
  const empty = await request(app).post('/api/auth/login').send({});
  assert.equal(empty.status, 400);
  assert.ok(empty.body.fields.email && empty.body.fields.password);
  const bad = await request(app).post('/api/auth/login').send({ email: 'abc@', password: 'x' });
  assert.equal(bad.status, 400);
  assert.equal(bad.body.fields.email, 'Enter a valid email address');
});

test('TC04 registration never passes a role from the request', async () => {
  const { app, services } = setup();
  const res = await request(app).post('/api/auth/register').send({
    fullName: 'New User', email: 'New@Graduate.utm.my', password: 'Password123', matricOrStaffNo: 'A24MJ9999', role: 'admin',
  });
  assert.equal(res.status, 201);
  assert.equal(services.calls.signUp.length, 1);
  assert.equal(services.calls.signUp[0].role, undefined);
  assert.equal(services.calls.signUp[0].email, 'new@graduate.utm.my');
});

test('registration validates name, matric number and password length', async () => {
  const { app } = setup();
  const res = await request(app).post('/api/auth/register').send({ email: 'a@utm.my', password: 'short' });
  assert.equal(res.status, 400);
  assert.ok(res.body.fields.fullName && res.body.fields.matricOrStaffNo && res.body.fields.password);
});

test('GET /me returns the profile for a valid token', async () => {
  const { app } = setup();
  const res = await request(app).get('/api/auth/me').set('Authorization', 'Bearer staff-token');
  assert.equal(res.status, 200);
  assert.equal(res.body.user.role, 'staff');
});

test('TC05 no token gives 401, a student or staff token on an admin route gives 403', async () => {
  const { app } = setup();
  assert.equal((await request(app).get('/api/admin/status')).status, 401);
  assert.equal((await request(app).get('/api/auth/me').set('Authorization', 'Bearer bad')).status, 401);
  assert.equal((await request(app).get('/api/admin/status').set('Authorization', 'Bearer student-token')).status, 403);
  assert.equal((await request(app).get('/api/admin/status').set('Authorization', 'Bearer staff-token')).status, 403);
  const admin = await request(app).get('/api/admin/status').set('Authorization', 'Bearer admin-token');
  assert.equal(admin.status, 200);
  assert.equal(admin.body.ok, true);
});

test('malformed JSON gives 400 and unknown API routes give 404', async () => {
  const { app } = setup();
  const bad = await request(app).post('/api/auth/login').set('Content-Type', 'application/json').send('{"email":');
  assert.equal(bad.status, 400);
  assert.equal((await request(app).get('/api/nothing')).status, 404);
  assert.equal((await request(app).get('/api/health')).status, 200);
});
