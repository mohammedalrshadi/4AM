export const SPORTS = [
  { id: 'football', label: 'Football' },
  { id: 'badminton', label: 'Badminton' },
  { id: 'tennis', label: 'Tennis' },
  { id: 'futsal', label: 'Futsal' },
  { id: 'basketball', label: 'Basketball' },
  { id: 'volleyball', label: 'Volleyball' },
];

export const sportLabel = (id) => SPORTS.find((s) => s.id === id)?.label ?? id;

export const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
