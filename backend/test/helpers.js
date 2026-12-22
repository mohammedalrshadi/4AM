import request from 'supertest';
import { createApp } from '../src/app.js';
import { createMockServices } from '../src/services/mockServices.js';

// Fixed clock: Wednesday 16 Dec 2026, 10:00 in Kuala Lumpur.
export const NOW = Date.parse('2026-12-16T10:00:00+08:00');
export const TOMORROW = '2026-12-17';
export const at = (date, hhmm) => `${date}T${hhmm}:00+08:00`;
export const FUTSAL = '22222222-0000-4000-8000-000000000002';
export const FIELD = '22222222-0000-4000-8000-000000000001';
export const BADMINTON = '22222222-0000-4000-8000-000000000008';
export const SHARED = '22222222-0000-4000-8000-000000000003';

export function setup(opts = {}) {
  const clock = { t: NOW };
  const services = createMockServices({ now: () => clock.t, ...opts });
  const app = createApp({ services });
  const as = (token) => ({
    get: (url) => request(app).get(url).set('Authorization', `Bearer ${token}`),
    post: (url, body) => request(app).post(url).set('Authorization', `Bearer ${token}`).send(body ?? {}),
    patch: (url, body) => request(app).patch(url).set('Authorization', `Bearer ${token}`).send(body ?? {}),
  });
  return { app, services, clock, as, req: () => request(app) };
}
