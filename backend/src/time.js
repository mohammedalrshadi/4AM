import { DATE_RE } from './constants.js';

// Malaysia is UTC+8 all year (no daylight saving), so local Kuala Lumpur
// time is a fixed offset from UTC (FR3.4).
const OFFSET_MS = 8 * 60 * 60 * 1000;

// A real calendar date: '2026-02-30' has the right shape but is refused.
export function isDate(date) {
  if (!DATE_RE.test(date)) return false;
  const ms = Date.parse(`${date}T00:00:00Z`);
  return !Number.isNaN(ms) && new Date(ms).toISOString().slice(0, 10) === date;
}

export function klDate(ms = Date.now()) {
  return new Date(ms + OFFSET_MS).toISOString().slice(0, 10);
}

export function klParts(ms) {
  const d = new Date(ms + OFFSET_MS);
  return {
    date: d.toISOString().slice(0, 10),
    dow: d.getUTCDay(),
    minutes: d.getUTCHours() * 60 + d.getUTCMinutes(),
    seconds: d.getUTCSeconds() + d.getUTCMilliseconds() / 1000,
  };
}

// 'YYYY-MM-DD' + minutes after local midnight → UTC epoch ms
export const klToUtc = (date, minutes = 0) => Date.parse(`${date}T00:00:00+08:00`) + minutes * 60000;

// An instant as Malaysian local time with its offset: 2026-12-17T10:00:00+08:00
export const klIso = (iso) => (iso ? `${new Date(Date.parse(iso) + OFFSET_MS).toISOString().slice(0, 19)}+08:00` : null);

export const addDays = (date, n) => klDate(klToUtc(date) + n * 86400000);

export const dayOfWeek = (date) => new Date(`${date}T00:00:00Z`).getUTCDay();

export const toMinutes = (hhmm) => {
  const [h, m] = String(hhmm).split(':').map(Number);
  return h * 60 + m;
};
