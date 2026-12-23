import { isoToLocalInput, localInputToIso } from './time.js';

// F6: where an event stands right now. `full` still takes people on the waitlist.
export function eventState(e, now = Date.now()) {
  if (e.status === 'cancelled') return 'cancelled';
  if (Date.parse(e.end) <= now) return 'ended';
  if (Date.parse(e.start) <= now) return 'started';
  if (Date.parse(e.registrationDeadline) <= now) return 'closed';
  return e.registered >= e.capacity ? 'full' : 'open';
}

export const canLeave = (e, now = Date.now()) =>
  Boolean(e.myStatus) && e.status !== 'cancelled' && Date.parse(e.start) > now;

// Home page: the user's next bookings and events, soonest first.
export function comingUp(bookings, events, limit = 3) {
  return [
    ...bookings.map((b) => ({ key: `b-${b.id}`, booking: b, start: b.start })),
    ...events.filter((e) => e.myStatus).map((e) => ({ key: `e-${e.id}`, event: e, start: e.start })),
  ].sort((a, b) => Date.parse(a.start) - Date.parse(b.start)).slice(0, limit);
}

const TEXT = ['titleEn', 'titleMs', 'descriptionEn', 'descriptionMs'];
const capacityOf = (form) => (form.capacity.trim() === '' ? null : Number(form.capacity));

export function eventToForm(e) {
  return {
    titleEn: e.title.en, titleMs: e.title.ms, descriptionEn: e.description.en, descriptionMs: e.description.ms,
    capacity: String(e.capacity), registrationDeadline: isoToLocalInput(e.registrationDeadline),
  };
}

export const newEventBody = (form) => ({
  ...form,
  capacity: capacityOf(form),
  start: localInputToIso(form.start),
  end: localInputToIso(form.end),
  registrationDeadline: localInputToIso(form.registrationDeadline),
});

// Only what the admin changed, or null.
export function eventChanges(before, after) {
  const changes = {};
  for (const k of TEXT) if (after[k] !== before[k]) changes[k] = after[k];
  if (capacityOf(after) !== capacityOf(before)) changes.capacity = capacityOf(after);
  if (after.registrationDeadline !== before.registrationDeadline) changes.registrationDeadline = localInputToIso(after.registrationDeadline);
  return Object.keys(changes).length ? changes : null;
}
