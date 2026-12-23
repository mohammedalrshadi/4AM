// The text of each email. Every email has both languages, the user's own first.
const TIME_ZONE = 'Asia/Kuala_Lumpur';
const TEXT = {
  en: {
    locale: 'en-GB', hello: (name) => (name ? `Hi ${name},` : 'Hi,'), reference: 'Reference', reason: 'Cancelled by the sports office',
    'booking.confirmed': ['Booking confirmed'],
    'booking.cancelled': ['Booking cancelled'],
    'booking.reminder': ['Your booking starts soon'],
    'event.registered': ['You’re registered'],
    'event.waitlisted': ['You’re on the waitlist', 'If a place becomes free, you get it automatically and we’ll email you.'],
    'event.promoted': ['You have a place now', 'A place became free and it’s yours. If you can’t come, leave the event in the app so the next person gets it.'],
    'event.cancelled': ['Event cancelled'],
    'event.reminder': ['Your event starts soon'],
    bookings: 'See your bookings', event: 'See the event',
    closure: { haze: 'Haze', maintenance: 'Maintenance', event: 'Official event', public_holiday: 'Public holiday', exam_week: 'Exam week', other: 'Other' },
  },
  ms: {
    locale: 'ms-MY', hello: (name) => (name ? `Hai ${name},` : 'Hai,'), reference: 'Rujukan', reason: 'Dibatalkan oleh pejabat sukan',
    'booking.confirmed': ['Tempahan disahkan'],
    'booking.cancelled': ['Tempahan dibatalkan'],
    'booking.reminder': ['Tempahan anda akan bermula tidak lama lagi'],
    'event.registered': ['Anda berdaftar'],
    'event.waitlisted': ['Anda dalam senarai menunggu', 'Jika ada tempat kosong, anda akan mendapatnya secara automatik dan kami akan menghantar e-mel.'],
    'event.promoted': ['Anda kini mendapat tempat', 'Ada tempat kosong dan tempat itu kini milik anda. Jika anda tidak dapat hadir, tarik diri daripada acara dalam aplikasi supaya orang seterusnya mendapat tempat.'],
    'event.cancelled': ['Acara dibatalkan'],
    'event.reminder': ['Acara anda akan bermula tidak lama lagi'],
    bookings: 'Lihat tempahan anda', event: 'Lihat acara',
    closure: { haze: 'Jerebu', maintenance: 'Penyelenggaraan', event: 'Acara rasmi', public_holiday: 'Cuti umum', exam_week: 'Minggu peperiksaan', other: 'Lain-lain' },
  },
};
export const EMAIL_KINDS = Object.keys(TEXT.en).filter((k) => k.includes('.'));

const escape = (s) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

// create_closure (002) stores the reason as "Closure: haze: note".
function reasonText(reason, t) {
  const [, category, note] = /^Closure: (\w+)(?:: ([\s\S]+))?$/.exec(reason) ?? [];
  if (!t.closure[category]) return reason;
  return note ? `${t.closure[category]}: ${note}` : t.closure[category];
}

function when({ start, end }, locale) {
  const format = (iso, options) => new Intl.DateTimeFormat(locale, { timeZone: TIME_ZONE, ...options }).format(new Date(iso));
  const time = (iso) => format(iso, { hour: '2-digit', minute: '2-digit', hour12: false });
  return `${format(start, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}, ${time(start)}–${time(end)}`;
}

// `item` is one entry of claim_emails (database/migrations/009).
export function buildEmail(item, appUrl) {
  const languages = item.language === 'ms' ? ['ms', 'en'] : ['en', 'ms'];
  const link = item.event_id ? `${appUrl}/events/${item.event_id}` : `${appUrl}/my-bookings`;
  const parts = languages.map((lang) => {
    const t = TEXT[lang];
    const [heading, extra] = t[item.kind];
    const facility = item[`facility_${lang}`];
    return {
      lang, hello: t.hello(item.name), heading, linkText: item.event_id ? t.event : t.bookings,
      lines: [
        item.event_id ? `${item[`title_${lang}`]}, ${facility}` : facility,
        when(item, t.locale),
        item.reference && `${t.reference}: ${item.reference}`,
        item.reason && `${t.reason}: ${reasonText(item.reason, t)}`,
        extra,
      ].filter(Boolean),
    };
  });
  const [first] = languages;
  return {
    to: { email: item.email, ...(item.name ? { name: item.name } : {}) },
    subject: `${parts[0].heading}: ${item[`${item.event_id ? 'title' : 'facility'}_${first}`]}`.replace(/\s+/g, ' '),
    text: parts.map((p) => [p.hello, '', p.heading, ...p.lines, `${p.linkText}: ${link}`].join('\n')).join('\n\n---\n\n'),
    html: `<div style="font-family: Arial, sans-serif; font-size: 16px; line-height: 1.5; color: #14233a; max-width: 520px;">
<p style="font-size: 20px;"><strong>4Sport</strong></p>
${parts.map((p) => `<div lang="${p.lang}"><p>${escape(p.hello)}</p>
<p><strong>${escape(p.heading)}</strong><br>${p.lines.map(escape).join('<br>')}</p>
<p><a href="${escape(link)}" style="color: #14663f;">${escape(p.linkText)}</a></p></div>`).join('\n<hr style="border: 0; border-top: 1px solid #d9ddd2;">\n')}
</div>`,
  };
}
