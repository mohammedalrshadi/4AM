import { expect, it } from 'vitest';
import { translate } from '../i18n/I18nContext.jsx';
import { canCancelOnline, cancelDeadline, cancelReasonText } from './bookings.js';

it('US16 closure reasons are shown in the reader\'s language, and an admin\'s own words stay as written', () => {
  const ms = (key) => translate('ms', key);
  expect(cancelReasonText('Closure: haze: API 120', ms)).toBe('Jerebu: API 120');
  expect(cancelReasonText('Closure: exam_week', ms)).toBe('Minggu peperiksaan');
  expect(cancelReasonText('Closure: unknown', ms)).toBe('Closure: unknown');
  expect(cancelReasonText('Broken goalpost', ms)).toBe('Broken goalpost');
});

it('FR4.5 the cancellation deadline follows the facility\'s cut-off', () => {
  const start = '2026-12-23T02:00:00.000Z';
  expect(cancelDeadline({ start, cancelCutoffMinutes: 120 })).toBe('2026-12-23T00:00:00.000Z');
  expect(cancelDeadline({ start, cancelCutoffMinutes: 1440 })).toBe('2026-12-22T02:00:00.000Z');
  expect(cancelDeadline({ start, cancelCutoffMinutes: 0 })).toBe(start);
});

it('FR4.5 only administrators can cancel online after the cut-off', () => {
  const b = { start: '2026-12-23T02:00:00.000Z', cancelCutoffMinutes: 120 };
  const deadline = Date.parse('2026-12-23T00:00:00.000Z');
  expect(canCancelOnline(b, 'student', deadline)).toBe(true);
  expect(canCancelOnline(b, 'student', deadline + 1)).toBe(false);
  expect(canCancelOnline(b, 'admin', deadline + 1)).toBe(true);
});
