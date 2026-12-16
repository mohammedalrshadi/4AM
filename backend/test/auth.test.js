import { test } from 'node:test';
import assert from 'node:assert/strict';
import { setup } from './helpers.js';

const valid = { fullName: 'Nur Aisyah', email: 'aisyah@graduate.utm.my', password: 'Password123', matricNo: 'a24mj3099', acceptPrivacy: true };

test('TC01 login with valid credentials returns a session and the student role', async () => {
  const { req } = setup();
  const res = await req().post('/api/auth/login').send({ email: 'student@graduate.utm.my', password: 'Password123' });
  assert.equal(res.status, 200);
  assert.equal(res.body.user.role, 'student');
  assert.ok(res.body.session.accessToken);
});

test('TC02 wrong password and unknown email give the same generic bilingual error', async () => {
  const { req } = setup();
  const wrong = await req().post('/api/auth/login').send({ email: 'student@graduate.utm.my', password: 'nope-nope' });
  const unknown = await req().post('/api/auth/login').send({ email: 'ghost@utm.my', password: 'Password123' });
  assert.equal(wrong.status, 401);
  assert.deepEqual(wrong.body, unknown.body);
  assert.equal(wrong.body.code, 'BAD_CREDENTIALS');
  assert.match(wrong.body.errorMs, /kata laluan/);
});

test('TC03 empty fields and a bad email are rejected with field errors', async () => {
  const { req } = setup();
  const empty = await req().post('/api/auth/login').send({});
  assert.equal(empty.status, 400);
  assert.deepEqual(Object.keys(empty.body.fields).sort(), ['email', 'password']);
  const bad = await req().post('/api/auth/login').send({ email: 'abc@', password: 'x' });
  assert.equal(bad.body.fields.email, 'invalid_email');
});

test('FR1.1 only UTM email domains can register', async () => {
  const { req } = setup();
  for (const email of ['x@gmail.com', 'x@utm.my.evil.com', 'x@graduate.utm.my.co']) {
    const res = await req().post('/api/auth/register').send({ ...valid, email });
    assert.equal(res.status, 400, email);
    assert.equal(res.body.fields.email, 'utm_email_only');
  }
});

test('FR1.3 role follows the domain and is never taken from the request', async () => {
  const { req } = setup();
  const student = await req().post('/api/auth/register').send({ ...valid, role: 'admin' });
  assert.equal(student.status, 201);
  assert.equal(student.body.role, 'student');
  const staff = await req().post('/api/auth/register').send({ ...valid, email: 'lim@utm.my', matricNo: '' });
  assert.equal(staff.body.role, 'staff');
});

test('FR1.5 matric number is optional but must match the UTM format', async () => {
  const { req, services } = setup();
  assert.equal((await req().post('/api/auth/register').send({ ...valid, matricNo: '24MJ3026' })).body.fields.matricNo, 'invalid_matric');
  assert.equal((await req().post('/api/auth/register').send({ ...valid, matricNo: '' })).status, 201);
  assert.equal(services.calls.signUp[0].matricNo, null);
});

test('NFR-P2 registration requires accepting the privacy notice', async () => {
  const { req } = setup();
  const res = await req().post('/api/auth/register').send({ ...valid, acceptPrivacy: false });
  assert.equal(res.body.fields.acceptPrivacy, 'required');
});

test('duplicate email gives 409', async () => {
  const { req } = setup();
  const res = await req().post('/api/auth/register').send({ ...valid, email: 'student@graduate.utm.my' });
  assert.equal(res.status, 409);
  assert.equal(res.body.code, 'EMAIL_TAKEN');
});

test('TC05 no token 401, student/staff on admin route 403, admin 200', async () => {
  const { req, as } = setup();
  assert.equal((await req().get('/api/admin/status')).status, 401);
  assert.equal((await as('bad').get('/api/auth/me')).status, 401);
  assert.equal((await as('student-token').get('/api/admin/status')).status, 403);
  assert.equal((await as('staff-token').get('/api/admin/status')).status, 403);
  assert.equal((await as('admin-token').get('/api/admin/status')).status, 200);
});

test('malformed JSON gives 400 and unknown API routes give 404', async () => {
  const { req } = setup();
  assert.equal((await req().post('/api/auth/login').set('Content-Type', 'application/json').send('{"email":')).status, 400);
  assert.equal((await req().get('/api/nothing')).status, 404);
  assert.equal((await req().get('/api/health')).status, 200);
});
