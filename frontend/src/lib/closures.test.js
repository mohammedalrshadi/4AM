import { expect, it } from 'vitest';
import { closureErrors } from './closures.js';

it('US15 a closure is checked before the admin is asked to confirm it', () => {
  const ok = { scope: 'outdoor', facilityId: '', start: '2026-12-25T08:00', end: '2026-12-25T22:00' };
  expect(closureErrors(ok)).toEqual({});
  expect(closureErrors({ ...ok, end: '2026-12-25T08:00' })).toEqual({ end: 'end_before_start' });
  expect(closureErrors({ ...ok, start: '', end: '' })).toEqual({ start: 'invalid_time', end: 'invalid_time' });
  expect(closureErrors({ ...ok, scope: 'facility' })).toEqual({ facilityId: 'required' });
});
