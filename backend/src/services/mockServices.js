// In-memory stand-in for Supabase: used by the tests and by `npm run dev:mock`.
// Sample data only. Never use it as evidence of a working Supabase setup.
const SPORTS = ['football', 'badminton', 'tennis', 'futsal', 'basketball', 'volleyball'];

const NAMES = {
  football: 'UTMKL Football Field', badminton: 'UTMKL Badminton Courts', tennis: 'UTMKL Tennis Court',
  futsal: 'UTMKL Futsal Court', basketball: 'UTMKL Basketball Court', volleyball: 'UTMKL Volleyball Court',
};

export const FACILITIES = SPORTS.map((sport, i) => ({
  id: `11111111-0000-4000-8000-00000000000${i + 1}`,
  name: NAMES[sport],
  sport,
  location: 'Sample location (mock data)',
  description: `Sample ${sport} facility for development.`,
  imageUrl: null,
  isActive: true,
}));
FACILITIES.push({ ...FACILITIES[0], id: '11111111-0000-4000-8000-000000000099', name: 'Closed Field', isActive: false });

const PROFILES = {
  'student-token': { id: 'u-student', full_name: 'Siti Student', email: 'student@graduate.utm.my', matric_or_staff_no: 'A24MJ0001', role: 'student' },
  'staff-token': { id: 'u-staff', full_name: 'Sam Staff', email: 'staff@utm.my', matric_or_staff_no: 'S0001', role: 'staff' },
  'admin-token': { id: 'u-admin', full_name: 'Ana Admin', email: 'admin@utm.my', matric_or_staff_no: 'S0002', role: 'admin' },
};
const PASSWORDS = {
  'student@graduate.utm.my': ['Password123', 'student-token'],
  'staff@utm.my': ['Password123', 'staff-token'],
  'admin@utm.my': ['Password123', 'admin-token'],
};

export function createMockServices() {
  const calls = { signUp: [] };
  return {
    calls,
    async signUp(input) {
      calls.signUp.push(input);
      return { userId: 'u-new', session: null };
    },
    async signIn({ email, password }) {
      const entry = PASSWORDS[email];
      if (!entry || entry[0] !== password) return null;
      return { accessToken: entry[1], expiresAt: 9999999999, userId: PROFILES[entry[1]].id };
    },
    async getUserFromToken(token) {
      const p = PROFILES[token];
      return p ? { id: p.id, email: p.email } : null;
    },
    async getProfile(token) {
      return PROFILES[token] || null;
    },
    async listFacilities(token, { sport } = {}) {
      return FACILITIES.filter((f) => f.isActive && (!sport || f.sport === sport))
        .map(({ isActive, ...f }) => f);
    },
    async getFacility(token, id) {
      const f = FACILITIES.find((x) => x.id === id && x.isActive);
      if (!f) return null;
      const { isActive, ...rest } = f;
      return {
        ...rest,
        operatingHours: [0, 1, 2, 3, 4, 5, 6].map((d) => ({
          dayOfWeek: d,
          openTime: '08:00',
          closeTime: d === 0 || d === 6 ? '18:00' : '22:00',
        })),
      };
    },
  };
}
