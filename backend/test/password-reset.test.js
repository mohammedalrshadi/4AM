import { test } from 'node:test';
import assert from 'node:assert/strict';
import { setup } from './helpers.js';
import { SAMPLE_PASSWORD } from '../src/services/mockServices.js';

const EMAIL = 'student@graduate.utm.my';
const MINUTE = 60 * 1000;
const forgot = (req, email = EMAIL) => req().post('/api/auth/forgot').send({ email });
const reset = (req, token, password = 'New-password1') => req().post('/api/auth/reset').send({ token, password });
const login = (req, password) => req().post('/api/auth/login').send({ email: EMAIL, password });
const lastToken = (services) => services.outbox.at(-1).link.split('#token=')[1];

test('FR1.6 the link sets a new password and ends every session', async () => {
  const { req, as, services } = setup();
  const { session } = (await login(req, SAMPLE_PASSWORD)).body;
  assert.equal((await forgot(req, ` ${EMAIL.toUpperCase()} `)).status, 200);
  assert.equal(services.outbox[0].to, EMAIL);
  assert.equal((await reset(req, lastToken(services))).status, 200);

  assert.equal((await login(req, SAMPLE_PASSWORD)).status, 401);
  assert.equal((await login(req, 'New-password1')).status, 200);
  assert.equal((await as(session.accessToken).get('/api/auth/me')).status, 401);
  assert.equal((await req().post('/api/auth/refresh').send({ refreshToken: session.refreshToken })).status, 401);
  assert.equal((await as('student2-token').get('/api/auth/me')).status, 200);
});

test('FR1.6 the answer does not show whether an email has an account', async () => {
  const { req, services } = setup();
  const known = await forgot(req);
  const unknown = await forgot(req, 'nobody@graduate.utm.my');
  const again = await forgot(req);
  assert.deepEqual([unknown.status, unknown.body], [known.status, known.body]);
  assert.deepEqual([again.status, again.body], [known.status, known.body]);
  assert.equal(services.outbox.length, 1);
});

test('FR1.6 a link works once, for an hour, and a newer one replaces it', async () => {
  const { req, services, clock } = setup();
  await forgot(req);
  const first = lastToken(services);
  clock.t += 2 * MINUTE;
  await forgot(req);
  const second = lastToken(services);
  assert.equal((await reset(req, first)).body.code, 'RESET_LINK_INVALID');
  assert.equal((await reset(req, second)).status, 200);
  assert.equal((await reset(req, second)).body.code, 'RESET_LINK_INVALID');
  await forgot(req);
  clock.t += 2 * MINUTE;
  await forgot(req);
  clock.t += 60 * MINUTE;
  const late = await reset(req, lastToken(services));
  assert.deepEqual([late.status, late.body.code], [400, 'RESET_LINK_INVALID']);
  assert.ok(late.body.errorMs);
});

test('FR1.6 bad input is refused, and a password that is refused keeps the link', async () => {
  const { req, services } = setup();
  for (const [email, error] of [['', 'required'], [{ a: 1 }, 'required'], ['x', 'utm_email_only'], ['me@gmail.com', 'utm_email_only']]) {
    const res = await forgot(req, email);
    assert.deepEqual([res.status, res.body.fields], [400, { email: error }]);
  }
  await forgot(req);
  const token = lastToken(services);
  for (const [password, error] of [['', 'required'], [['x'], 'required'], ['short', 'password_too_short'], ['é'.repeat(37), 'password_too_long']]) {
    const res = await reset(req, token, password);
    assert.deepEqual([res.status, res.body.fields], [400, { password: error }]);
  }
  for (const bad of ['', undefined, { a: 1 }, 'x'.repeat(201), 'unknown']) {
    assert.equal((await reset(req, bad)).body.code, 'RESET_LINK_INVALID');
  }
  assert.equal((await reset(req, token)).status, 200);
});

test('FR1.6 a deleted account cannot come back through an old link', async () => {
  const { req, as, services } = setup();
  await forgot(req);
  await as('student-token').post('/api/account/delete', { password: SAMPLE_PASSWORD });
  assert.equal((await reset(req, lastToken(services))).body.code, 'RESET_LINK_INVALID');
});
