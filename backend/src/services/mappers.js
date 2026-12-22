const hhmm = (t) => (typeof t === 'string' ? t.slice(0, 5) : t);

export function closureApplies(closure, facility) {
  return closure.active !== false && (
    closure.scope === 'all'
    || (closure.scope === 'facility' && closure.facility_id === facility.id)
    || (closure.scope === 'outdoor' && !facility.indoor)
  );
}

// Facility row (snake_case, as stored) → API shape. `closures` are active
// closures; the one covering "now" sets the Open/Closed status (FR2.1).
export function mapFacility(row, closures = [], now = Date.now()) {
  const current = closures.find((c) => closureApplies(c, row) && Date.parse(c.start) <= now && now < Date.parse(c.end));
  const facility = {
    id: row.id,
    name: { en: row.name_en, ms: row.name_ms },
    sports: row.sports,
    site: row.site,
    location: row.location,
    description: { en: row.description_en, ms: row.description_ms },
    indoor: row.indoor,
    courtCount: row.court_count ?? null,
    managingUnit: row.managing_unit,
    contact: { email: row.contact_email, phone: row.contact_phone },
    source: row.source,
    existenceConfirmed: row.existence_confirmed,
    detailsConfirmed: row.details_confirmed,
    rules: {
      slotMinutes: row.slot_minutes,
      maxSlotsPerBooking: row.max_slots_per_booking,
      advanceDays: row.advance_days,
      maxActiveBookings: row.max_active_bookings,
      cancelCutoffMinutes: row.cancel_cutoff_minutes,
    },
    imageUrl: row.image_url ?? null,
    status: current
      ? { open: false, reason: current.reason_category, note: current.note, until: current.end }
      : { open: true },
  };
  if (row.operating_hours) {
    facility.operatingHours = row.operating_hours
      .map((h) => ({ dayOfWeek: h.day_of_week, openTime: hhmm(h.open_time), closeTime: hhmm(h.close_time) }))
      .sort((a, b) => a.dayOfWeek - b.dayOfWeek);
  }
  return facility;
}

export function mapBooking(row) {
  return {
    id: row.id,
    reference: row.reference,
    facilityId: row.facility_id,
    facilityName: row.facilities ? { en: row.facilities.name_en, ms: row.facilities.name_ms } : undefined,
    start: row.start,
    end: row.end,
    status: row.status,
    createdAt: row.created_at,
    cancelledAt: row.cancelled_at ?? null,
    cancelReason: row.cancel_reason ?? null,
    // Also true when the admin who cancelled it has since deleted their account.
    cancelledByOther: row.status === 'cancelled' && row.cancelled_by !== row.user_id,
    cancelCutoffMinutes: row.facilities?.cancel_cutoff_minutes,
  };
}

// Admin view only: who holds the booking, so the sports office can contact them.
// `holder` is null when that account has been deleted.
export function mapAdminBooking(row) {
  return { ...mapBooking(row), holder: row.holder ? { name: row.holder.full_name, email: row.holder.email } : null };
}

export function mapClosure(row) {
  return {
    id: row.id,
    scope: row.scope,
    facilityId: row.facility_id,
    start: row.start,
    end: row.end,
    reasonCategory: row.reason_category,
    note: row.note,
    active: row.active,
  };
}

// PostgreSQL tstzrange text, e.g. ["2026-12-17 10:00:00+00","2026-12-17 11:00:00+00")
export function parseRange(range) {
  const m = /^[[(]"?([^",]+)"?,"?([^")]+)"?[)\]]$/.exec(String(range));
  if (!m) return { start: null, end: null };
  const iso = (s) => new Date(s.replace(' ', 'T').replace(/([+-]\d{2})$/, '$1:00')).toISOString();
  return { start: iso(m[1]), end: iso(m[2]) };
}
