-- 4Sport · Sprint 1 seed: one facility per sport (FB-22)
-- SAMPLE DATA: replace names, locations and hours with the real UTMKL
-- details from the facility office before the demo.
-- Safe to run more than once.

insert into public.facilities (id, name, sport, location, description) values
  ('11111111-0000-4000-8000-000000000001', 'UTMKL Football Field',   'football',   '[location to confirm]', 'Full-size grass field for football training and matches.'),
  ('11111111-0000-4000-8000-000000000002', 'UTMKL Badminton Courts', 'badminton',  '[location to confirm]', 'Indoor badminton courts.'),
  ('11111111-0000-4000-8000-000000000003', 'UTMKL Tennis Court',     'tennis',     '[location to confirm]', 'Outdoor hard tennis court.'),
  ('11111111-0000-4000-8000-000000000004', 'UTMKL Futsal Court',     'futsal',     '[location to confirm]', 'Futsal court for five-a-side games.'),
  ('11111111-0000-4000-8000-000000000005', 'UTMKL Basketball Court', 'basketball', '[location to confirm]', 'Outdoor basketball court.'),
  ('11111111-0000-4000-8000-000000000006', 'UTMKL Volleyball Court', 'volleyball', '[location to confirm]', 'Volleyball court.')
on conflict (id) do nothing;

-- Sample hours: Mon–Fri 08:00–22:00, Sat–Sun 08:00–18:00.
insert into public.operating_hours (facility_id, day_of_week, open_time, close_time)
select f.id, d.day,
       '08:00'::time,
       case when d.day in (0, 6) then '18:00'::time else '22:00'::time end
from public.facilities f
cross join generate_series(0, 6) as d(day)
where f.id::text like '11111111-0000-4000-8000-00000000000_'
on conflict (facility_id, day_of_week) do nothing;
