import { expect, it } from 'vitest';
import { cancelDeadline } from './bookings.js';

it('FR4.5 the cancellation deadline follows the facility\'s cut-off', () => {
  const start = '2026-12-23T02:00:00.000Z';
  expect(cancelDeadline({ start, cancelCutoffMinutes: 120 })).toBe('2026-12-23T00:00:00.000Z');
  expect(cancelDeadline({ start, cancelCutoffMinutes: 1440 })).toBe('2026-12-22T02:00:00.000Z');
  expect(cancelDeadline({ start, cancelCutoffMinutes: 0 })).toBe(start);
});
