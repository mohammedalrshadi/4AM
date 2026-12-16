import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseRange } from '../src/services/mappers.js';
import { klParts, klToUtc, addDays } from '../src/time.js';

test('PostgreSQL tstzrange text is parsed to ISO times', () => {
  assert.deepEqual(parseRange('["2026-12-17 02:00:00+00","2026-12-17 03:00:00+00")'),
    { start: '2026-12-17T02:00:00.000Z', end: '2026-12-17T03:00:00.000Z' });
  assert.deepEqual(parseRange('["2026-12-17 10:00:00+08","2026-12-17 11:30:00.5+08")'),
    { start: '2026-12-17T02:00:00.000Z', end: '2026-12-17T03:30:00.500Z' });
});

test('FR3.4 Kuala Lumpur time helpers are UTC+8 with no daylight saving', () => {
  assert.equal(klToUtc('2026-06-01', 600), Date.parse('2026-06-01T02:00:00Z'));
  assert.deepEqual(klParts(Date.parse('2026-12-16T16:30:00Z')), { date: '2026-12-17', dow: 4, minutes: 30, seconds: 0 });
  assert.equal(addDays('2026-12-31', 1), '2027-01-01');
});
