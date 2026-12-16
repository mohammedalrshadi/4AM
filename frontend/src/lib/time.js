// All times are shown in Malaysia time whatever the device's time zone (FR3.4).
export const TIME_ZONE = 'Asia/Kuala_Lumpur';
const OFFSET_MS = 8 * 3600 * 1000; // UTC+8, no daylight saving

export const klToday = (now = Date.now()) => new Date(now + OFFSET_MS).toISOString().slice(0, 10);
export const addDays = (date, n) => new Date(Date.parse(`${date}T00:00:00Z`) + n * 86400000).toISOString().slice(0, 10);
export const dayOfWeek = (date) => new Date(`${date}T00:00:00Z`).getUTCDay();
const locale = (lang) => (lang === 'ms' ? 'ms-MY' : 'en-MY');

export function formatTime(iso, lang = 'en') {
  return new Intl.DateTimeFormat(locale(lang), { timeZone: TIME_ZONE, hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date(iso));
}

export function formatDate(isoOrDate, lang = 'en', opts = {}) {
  const d = /^\d{4}-\d{2}-\d{2}$/.test(isoOrDate) ? new Date(`${isoOrDate}T12:00:00+08:00`) : new Date(isoOrDate);
  return new Intl.DateTimeFormat(locale(lang), { timeZone: TIME_ZONE, weekday: 'short', day: 'numeric', month: 'short', ...opts }).format(d);
}

// '2026-12-17T10:00' typed in a datetime-local input → ISO with +08:00
export const localInputToIso = (value) => (value ? new Date(`${value}:00+08:00`).toISOString() : '');
export const isoToLocalInput = (iso) => new Date(Date.parse(iso) + OFFSET_MS).toISOString().slice(0, 16);
