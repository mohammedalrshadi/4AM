import { describe, expect, it } from 'vitest';
import { canLeave, comingUp, eventChanges, eventState, eventToForm, newEventBody } from './events.js';

const at = (s) => Date.parse(`2026-12-20T${s}:00+08:00`);
const event = {
  id: 'e', title: { en: 'Cup', ms: 'Piala' }, description: { en: '', ms: '' }, status: 'published', capacity: 2, registered: 1, myStatus: null,
  start: '2026-12-20T02:00:00.000Z', end: '2026-12-20T04:00:00.000Z', registrationDeadline: '2026-12-20T00:00:00.000Z',
};

describe('F6 events', () => {
  it('US18 shows whether people can still register', () => {
    expect(eventState(event, at('07:59'))).toBe('open');
    expect(eventState({ ...event, registered: 2 }, at('07:59'))).toBe('full');
    expect(eventState(event, at('08:00'))).toBe('closed');
    expect(eventState(event, at('10:00'))).toBe('started');
    expect(eventState(event, at('12:00'))).toBe('ended');
    expect(eventState({ ...event, status: 'cancelled' }, at('07:59'))).toBe('cancelled');
  });
  it('US18 people can leave after the deadline but not after the start', () => {
    const mine = { ...event, myStatus: 'waitlisted' };
    expect(canLeave(mine, at('09:59'))).toBe(true);
    expect(canLeave(mine, at('10:00'))).toBe(false);
    expect(canLeave(event, at('07:00'))).toBe(false);
    expect(canLeave({ ...mine, status: 'cancelled' }, at('07:00'))).toBe(false);
  });
  it('the home page lists only what the user has joined or booked, soonest first', () => {
    const b = { id: 'b', start: '2026-12-21T02:00:00.000Z' };
    expect(comingUp([b], [event, { ...event, id: 'mine', myStatus: 'registered' }]).map((x) => x.key)).toEqual(['e-mine', 'b-b']);
    expect(comingUp([b, { ...b, id: 'c' }], [], 1)).toHaveLength(1);
  });
  it('US17 sends Malaysia time, and only what was changed when editing', () => {
    const form = eventToForm(event);
    expect(form.registrationDeadline).toBe('2026-12-20T08:00');
    expect(eventChanges(form, { ...form })).toBeNull();
    expect(eventChanges(form, { ...form, capacity: '5', registrationDeadline: '2026-12-19T18:00' }))
      .toEqual({ capacity: 5, registrationDeadline: '2026-12-19T10:00:00.000Z' });
    expect(eventChanges(form, { ...form, capacity: '' })).toEqual({ capacity: null });
    expect(newEventBody({ ...form, start: '2026-12-20T10:00', end: '', capacity: '2' }))
      .toMatchObject({ start: '2026-12-20T02:00:00.000Z', end: '', capacity: 2 });
  });
});
