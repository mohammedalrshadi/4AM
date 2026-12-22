import { describe, expect, it, vi } from 'vitest';
import { createSessionStore, STORAGE_KEY } from './session.js';

const T0 = Date.parse('2026-12-22T10:00:00+08:00');
const MIN = 60 * 1000;
const session = (n, minutes = 60) => ({ accessToken: `a${n}`, refreshToken: `r${n}`, expiresAt: (T0 + minutes * MIN) / 1000, userId: 'u' });
const apiError = (status) => Object.assign(new Error('api'), { status });

function setup({ stored = session(1), renew = vi.fn(async () => session(2, 180)) } = {}) {
  const data = new Map(stored ? [[STORAGE_KEY, JSON.stringify(stored)]] : []);
  const storage = { getItem: (k) => data.get(k) ?? null, setItem: (k, v) => data.set(k, v), removeItem: (k) => data.delete(k) };
  const clock = { t: T0 };
  const make = () => createSessionStore({ storage, renew, now: () => clock.t });
  return { store: make(), make, renew, clock, data };
}

describe('US05 staying signed in', () => {
  it('uses the stored session while it is valid', async () => {
    const { store, renew } = setup();
    expect((await store.fresh()).accessToken).toBe('a1');
    expect(renew).not.toHaveBeenCalled();
  });

  it('renews just before the hour is up, and after it', async () => {
    for (const minutes of [59.5, 90]) {
      const { store, renew, clock } = setup();
      clock.t = T0 + minutes * MIN;
      expect((await store.fresh()).accessToken).toBe('a2');
      expect(renew).toHaveBeenCalledWith('r1');
      expect(store.get().refreshToken).toBe('r2');
    }
  });

  it('sends one renewal when several requests need it at once', async () => {
    const { store, renew, clock } = setup();
    clock.t = T0 + 90 * MIN;
    const all = await Promise.all([store.fresh(), store.fresh(), store.fresh()]);
    expect(all.map((s) => s.accessToken)).toEqual(['a2', 'a2', 'a2']);
    expect(renew).toHaveBeenCalledTimes(1);
  });

  it('renews when the API refuses a token that looked valid', async () => {
    const { store } = setup();
    expect((await store.fresh('a1')).accessToken).toBe('a2');
  });

  it('uses the session another tab has just renewed', async () => {
    const { store, make, renew } = setup();
    make().set(session(5, 120));
    expect((await store.fresh('a1')).accessToken).toBe('a5');
    expect(renew).not.toHaveBeenCalled();
  });

  it('signs out when the refresh token is refused', async () => {
    const { store, clock, data } = setup({ renew: vi.fn(async () => { throw apiError(401); }) });
    const seen = vi.fn();
    store.subscribe(seen);
    clock.t = T0 + 90 * MIN;
    expect(await store.fresh()).toBeNull();
    expect(data.size).toBe(0);
    expect(seen).toHaveBeenCalledWith(null);
  });

  it('keeps the session when the API cannot be reached', async () => {
    const { store, clock } = setup({ renew: vi.fn(async () => { throw apiError(0); }) });
    clock.t = T0 + 59.5 * MIN;
    expect((await store.fresh()).accessToken).toBe('a1');
    clock.t = T0 + 90 * MIN;
    await expect(store.fresh()).rejects.toThrow();
    expect(store.get().refreshToken).toBe('r1');
  });

  it('does not sign back in if the user signs out during a renewal', async () => {
    let finish;
    const { store, clock } = setup({ renew: () => new Promise((r) => { finish = r; }) });
    clock.t = T0 + 90 * MIN;
    const p = store.fresh();
    store.set(null);
    finish(session(2, 180));
    expect(await p).toBeNull();
    expect(store.get()).toBeNull();
  });

  it('drops an expired session that has no refresh token, and corrupt data', () => {
    const { refreshToken, ...old } = session(1, -5);
    expect(setup({ stored: old }).store.get()).toBeNull();
    const { store, data } = setup();
    data.set(STORAGE_KEY, '{oops');
    expect(store.get()).toBeNull();
  });
});
