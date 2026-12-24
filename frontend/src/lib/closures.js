// Checked before asking the admin to confirm; the API checks the same again.
export function closureErrors({ scope, facilityId, start, end }) {
  const errors = {};
  if (scope === 'facility' && !facilityId) errors.facilityId = 'required';
  if (!start) errors.start = 'invalid_time';
  if (!end) errors.end = 'invalid_time';
  else if (start && end <= start) errors.end = 'end_before_start'; // both are YYYY-MM-DDTHH:mm
  return errors;
}
