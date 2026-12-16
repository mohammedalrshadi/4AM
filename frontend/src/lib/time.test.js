import { describe, expect, it } from 'vitest';
import { addDays, formatTime, formatDate, klToday, localInputToIso, isoToLocalInput } from './time.js';

describe('FR3.4 Malaysia time', () => {
  it('formats a 10:00+08 slot as 10:00 regardless of device time zone', () => {
    expect(formatTime('2026-12-17T02:00:00.000Z')).toBe('10:00');
  });
  it('gives today in Kuala Lumpur, not UTC', () => {
    expect(klToday(Date.parse('2026-12-16T17:00:00Z'))).toBe('2026-12-17');
  });
  it('adds days across month ends', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
  });
  it('formats dates in both languages', () => {
    expect(formatDate('2026-12-17', 'en')).toMatch(/17/);
    expect(formatDate('2026-12-17', 'ms')).toMatch(/Dis/);
  });
  it('round-trips datetime-local values as Malaysia time', () => {
    expect(localInputToIso('2026-12-17T08:00')).toBe('2026-12-17T00:00:00.000Z');
    expect(isoToLocalInput('2026-12-17T00:00:00.000Z')).toBe('2026-12-17T08:00');
  });
});
