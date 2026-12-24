// Error codes shared by the database functions and the API, with HTTP status
// and bilingual messages (FR4.3, NFR-U3).
export const MESSAGES = {
  INVALID_INPUT:            [400, 'Please check the highlighted fields.', 'Sila semak ruangan yang ditanda.'],
  AUTH_REQUIRED:            [401, 'Please sign in to continue.', 'Sila log masuk untuk teruskan.'],
  SESSION_EXPIRED:          [401, 'Your session has expired. Please sign in again.', 'Sesi anda telah tamat. Sila log masuk semula.'],
  BAD_CREDENTIALS:          [401, 'Email or password is incorrect.', 'E-mel atau kata laluan tidak betul.'],
  EMAIL_NOT_CONFIRMED:      [403, 'Please confirm your email first. Check your UTM inbox and spam folder.', 'Sila sahkan e-mel anda dahulu. Semak peti masuk UTM dan folder spam anda.'],
  FORBIDDEN:                [403, 'You do not have permission to do this.', 'Anda tiada kebenaran untuk melakukan ini.'],
  NOT_ADMIN:                [403, 'Only administrators can do this.', 'Hanya pentadbir boleh melakukan ini.'],
  EMAIL_DOMAIN_NOT_ALLOWED: [403, 'Only UTM emails (@graduate.utm.my or @utm.my) can register.', 'Hanya e-mel UTM (@graduate.utm.my atau @utm.my) boleh mendaftar.'],
  TOO_MANY_TRIES:           [429, 'Too many attempts. Wait a few minutes and try again.', 'Terlalu banyak percubaan. Tunggu beberapa minit dan cuba lagi.'],
  RESET_LINK_INVALID:       [400, 'This link has expired or has already been used.', 'Pautan ini telah tamat tempoh atau telah digunakan.'],
  PASSWORD_TOO_WEAK:        [422, 'This password is too easy to guess. Choose a stronger one.', 'Kata laluan ini terlalu mudah diteka. Pilih yang lebih kukuh.'],
  PASSWORD_NEEDED:          [422, 'Enter your password again to do this.', 'Masukkan kata laluan anda sekali lagi untuk meneruskan.'],
  LAST_ADMIN:               [409, 'You are the only administrator. Someone else must become an administrator before you can delete this account.', 'Anda satu-satunya pentadbir. Orang lain mesti menjadi pentadbir sebelum akaun ini boleh dipadam.'],
  NO_PROFILE:               [403, 'No profile found for this account.', 'Tiada profil untuk akaun ini.'],
  NOT_FOUND:                [404, 'Not found.', 'Tidak dijumpai.'],
  FACILITY_NOT_FOUND:       [404, 'Facility not found.', 'Kemudahan tidak dijumpai.'],
  BOOKING_NOT_FOUND:        [404, 'Booking not found.', 'Tempahan tidak dijumpai.'],
  CLOSURE_NOT_FOUND:        [404, 'Closure not found.', 'Penutupan tidak dijumpai.'],
  EVENT_NOT_FOUND:          [404, 'Event not found.', 'Acara tidak dijumpai.'],
  EMAIL_TAKEN:              [409, 'An account with this email already exists.', 'Akaun dengan e-mel ini sudah wujud.'],
  SLOT_TAKEN:               [409, 'Sorry, someone has just booked this slot. Please choose another.', 'Maaf, slot ini baru sahaja ditempah. Sila pilih slot lain.'],
  FACILITY_CLOSED:          [409, 'This facility is closed at that time.', 'Kemudahan ini ditutup pada masa tersebut.'],
  LIMIT_REACHED:            [409, 'You already have the maximum number of upcoming bookings for this facility.', 'Anda sudah mencapai had tempahan aktif untuk kemudahan ini.'],
  ALREADY_CANCELLED:        [409, 'This booking is already cancelled.', 'Tempahan ini sudah dibatalkan.'],
  EVENT_CLASH:              [409, 'There is already a booking or event at that time. Cancel it first, or choose another time.', 'Sudah ada tempahan atau acara pada masa itu. Batalkan dahulu, atau pilih masa lain.'],
  EVENT_CANCELLED:          [409, 'This event has been cancelled.', 'Acara ini telah dibatalkan.'],
  ALREADY_REGISTERED:       [409, 'You are already registered for this event.', 'Anda sudah mendaftar untuk acara ini.'],
  NOT_REGISTERED:           [409, 'You are not registered for this event.', 'Anda belum mendaftar untuk acara ini.'],
  CAPACITY_TOO_LOW:         [409, 'More people are already registered than that.', 'Bilangan peserta yang sudah mendaftar melebihi jumlah itu.'],
  IN_PAST:                  [422, 'That time has already passed.', 'Masa tersebut sudah berlalu.'],
  NOT_ALIGNED:              [422, 'Bookings must start at the beginning of a slot.', 'Tempahan mesti bermula pada awal slot.'],
  OUTSIDE_HOURS:            [422, 'That time is outside the opening hours.', 'Masa tersebut di luar waktu operasi.'],
  BEYOND_WINDOW:            [422, 'You cannot book that far ahead.', 'Anda tidak boleh menempah sejauh itu.'],
  DATE_OUT_OF_RANGE:        [422, 'Choose a date within the booking window.', 'Pilih tarikh dalam tempoh tempahan.'],
  TOO_LONG:                 [422, 'That booking is longer than allowed.', 'Tempahan melebihi tempoh yang dibenarkan.'],
  TOO_LATE_TO_CANCEL:       [422, 'It is too late to cancel this booking online. Please contact the sports office.', 'Sudah terlambat untuk membatalkan dalam talian. Sila hubungi pejabat sukan.'],
  BOOKING_PAST:             [422, 'This booking has already started or ended.', 'Tempahan ini sudah bermula atau tamat.'],
  REGISTRATION_CLOSED:      [422, 'Registration for this event has closed.', 'Pendaftaran untuk acara ini telah ditutup.'],
  EVENT_STARTED:            [422, 'This event has already started or ended.', 'Acara ini sudah bermula atau tamat.'],
  DEADLINE_AFTER_START:     [422, 'Registration must close before the event starts.', 'Pendaftaran mesti ditutup sebelum acara bermula.'],
  REASON_REQUIRED:          [422, 'Please give a reason for cancelling.', 'Sila nyatakan sebab pembatalan.'],
  INVALID_RANGE:            [422, 'The end time must be after the start time.', 'Masa tamat mesti selepas masa mula.'],
  SERVER_ERROR:             [500, 'Something went wrong. Please try again.', 'Ralat berlaku. Sila cuba lagi.'],
};

export function errorBody(code, extra = {}) {
  const [, en, ms] = MESSAGES[code] || MESSAGES.SERVER_ERROR;
  return { code, error: en, errorMs: ms, ...extra };
}

export const statusFor = (code) => (MESSAGES[code] || MESSAGES.SERVER_ERROR)[0];
