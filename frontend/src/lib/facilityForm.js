// US20: turns a facility into form values and back into the changes to send.
// Only what the admin edited is sent, so two admins working on different
// settings of one facility don't overwrite each other.
export const WEEK = [1, 2, 3, 4, 5, 6, 0]; // Monday first

const TEXT = ['nameEn', 'nameMs', 'descriptionEn', 'descriptionMs', 'location', 'source', 'contactEmail', 'contactPhone'];
const FLAGS = ['active', 'indoor', 'existenceConfirmed', 'detailsConfirmed'];
const NUMBERS = ['courtCount', 'slotMinutes', 'maxSlotsPerBooking', 'advanceDays', 'maxActiveBookings'];

export function toForm(f) {
  return {
    nameEn: f.name.en, nameMs: f.name.ms,
    descriptionEn: f.description.en, descriptionMs: f.description.ms,
    location: f.location, source: f.source,
    contactEmail: f.contact.email ?? '', contactPhone: f.contact.phone ?? '',
    active: f.active, indoor: f.indoor,
    existenceConfirmed: f.existenceConfirmed, detailsConfirmed: f.detailsConfirmed,
    courtCount: String(f.courtCount ?? ''),
    slotMinutes: String(f.rules.slotMinutes),
    maxSlotsPerBooking: String(f.rules.maxSlotsPerBooking),
    advanceDays: String(f.rules.advanceDays),
    maxActiveBookings: String(f.rules.maxActiveBookings),
    cancelCutoffHours: String(f.rules.cancelCutoffMinutes / 60),
    hours: WEEK.map((dayOfWeek) => {
      const h = f.operatingHours.find((x) => x.dayOfWeek === dayOfWeek);
      return { dayOfWeek, open: Boolean(h), openTime: h?.openTime ?? '08:00', closeTime: h?.closeTime ?? '22:00' };
    }),
  };
}

const number = (s) => (s.trim() === '' ? null : Number(s));
const openDays = (hours) => hours.filter((h) => h.open).map(({ dayOfWeek, openTime, closeTime }) => ({ dayOfWeek, openTime, closeTime }));

// Returns null when nothing has changed.
export function toUpdate(before, after) {
  const settings = {};
  for (const k of [...TEXT, ...FLAGS]) if (after[k] !== before[k]) settings[k] = after[k];
  for (const k of NUMBERS) if (number(after[k]) !== number(before[k])) settings[k] = number(after[k]);
  if (number(after.cancelCutoffHours) !== number(before.cancelCutoffHours)) {
    const hours = number(after.cancelCutoffHours);
    settings.cancelCutoffMinutes = hours === null ? null : Math.round(hours * 60);
  }
  const update = {};
  if (Object.keys(settings).length) update.settings = settings;
  if (JSON.stringify(openDays(after.hours)) !== JSON.stringify(openDays(before.hours))) update.hours = openDays(after.hours);
  return Object.keys(update).length ? update : null;
}

// US21: only the days that differ between two weeks, for the activity log.
export function changedDays({ from, to }) {
  const text = (week, day) => {
    const h = week.find((x) => x.dayOfWeek === day);
    return h ? `${h.openTime}–${h.closeTime}` : null;
  };
  return WEEK.map((day) => ({ day, from: text(from, day), to: text(to, day) })).filter((d) => d.from !== d.to);
}
