import { describe, expect, it } from 'vitest';
import { changedDays, toForm, toUpdate } from './facilityForm.js';

const facility = {
  name: { en: 'Court', ms: 'Gelanggang' }, description: { en: '', ms: '' }, location: 'KL', source: 'Map',
  contact: { email: null, phone: '03' }, active: true, indoor: false, existenceConfirmed: true, detailsConfirmed: false, courtCount: null,
  rules: { slotMinutes: 60, maxSlotsPerBooking: 2, advanceDays: 7, maxActiveBookings: 2, cancelCutoffMinutes: 90 },
  operatingHours: [{ dayOfWeek: 0, openTime: '08:00', closeTime: '19:00' }, { dayOfWeek: 1, openTime: '08:00', closeTime: '22:00' }],
};
const edit = (changes) => toUpdate(toForm(facility), { ...toForm(facility), ...changes });

describe('US20 facility form', () => {
  it('sends nothing when nothing changed', () => {
    expect(edit({})).toBeNull();
    expect(edit({ slotMinutes: '60 ' })).toBeNull();
  });
  it('sends only the settings that changed, with numbers as numbers', () => {
    expect(edit({ nameEn: 'New', slotMinutes: '90', detailsConfirmed: true, courtCount: '3' }))
      .toEqual({ settings: { nameEn: 'New', slotMinutes: 90, detailsConfirmed: true, courtCount: 3 } });
  });
  it('shows the cancellation cut-off in hours and sends minutes', () => {
    expect(toForm(facility).cancelCutoffHours).toBe('1.5');
    expect(edit({ cancelCutoffHours: '3' })).toEqual({ settings: { cancelCutoffMinutes: 180 } });
  });
  it('sends an emptied number as null, so the API can refuse it', () => {
    expect(edit({ advanceDays: '' })).toEqual({ settings: { advanceDays: null } });
  });
  it('lists the week from Monday and sends every open day when hours change', () => {
    const { hours } = toForm(facility);
    expect(hours.map((h) => h.dayOfWeek)).toEqual([1, 2, 3, 4, 5, 6, 0]);
    expect(hours.filter((h) => h.open).map((h) => h.dayOfWeek)).toEqual([1, 0]);
    const closed = hours.map((h) => (h.dayOfWeek === 0 ? { ...h, open: false } : h));
    expect(edit({ hours: closed })).toEqual({ hours: [{ dayOfWeek: 1, openTime: '08:00', closeTime: '22:00' }] });
  });
});

it('US21 the log shows only the days whose hours changed', () => {
  const from = facility.operatingHours;
  const to = [{ dayOfWeek: 1, openTime: '08:00', closeTime: '22:00' }, { dayOfWeek: 5, openTime: '15:00', closeTime: '22:00' }];
  expect(changedDays({ from, to })).toEqual([{ day: 5, from: null, to: '15:00–22:00' }, { day: 0, from: '08:00–19:00', to: null }]);
});
