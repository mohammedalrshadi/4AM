-- 4Sport · facility seed (FB-22)
-- Facilities found in official UTM sources (see docs/UTM_Requirements_Research.md):
--   kl.utm.my "Services & Facilities", the UTM sports-unit "Who We Are" slides,
--   the UTMSPACE "Peta UTM KL" campus map and the Kolej Siswa Jaya profile.
-- Court counts, hours and booking rules were NOT published anywhere, so
-- details_confirmed = false and the hours below are assumptions
-- (Mon–Fri 08:00–22:00, Sat–Sun 08:00–19:00) until the Seksyen Kecemerlangan
-- Sukan UTM KL confirms them. Safe to run more than once.

insert into public.facilities
  (id, name_en, name_ms, sports, site, location, description_en, description_ms,
   indoor, source, existence_confirmed, contact_email, contact_phone)
values
  ('22222222-0000-4000-8000-000000000001', 'UTM KL Football Field', 'Padang Bola Sepak UTM KL',
   array['football'], 'utmkl_campus', 'UTM KL Campus, Jalan Sultan Yahya Petra',
   'Main football field on the KL campus.', 'Padang bola sepak utama di kampus KL.',
   false, 'kl.utm.my Services & Facilities; Peta UTM KL', true,
   'pusatkecemerlangansukan.kl@utm.my', '03-2615 4230'),

  ('22222222-0000-4000-8000-000000000002', 'UTM KL Futsal Court', 'Gelanggang Futsal UTM KL',
   array['futsal'], 'utmkl_campus', 'UTM KL Campus, Jalan Sultan Yahya Petra',
   'Used for training, co-curriculum, tournaments and rental.', 'Digunakan untuk latihan, kokurikulum, kejohanan dan sewaan.',
   false, 'kl.utm.my Services & Facilities; UTM sports unit slides', true,
   'pusatkecemerlangansukan.kl@utm.my', '03-2615 4230'),

  ('22222222-0000-4000-8000-000000000003', 'UTM KL Volleyball & Basketball Court', 'Gelanggang Bola Tampar & Bola Keranjang UTM KL',
   array['volleyball', 'basketball'], 'utmkl_campus', 'UTM KL Campus, Jalan Sultan Yahya Petra',
   'Shared court: a booking for either sport blocks the court.', 'Gelanggang dikongsi: tempahan untuk mana-mana sukan menutup gelanggang.',
   false, 'UTM sports unit slides; Peta UTM KL', true,
   'pusatkecemerlangansukan.kl@utm.my', '03-2615 4230'),

  ('22222222-0000-4000-8000-000000000004', 'UTM KL Tennis Court', 'Gelanggang Tenis UTM KL',
   array['tennis'], 'utmkl_campus', 'UTM KL Campus, near Dataran Ilmu',
   'Tennis court shown on the UTM KL campus map.', 'Gelanggang tenis seperti dalam peta kampus UTM KL.',
   false, 'Peta UTM KL', true,
   'pusatkecemerlangansukan.kl@utm.my', '03-2615 4230'),

  ('22222222-0000-4000-8000-000000000005', 'KSJ Basketball Court', 'Gelanggang Bola Keranjang KSJ',
   array['basketball'], 'kolej_siswa_jaya', 'Kolej Siswa Jaya, Taman Setapak Jaya (about 2 km from campus; student bus)',
   'Residential college court.', 'Gelanggang kolej kediaman.',
   false, 'Kolej Siswa Jaya profile (UTM Student Affairs)', true,
   'pusatkecemerlangansukan.kl@utm.my', '03-2615 4230'),

  ('22222222-0000-4000-8000-000000000006', 'KSJ Tennis Court', 'Gelanggang Tenis KSJ',
   array['tennis'], 'kolej_siswa_jaya', 'Kolej Siswa Jaya, Taman Setapak Jaya (about 2 km from campus; student bus)',
   'Residential college court.', 'Gelanggang kolej kediaman.',
   false, 'Kolej Siswa Jaya profile (UTM Student Affairs)', true,
   'pusatkecemerlangansukan.kl@utm.my', '03-2615 4230'),

  ('22222222-0000-4000-8000-000000000007', 'KSJ Futsal Court', 'Gelanggang Futsal KSJ',
   array['futsal'], 'kolej_siswa_jaya', 'Kolej Siswa Jaya, Taman Setapak Jaya (about 2 km from campus; student bus)',
   'Hosts college tournaments such as Liga Sahur Piala Pengetua.', 'Tempat kejohanan kolej seperti Liga Sahur Piala Pengetua.',
   false, 'Kolej Siswa Jaya profile; UTM News 2023', true,
   'pusatkecemerlangansukan.kl@utm.my', '03-2615 4230'),

  ('22222222-0000-4000-8000-000000000008', 'KSJ Badminton Court', 'Gelanggang Badminton KSJ',
   array['badminton'], 'kolej_siswa_jaya', 'Kolej Siswa Jaya, Taman Setapak Jaya (about 2 km from campus; student bus)',
   'Reported only by unofficial sources. Confirm with the sports office before relying on it.',
   'Dilaporkan oleh sumber tidak rasmi sahaja. Sahkan dengan pejabat sukan.',
   true, 'Unofficial: student orientation guide and blog', false,
   'pusatkecemerlangansukan.kl@utm.my', '03-2615 4230')
on conflict (id) do nothing;

insert into public.operating_hours (facility_id, day_of_week, open_time, close_time)
select f.id, d.day, '08:00'::time,
       case when d.day in (0, 6) then '19:00'::time else '22:00'::time end
from public.facilities f
cross join generate_series(0, 6) as d(day)
where f.id::text like '22222222-0000-4000-8000-00000000000_'
  -- Only for facilities with no hours yet, so days an admin has closed stay closed.
  and not exists (select 1 from public.operating_hours h where h.facility_id = f.id)
on conflict (facility_id, day_of_week) do nothing;
