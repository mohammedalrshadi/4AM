export const SPORTS = ['football', 'badminton', 'tennis', 'futsal', 'basketball', 'volleyball'];
export const SITES = ['utmkl_campus', 'kolej_siswa_jaya'];
export const ROLES = ['student', 'staff', 'admin'];
export const CLOSURE_SCOPES = ['facility', 'outdoor', 'all'];
export const CLOSURE_REASONS = ['haze', 'maintenance', 'event', 'public_holiday', 'exam_week', 'other'];
export const TIME_ZONE = 'Asia/Kuala_Lumpur';

export const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
// FR1.5: e.g. A24MJ3026 (letter, intake year, faculty code, 4 digits)
export const MATRIC_RE = /^[A-Z]\d{2}[A-Z]{2}\d{4}$/;

// FR1.1 / FR1.3: exact UTM domains; the role follows the domain.
export function roleForEmail(email) {
  const e = String(email || '').toLowerCase();
  if (/^[a-z0-9._%+-]+@graduate\.utm\.my$/.test(e)) return 'student';
  if (/^[a-z0-9._%+-]+@utm\.my$/.test(e)) return 'staff';
  return null;
}
