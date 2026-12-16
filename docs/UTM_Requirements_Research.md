# 4Sport — UTM KL Requirements Research (16 December 2026)

**5AM Group** · SCSE2243-16 Application Development Project I · Dr. Halinawati Bt Hirol

This summary records what the team found about how 4Sport must work at UTM Kuala Lumpur, and the requirement IDs (FR/NFR) used in the code, tests and sprint reports. Facts come from the sources listed at the end; anything not found is marked **assumption** and is a setting admins can change.

## 1. Key findings

| # | Finding | Effect on 4Sport | Sources |
|---|---|---|---|
| 1 | UTM KL sports facilities are run by the **Seksyen Kecemerlangan Sukan UTM Kuala Lumpur** (contact pusatkecemerlangansukan.kl@utm.my, 03-2615 4230/4326). | Shown as managing unit and contact on every facility. | [S1], [S2] |
| 2 | Bookings today use Google Forms (facility booking, equipment booking, gym registration) linked from the unit's Linktree. There is no live calendar or conflict check. | Confirms the problem: 4Sport adds live availability and conflict-free booking. | [S3] |
| 3 | Official sources list a football field, futsal court, volleyball & basketball court, tennis court (campus map) on the KL campus, and basketball, tennis and futsal courts at **Kolej Siswa Jaya (KSJ)**, about 2 km away. Badminton at KSJ appears only in unofficial sources. **No source gives court counts, opening hours or booking rules.** | 8 facilities seeded with the source recorded; KSJ badminton flagged "Unconfirmed"; hours and rules flagged "to be confirmed". | [S4]–[S8] |
| 4 | **Pekeliling Pentadbiran Bil. 54/2026** bans outdoor activities, sport included, while the Air Pollutant Index is above 100. | Admins can close all outdoor facilities for haze; affected bookings are cancelled with the reason; indoor courts stay open. | [S9], [S10] |
| 5 | Students use `UTMID@graduate.utm.my` (Gmail) and staff use `@utm.my`. Matric numbers look like A24MJ3026. No public UTM single sign-on is offered to student apps, and UTM's ICT security policy requires valid UTM accounts. | Sign-up only for the two UTM domains, with email confirmation; role taken from the domain; matric number optional and format-checked. | [S11]–[S14] |
| 6 | The PDPA 2010 as amended in 2024 adds 72-hour breach notification, data portability and justified cross-border transfers. Whether it binds a public university is unclear, so 4Sport follows it anyway. Notices must be in Bahasa Melayu and English (s.7(3)). | Minimal data collection, bilingual privacy notice accepted at sign-up, hosting in Singapore recorded. | [S15]–[S17] |
| 7 | Supabase Free: 500 MB database, 200 concurrent Realtime connections, projects pause after a week of inactivity, built-in email limited to 2 per hour. A "Before User Created" hook can restrict sign-up domains. | Custom SMTP needed; check the project is awake before demos; realtime subscription only on the calendar page; polling fallback. | [S18]–[S20] |
| 8 | PostgreSQL exclusion constraints on `tstzrange` with `btree_gist` reject overlapping bookings inside the database, even under concurrent requests. | Used for F4; tested with 20 simultaneous requests. | [S21], [S22] |
| 9 | Express runs on Cloudflare Workers through `httpServerHandler` with `nodejs_compat`. | Deployment option for Sprint 3. | [S23] |
| 10 | Other Malaysian universities use booking windows (UM: book at least 7 days ahead), per-booking limits (GMI: up to 3 hours) and an admin right to cancel. | Rules are per-facility settings; admins can cancel with a reason. | [S24], [S25] |

## 2. Assumed booking rules (settings per facility)

Until the sports office confirms them: **1-hour slots · up to 2 consecutive slots per booking · book up to 7 days ahead · at most 2 upcoming bookings per user per facility · cancel online up to 2 hours before the start · free for UTM users · hours Mon–Fri 08:00–22:00, Sat–Sun 08:00–19:00** (hours borrowed from UTM Johor Bahru [S26]).

## 3. Requirements used in Sprints 1–2

| ID | Requirement (testable) | Sprint | Verified by |
|---|---|---|---|
| FR1.1 | Only `@graduate.utm.my` and `@utm.my` addresses can register; look-alike domains are refused | 1 | DB tests, API tests, E2E |
| FR1.2 | Email must be confirmed before sign-in | 1 | Supabase setting (manual) |
| FR1.3 | Role comes from the domain (Student / Staff); users can't change their own role | 1 | DB + API tests |
| FR1.5 | Optional matric number must match `^[A-Z]\d{2}[A-Z]{2}\d{4}$` | 1 | DB + API + UI tests |
| FR2.1 | Directory shows name (BM/EN), sports, site, indoor/outdoor, Open/Closed with reason, evidence status | 1 | API tests, E2E |
| FR2.2 | Filter by sport, site, indoor/outdoor and search | 1 | API tests, E2E |
| FR2.4 | Each facility shows its booking rules in BM and English | 1 | E2E |
| FR3.1 | Calendar shows every slot as Available / Booked / Your booking / Closed (with reason) / Past, in text as well as colour | 2 | DB + API tests, E2E |
| FR3.2 | Changes appear for other users without reloading (Realtime, polling fallback) | 2 | DB test (change feed), E2E |
| FR3.4 | Times always shown in Malaysia time (UTC+8) | 2 | UI tests |
| FR3.5 | Students and staff never see who holds a slot; admins do | 2 | DB + API tests, E2E |
| FR3.6 | Only today … +7 days can be viewed | 2 | API tests |
| FR4.1 | No two confirmed bookings overlap on a facility, even under concurrent requests (HTTP 409) | 2 | DB concurrency test, API tests, E2E |
| FR4.2 | Back-to-back bookings are accepted | 2 | DB + API tests |
| FR4.3 | Past, off-grid, out-of-hours, too-long and too-far-ahead bookings are refused with their own code and BM/EN message | 2 | DB + API tests |
| FR4.4 | At most 2 upcoming bookings per user per facility | 2 | DB + API tests |
| FR4.5 | Users cancel their own booking up to 2 hours before; the record is kept and the slot frees | 2 | DB + API tests, E2E |
| FR4.6 | Admins cancel any booking with a reason the user sees | 2 | DB + API tests |
| FR4.7 | Each booking has a reference and appears in My Bookings (upcoming / past) | 2 | API tests, E2E |
| FR4.8 | Closed facilities can't be booked; closures cancel affected bookings | 2 | DB + API tests, E2E |
| NFR-S1 | Row-Level Security on every table; bookings change only through database functions | 1–2 | DB tests |
| NFR-P2 | Bilingual privacy notice accepted at sign-up | 1 | API + UI tests |
| NFR-U2 | Slot buttons ≥ 44 px high; status never shown by colour alone | 2 | Design, E2E screenshots |
| NFR-U3 | All text in BM and English with a switch | 1–2 | UI test (key completeness), E2E |
| NFR-U4 | Usable at 360 px width without horizontal scrolling | 2 | E2E |
| NFR-A2 | Schema, rules and seed rebuildable from the repository | 1–2 | `database/tests/run_tests.sh` |
| NFR-A3 | Calendar falls back to polling when Realtime is unavailable | 2 | Code review (`frontend/src/lib/realtime.js`) |

Sprint 3 picks up F5 notifications, F6 events, F7 admin dashboard, deployment, audit log and data export.

## 4. Open questions for the Seksyen Kecemerlangan Sukan UTM KL

1. Official list of bookable facilities and court counts (campus and KSJ); is there a badminton court?
2. Opening hours per facility, including Friday prayer breaks.
3. Who may book: students, staff, clubs, external renters; do UTMSPACE students count?
4. Booking window, slot length and per-person limits.
5. Which bookings need officer approval, and who approves?
6. Cancellation cut-off and no-show policy.
7. Fees or deposits, especially for futsal court rental.
8. Documents needed for event bookings.
9. Which facilities close under Pekeliling 54/2026, and who announces reopening?
10. Standing closures (exam weeks, public holidays, Ramadan).
11. Can student apps use "Sign in with Google" limited to graduate.utm.my, or UTMID?
12. Hosting or data-handling rules for student systems storing matric numbers.
13. How sports events are registered today, and who may post them.
14. Can the office share the current form fields and anonymised booking history?

## Sources

- [S1] UTM Student Affairs, Useful contacts – Kuala Lumpur: https://studentaffairs.utm.my/freshies/before-you-arrive/useful-contact/kuala-lumpur/
- [S2] UTM News, UTM KL staff sports championship (2024): https://news.utm.my/2024/07/kejohanan-sukan-staf-utmkl-dan-alumni-sokong-inisiatif-pembentukan-pasukan-universiti-kompetitif/
- [S3] Seksyen Kecemerlangan Sukan UTMKL Linktree: https://linktr.ee/seksyenkecemerlangansukanutmkl
- [S4] UTM KL Services & Facilities: https://kl.utm.my/services-facilities/
- [S5] UTM sports unit "Who We Are" slides: https://studentaffairs.utm.my/3m/wp-content/uploads/sites/29/2023/07/Slaid-PKS-Who-We-Are_compressed.pdf
- [S6] UTMSPACE, Peta UTM KL: https://studentppsm.utmspace.edu.my/wp-content/uploads/2024/08/Peta-UTM-KL.pdf
- [S7] Kolej Siswa Jaya profile: https://studentaffairs.utm.my/wp-content/uploads/sites/30/2022/10/KOLEJ-SISWA-JAYA.pdf
- [S8] UTMSPACE Asasi academic guidebook 2024/2025: https://studentppi.utmspace.edu.my/wp-content/uploads/2024/12/JULY-2024-ACADEMIC-GUIDEBOOK-ASASI-2024_2025.pdf
- [S9] UTM Registrar, circulars: https://registrar.utm.my/
- [S10] MPP UTM channel (summary of Pekeliling 54/2026): https://t.me/s/mpputm
- [S11] UTMDigital, UTMID: https://digital.utm.my/utmid/
- [S12] UTMDigital student services 2024/2025: https://studentaffairs.utm.my/wp-content/uploads/2024/10/UTMDigital-Student-Services-20242025.pdf
- [S13] UTM academic grade list (matric format example): http://academic.utm.my/
- [S14] UTM ICT Security Policy (CICT-UTM-ISMS-P1-001): https://humanities.utm.my/wp-content/uploads/2019/04/Dasar-keselamatan-CICT-UTM-ISMS-P1-001-DKICT-Ver-0.1-ok-2.pdf
- [S15] Personal Data Protection Act 2010 (Act 709): https://mohre.um.edu.my/img/files/Personal%20Data%20Protection%20(PDPA)%20Act%202010.pdf
- [S16] PDPA amendment guide: https://www.contingent.com.my/blog/pdpa-malaysia-amendments-guide
- [S17] PDPA compliance overview: https://negaraku.md/en/business/pdpa-compliance-malaysia/
- [S18] Supabase Realtime limits: https://supabase.com/docs/guides/realtime/limits
- [S19] Supabase custom SMTP: https://supabase.com/docs/guides/auth/auth-smtp
- [S20] Supabase Before User Created hook: https://supabase.com/docs/guides/auth/auth-hooks/before-user-created-hook
- [S21] Preventing overlapping bookings in PostgreSQL: https://www.dbdesigner.net/overlapping-bookings-in-postgresql
- [S22] Range types and exclusion constraints: https://www.jusdb.com/blog/postgresql-range-types-exclusion-constraints
- [S23] Cloudflare, Deploy an Express app on Workers: https://developers.cloudflare.com/workers/tutorials/deploy-an-express-app/
- [S24] UM Sports Centre FAQ: https://pusatsukan.um.edu.my/faq
- [S25] GMI sports facilities booking: https://www.gmi.edu.my/sports-facilities-booking/
- [S26] UTM Sports (Johor Bahru): https://studentaffairs.utm.my/sports/
