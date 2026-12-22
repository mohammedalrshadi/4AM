import { test } from 'node:test';
import assert from 'node:assert/strict';
import { setup, NOW } from './helpers.js';

const HOUR = 3600 * 1000;
const signIn = async (req, email = 'student@graduate.utm.my') =>
  (await req().post('/api/auth/login').send({ email, password: 'Password123' })).body.session;
const refresh = (req, refreshToken) => req().post('/api/auth/refresh').send({ refreshToken });

test('US05 an expired session is renewed with its refresh token', async () => {
  const { req, as, clock } = setup();
  const session = await signIn(req);
  assert.ok(session.refreshToken);
  assert.equal(session.expiresAt * 1000, NOW + HOUR);

  clock.t = NOW + 2 * HOUR;
  assert.equal((await as(session.accessToken).get('/api/auth/me')).body.code, 'SESSION_EXPIRED');
  const res = await refresh(req, session.refreshToken);
  assert.equal(res.status, 200);
  assert.equal(res.body.session.expiresAt * 1000, NOW + 3 * HOUR);
  const me = await as(res.body.session.accessToken).get('/api/auth/me');
  assert.equal(me.body.user.email, 'student@graduate.utm.my');
});

test('US05 a refresh token works once, and a missing or unknown one is refused', async () => {
  const { req } = setup();
  const session = await signIn(req);
  assert.equal((await refresh(req, session.refreshToken)).status, 200);
  for (const bad of [session.refreshToken, 'ref-unknown', '', undefined, { a: 1 }]) {
    const res = await refresh(req, bad);
    assert.equal(res.status, 401);
    assert.equal(res.body.code, 'SESSION_EXPIRED');
  }
});

test('US05 each user gets their own session back when both refresh at once', async () => {
  const { req, as } = setup();
  const a = await signIn(req);
  const b = await signIn(req, 'staff@utm.my');
  const [ra, rb] = await Promise.all([refresh(req, a.refreshToken), refresh(req, b.refreshToken)]);
  assert.equal((await as(ra.body.session.accessToken).get('/api/auth/me')).body.user.role, 'student');
  assert.equal((await as(rb.body.session.accessToken).get('/api/auth/me')).body.user.role, 'staff');
});

test('signing out ends the session and its refresh token', async () => {
  const { req, as } = setup();
  const session = await signIn(req);
  assert.equal((await as(session.accessToken).post('/api/auth/logout')).status, 200);
  assert.equal((await as(session.accessToken).get('/api/auth/me')).status, 401);
  assert.equal((await refresh(req, session.refreshToken)).status, 401);
  assert.equal((await req().post('/api/auth/logout')).status, 401);
});
