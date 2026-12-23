import { addDays } from './time.js';

// US19: periods the dashboard offers. Past ones end yesterday, so only whole
// days are compared; bookings can be made for up to a week ahead.
export const PERIODS = ['last7', 'last30', 'last90', 'next7'];
export function periodDates(period, today) {
  if (period === 'next7') return { from: today, to: addDays(today, 7) };
  return { from: addDays(today, -Number(period.slice(4))), to: addDays(today, -1) };
}

const sum = (rows, of) => rows.reduce((total, row) => total + of(row), 0);
export const cancelledTotal = (c) => c.user + c.office + c.closure;

// Adds up the report's facilities into one set of figures.
export function totals(facilities) {
  const hours = new Map();
  for (const h of facilities.flatMap((f) => f.hours)) {
    const row = hours.get(h.hour) ?? { hour: h.hour, openMinutes: 0, usedMinutes: 0 };
    row.openMinutes += h.openMinutes;
    row.usedMinutes += h.usedMinutes;
    hours.set(h.hour, row);
  }
  const byHour = [...hours.values()].sort((a, b) => a.hour - b.hour);
  return {
    hours: byHour,
    openMinutes: sum(byHour, (h) => h.openMinutes),
    usedMinutes: sum(byHour, (h) => h.usedMinutes),
    events: sum(facilities, (f) => f.events),
    bookings: sum(facilities, (f) => f.bookings),
    cancelled: {
      user: sum(facilities, (f) => f.cancelled.user),
      office: sum(facilities, (f) => f.cancelled.office),
      closure: sum(facilities, (f) => f.cancelled.closure),
    },
  };
}

export const share = (part, whole) => (whole ? part / whole : 0);
export function percent(part, whole) {
  if (!whole) return '–';
  const p = share(part, whole) * 100;
  return p > 0 && p < 1 ? '<1%' : `${Math.round(p)}%`;
}
export const inHours = (minutes) => String(Math.round(minutes / 6) / 10);

// The top of the chart's scale: the first round step that fits the tallest column.
export const axisTop = (rows) =>
  [0.1, 0.2, 0.5, 1].find((step) => rows.every((r) => share(r.usedMinutes, r.openMinutes) <= step)) ?? 1;
