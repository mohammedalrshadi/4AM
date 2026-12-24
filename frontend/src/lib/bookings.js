// Closures store their reason as "Closure: haze: note" (create_closure in
// database/migrations). Show the category in the reader's language instead.
const CLOSURE_REASON = /^Closure: (haze|maintenance|event|public_holiday|exam_week|other)(?:: ([\s\S]+))?$/;
export function cancelReasonText(reason, t) {
  const m = CLOSURE_REASON.exec(reason);
  if (!m) return reason;
  return m[2] ? `${t(`reason.${m[1]}`)}: ${m[2]}` : t(`reason.${m[1]}`);
}

// FR4.5: the last moment a booking can be cancelled online, using that
// facility's own cut-off rather than a fixed two hours.
export const cancelDeadline = (b) => new Date(Date.parse(b.start) - b.cancelCutoffMinutes * 60000).toISOString();
// Administrators have no cut-off, as in cancel_booking in database/migrations.
export const canCancelOnline = (b, role, now = Date.now()) => role === 'admin' || now <= Date.parse(cancelDeadline(b));
