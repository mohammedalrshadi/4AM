import { describe, expect, it } from 'vitest';
import { axisTop, inHours, percent, periodDates, totals } from './usage.js';

const facility = (hours, extra) => ({
  hours: hours.map(([hour, openMinutes, usedMinutes]) => ({ hour, openMinutes, usedMinutes })),
  events: 0, bookings: 0, cancelled: { user: 0, office: 0, closure: 0 }, ...extra,
});

describe('US19 dashboard figures', () => {
  it('past periods are whole days up to yesterday; the coming one covers every bookable day', () => {
    expect(periodDates('last7', '2027-01-03')).toEqual({ from: '2026-12-27', to: '2027-01-02' });
    expect(periodDates('last30', '2027-01-03')).toEqual({ from: '2026-12-04', to: '2027-01-02' });
    expect(periodDates('next7', '2026-12-30')).toEqual({ from: '2026-12-30', to: '2027-01-06' });
  });
  it('adds up facilities that open at different hours', () => {
    const t = totals([
      facility([[9, 60, 30], [10, 60, 0]], { events: 1, bookings: 3, cancelled: { user: 1, office: 0, closure: 1 } }),
      facility([[8, 60, 60], [9, 60, 60]], { bookings: 2, cancelled: { user: 0, office: 1, closure: 0 } }),
    ]);
    expect(t.hours).toEqual([
      { hour: 8, openMinutes: 60, usedMinutes: 60 }, { hour: 9, openMinutes: 120, usedMinutes: 90 }, { hour: 10, openMinutes: 60, usedMinutes: 0 },
    ]);
    expect(t).toMatchObject({ openMinutes: 240, usedMinutes: 150, events: 1, bookings: 5, cancelled: { user: 1, office: 1, closure: 1 } });
    expect(totals([])).toMatchObject({ hours: [], openMinutes: 0, bookings: 0 });
  });
  it('shows small shares and empty periods honestly', () => {
    expect([percent(0, 0), percent(0, 60), percent(1, 600), percent(30, 60), percent(60, 60)]).toEqual(['–', '0%', '<1%', '50%', '100%']);
    expect([inHours(0), inHours(90), inHours(100), inHours(6000)]).toEqual(['0', '1.5', '1.7', '100']);
    expect(axisTop([{ openMinutes: 60, usedMinutes: 3 }])).toBe(0.1);
    expect(axisTop([{ openMinutes: 60, usedMinutes: 3 }, { openMinutes: 60, usedMinutes: 31 }])).toBe(1);
    expect(axisTop([])).toBe(0.1);
  });
});
