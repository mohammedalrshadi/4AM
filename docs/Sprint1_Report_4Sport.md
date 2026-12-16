# 4Sport — Progress 1: Sprint 1 Report (revised)

| | |
|---|---|
| **Course** | SCSE2243-16 Application Development Project I |
| **Lecturer** | Dr. Halinawati Bt Hirol |
| **Group** | 5AM Group, Universiti Teknologi Malaysia Kuala Lumpur |
| **Project** | 4Sport: sports facility booking for the UTMKL community (Health & Lifestyle) |
| **Sprint** | Sprint 1: project setup, F1 Login & Roles, F2 Facility Directory |
| **Report version** | Revised 16 December 2026 (Sprint 1 review held 10 December 2026) |
| **Repository** | https://github.com/mohammedalrshadi/4am |
| **Jira** | https://mohmedalrashadi.atlassian.net/jira/core/projects/FB/board |

| Member | Matric No. | Role |
|---|---|---|
| AHMED SAID | A24MJ3026 | Project Manager & Scrum Master |
| ABDELRAHMAN ABDELKERIM | A24MJ3025 | Frontend Lead (UI/UX) |
| ALRASHADI MOHAMMED | A24MJ4015 | Backend Lead |
| ADNAN GHADHBAN | A24MJ4019 | Database & Deployment Lead |
| MOHAMED SALAHELDIN | A24MJ4013 | QA & Documentation Lead |

> **What changed in this revision.** At the Sprint 1 review on 10 December the requirements and design were complete but no code was in GitHub. Since then the team researched how bookings, sign-in, closures and data protection work at UTM KL ([UTM_Requirements_Research.md](UTM_Requirements_Research.md)), built the Sprint 1 increment against those findings, and tested it. This report records both: the review outcome on 10 December (Chapter 5) and the increment as it stands on 16 December (Chapters 3–4). Items in `[brackets]` are facts only the team can supply.

---

## Chapter 1: Sprint Goal and Planning

### 1.1 Sprint overview

| Item | Detail |
|---|---|
| Project name | 4Sport: UTM KL Sports Facility Booking System |
| Sprint number | Sprint 1 of 3 |
| Sprint duration | `[start date]` – 10 Dec 2026; carry-over completed 16 Dec 2026 |
| Product Owner | `[name]` |
| Scrum Master | Ahmed Said |
| Development team | 5 members (above) |

**Problem.** UTM KL students and staff have no single place to find sports facilities, see free slots or hear about events. Bookings go through Google Forms run by the Seksyen Kecemerlangan Sukan UTM KL, with no live calendar or conflict check. In the team's survey of 46 students, 69.6% were dissatisfied (mean 2.09/5), 50.0% faced overlapping reservations, 82.6% did not know every facility, 54.4% missed events and 93.5% would use a central website.

### 1.2 Sprint goal

> *Lay the foundation of 4Sport: let UTM students and staff sign in with the right access (F1), and let them discover every UTM KL and Kolej Siswa Jaya sports facility with its rules (F2).*

### 1.3 Sprint objectives

1. Set up the repository, branching rules, Jira board and database schema.
2. Registration and login limited to UTM email addresses, with roles Student, Staff and Admin (F1).
3. The real facility list from official UTM sources, with sport, site, indoor/outdoor, rules and hours (F2).
4. Bahasa Melayu / English interface and a bilingual privacy notice.
5. Write and run the Sprint 1 test cases.

### 1.4 Sprint scope

| In scope (Sprint 1) | Out of scope |
|---|---|
| ✔ Repository, Jira board, database schema | ✘ Live availability calendar (F3, Sprint 2) |
| ✔ UTM-email-only registration, role from domain | ✘ Booking and cancellation (F4, Sprint 2) |
| ✔ Login, session, role-based access | ✘ Notifications (F5, Sprint 3) |
| ✔ Facility directory with filters, rules and hours | ✘ Events (F6, Sprint 3) |
| ✔ BM/EN interface, privacy notice | ✘ Admin dashboard (F7, Sprint 3) |
| ✔ Sprint 1 test cases | ✘ UTMID single sign-on (not offered to student apps) |

### 1.5 Sprint planning meeting

| Item | Detail |
|---|---|
| Meeting date | `[date]` |
| Attendees | `[names]` |
| Platform | `[platform]` |
| Agenda | Sprint goal, user stories, estimates, task owners |
| Outcome | 9 user stories (29 points) and 15 tasks (55 points), one module owner per area, recorded in Jira FB-13 to FB-32 |

---

## Chapter 2: Sprint Backlog and Task Allocation

### 2.1 Selected product backlog items

| ID | User story | Feature | Priority | SP |
|---|---|---|---|---|
| US01 | As a student or staff member, I want to sign in with my UTM email and password so that my bookings are linked to me. | F1 | High | 5 |
| US02 | As a new user, I want to register with my UTM email so that I can use 4Sport without visiting the counter. | F1 | High | 3 |
| US03 | As the system, I want each account's role to come from its email domain so that access is controlled. | F1 | High | 3 |
| US04 | As an admin, I want admin-only pages and endpoints blocked for other roles. | F1 | High | 5 |
| US05 | As a signed-in user, I want my session to survive a reload and to sign out. | F1 | Medium | 2 |
| US06 | As a user, I want to see every UTM KL and KSJ sports facility in one list. | F2 | High | 3 |
| US07 | As a user, I want to filter by sport, location and indoor/outdoor, and search by name. | F2 | High | 2 |
| US08 | As a user, I want a facility's location, managing unit, rules and hours. | F2 | High | 3 |
| US09 | As an admin, I want facility data in the database so that it can be edited later. | F2 | Medium | 3 |
| | **Total** | | | **29** |

### 2.2 Acceptance criteria

| AC | Story | Criterion | Requirement |
|---|---|---|---|
| AC01 | US01 | Valid credentials open the Facility Directory. | — |
| AC02 | US01 | Wrong credentials show one generic message, in the chosen language. | — |
| AC03 | US01–02 | Empty fields and badly formatted emails are caught before sending. | — |
| AC04 | US02 | Only `@graduate.utm.my` and `@utm.my` can register; look-alikes (`utm.my.evil.com`) are refused. | FR1.1 |
| AC05 | US03 | `@graduate.utm.my` → Student, `@utm.my` → Staff; a role sent in the request is ignored; users can't change their role. | FR1.3 |
| AC06 | US02 | Matric number is optional; if given it must look like A24MJ3026. | FR1.5 |
| AC07 | US02 | The bilingual privacy notice must be accepted. | NFR-P2 |
| AC08 | US04 | No token → 401; Student or Staff on an admin endpoint → 403. | — |
| AC09 | US05 | The session survives a reload; Sign out ends it. | — |
| AC10 | US06 | All six sports appear across the campus and KSJ; facilities only reported unofficially are flagged. | FR2.1 |
| AC11 | US07 | Filters by sport, site, indoor/outdoor and name return only matching facilities. | FR2.2 |
| AC12 | US08 | Detail shows rules and hours in BM and English; an unknown id shows "Facility not found". | FR2.4 |

### 2.3 Sprint backlog and allocation

| Task | Story | Description | SP | Owner | Status (16 Dec) |
|---|---|---|---|---|---|
| FB-18 | Enabler | Repository structure, branch rules, README Index Table | 3 | Ahmed | Done |
| FB-19 | Enabler | Jira board and module ownership | 2 | Ahmed | In Progress |
| FB-20 | All | Integration and demo flow | 3 | Ahmed | Done |
| FB-21 | US03, US06–09 | Database schema and ERD | 5 | Adnan | Review |
| FB-22 | US06, US09 | Supabase project and facility seed | 3 | Adnan | In Progress |
| FB-23 | US03–04 | Row-Level Security and Cloudflare staging | 5 | Adnan | In Progress |
| FB-24 | Enabler | Express server and Supabase client | 3 | Alrashadi | Review |
| FB-25 | US01–05 | Auth endpoints and role guard | 5 | Alrashadi | Review |
| FB-26 | US06–08 | Facility endpoints with filters | 5 | Alrashadi | Review |
| FB-27 | US01, US06–08 | Figma wireframes | 3 | Abdelrahman | To Do |
| FB-28 | US01–05 | React login, registration, navigation | 5 | Abdelrahman | Review |
| FB-29 | US06–08 | React directory and facility detail | 5 | Abdelrahman | Review |
| FB-30 | Requirements | Survey insights and requirements | 2 | Mohamed | Done |
| FB-31 | Docs | Sprint 1 report | 3 | Mohamed | Review |
| FB-32 | All | Sprint 1 test plan and test cases | 3 | Mohamed | Done |

"Review" means implemented and tested, waiting for a teammate's code review. FB-22 and FB-23 wait for the live Supabase project and Cloudflare account.

### 2.4 Definition of Done

Implemented · committed to GitHub with the Jira key · reviewed by another member · merged to `main` · acceptance criteria met · test cases pass · no critical defects · documentation updated.

---

## Chapter 3: Development and Implementation

### 3.1 Development environment

| Tool | Use |
|---|---|
| React 19 + Vite | Frontend |
| Node.js 22 + Express 5 | REST API |
| Supabase (PostgreSQL + Auth), Singapore region | Database, authentication, Row-Level Security |
| Cloudflare Pages / Workers | Hosting (planned) |
| Node test runner + Supertest, Vitest, Playwright | API, UI and browser tests |
| GitHub, Jira (`FB`) | Version control, task board |

### 3.2 Implemented functionalities

| Stories | Functionality | Owner | Status | Evidence |
|---|---|---|---|---|
| US02–03 | UTM-email-only registration; role from domain; optional matric; privacy consent | Alrashadi, Adnan, Abdelrahman | Implemented, tested | `database/migrations/001_init_sprint1.sql`, `backend/src/routes/auth.js`, Fig. 2 |
| US01, US05 | Login, generic error, session restore, sign-out | Alrashadi, Abdelrahman | Implemented, tested | `frontend/src/pages/LoginPage.jsx`, Fig. 1 |
| US04 | Role-aware navigation; admin pages and endpoints blocked | Alrashadi, Abdelrahman | Implemented, tested | `backend/src/middleware/auth.js` |
| US06–07 | Directory of 8 facilities with sport tabs, site, indoor/outdoor and search | Abdelrahman, Alrashadi | Implemented, tested | Figs. 3–4 |
| US08–09 | Facility detail with rules, hours, managing unit, source and evidence flags | Abdelrahman, Adnan | Implemented, tested | Figs. 5–6 |
| — | Bahasa Melayu / English switch | Abdelrahman | Implemented, tested | Fig. 6 |

**Figure 1. Login with validation**
![Login validation](screenshots/sprint1/01-login-validation.png)

**Figure 2. Registration accepts UTM emails only**
![Register UTM only](screenshots/sprint1/02-register-utm-only.png)

**Figure 3. Facility directory**
![Directory](screenshots/sprint1/03-directory.png)

**Figure 4. Filter: Kolej Siswa Jaya facilities, with the unconfirmed badminton court flagged**
![KSJ filter](screenshots/sprint1/04-directory-ksj-filter.png)

**Figure 5. Facility detail for an unconfirmed facility**
![Unconfirmed facility](screenshots/sprint1/05-facility-unconfirmed.png)

**Figure 6. Facility detail in Bahasa Melayu**
![Detail in BM](screenshots/sprint1/06-facility-detail-bm.png)

### 3.3 Facilities in the directory

| Facility | Sports | Site | Official source | Status |
|---|---|---|---|---|
| UTM KL Football Field | Football | UTM KL Campus | kl.utm.my; campus map | Confirmed |
| UTM KL Futsal Court | Futsal | UTM KL Campus | kl.utm.my; sports unit slides | Confirmed |
| UTM KL Volleyball & Basketball Court | Volleyball, Basketball | UTM KL Campus | Sports unit slides; campus map | Confirmed (shared court) |
| UTM KL Tennis Court | Tennis | UTM KL Campus | Campus map | Confirmed |
| KSJ Basketball / Tennis / Futsal Courts | Basketball, Tennis, Futsal | Kolej Siswa Jaya | KSJ profile | Confirmed |
| KSJ Badminton Court | Badminton | Kolej Siswa Jaya | Unofficial only | **Unconfirmed** |

Hours and booking rules are research assumptions, shown as "to be confirmed" until the Seksyen Kecemerlangan Sukan UTM KL confirms them.

### 3.4 System integration

```mermaid
flowchart LR
    U["Students / Staff / Admins<br/>(phone or laptop)"]
    subgraph CF["Cloudflare"]
        FE["React app<br/>BM / EN"]
    end
    subgraph API["Node.js + Express REST API"]
        MW["Check Supabase token<br/>+ role"]
        AR["/api/auth"]
        FR["/api/facilities"]
    end
    subgraph SB["Supabase (Singapore)"]
        AUTH["Supabase Auth<br/>UTM-domain hook"]
        DB[("PostgreSQL<br/>profiles, facilities,<br/>operating_hours + RLS")]
    end
    U -->|HTTPS| FE
    FE -->|"JSON + Bearer token"| MW
    MW --> AR
    MW --> FR
    AR --> AUTH
    AR --> DB
    FR --> DB
```

```mermaid
erDiagram
    AUTH_USERS ||--|| PROFILES : "has one"
    FACILITIES ||--o{ OPERATING_HOURS : "open during"
    PROFILES {
        uuid id PK
        text full_name
        text email
        text matric_no "optional, A24MJ3026 format"
        text role "student, staff, admin"
        text preferred_language "en or ms"
        timestamptz privacy_accepted_at
    }
    FACILITIES {
        uuid id PK
        text name_en
        text name_ms
        text_array sports
        text site "utmkl_campus or kolej_siswa_jaya"
        boolean indoor
        text source
        boolean existence_confirmed
        boolean details_confirmed
        smallint slot_minutes
        smallint advance_days
        smallint max_active_bookings
        integer cancel_cutoff_minutes
    }
    OPERATING_HOURS {
        uuid id PK
        uuid facility_id FK
        smallint day_of_week
        time open_time
        time close_time
    }
```

**Access rules.** A database trigger refuses non-UTM emails and sets the role from the domain; a Supabase "Before User Created" hook refuses them even earlier. Row-Level Security lets users read only their own profile and active facilities; only admins edit facilities; a trigger blocks self-promotion.

### 3.5 Source code management

| Practice | State |
|---|---|
| Repository | https://github.com/mohammedalrshadi/4am |
| Branches | `main`; `feature/sprint1-f1-f2` (first Sprint 1 build, pushed 16 Dec); `feature/sprint2-f3-f4` (research rework + Sprint 2) |
| Commits | One commit per module with Jira keys, e.g. `FB-21, FB-22, FB-23, FB-35: UTM-email sign-up…` |
| Folders | `database/`, `backend/`, `frontend/`, `docs/`, each with its own README |
| Rebuild | `database/tests/run_tests.sh` rebuilds the schema and seed from the repository (NFR-A2) |

### 3.6 Software testing

| Test | Description | Expected | Actual | Status |
|---|---|---|---|---|
| TC01 | Login with valid student credentials | Directory opens; Student badge | As expected | Pass |
| TC02 | Wrong password / unknown email | Same generic message, no session | As expected | Pass |
| TC03 | Empty form, then `abc@` | Field errors; no request sent | As expected | Pass |
| TC04 | Register `@graduate.utm.my` with `role: admin` in the request | Account is a Student | As expected | Pass |
| TC05 | Student / Staff on admin endpoint; no token | 403; 401 | As expected | Pass |
| TC06 | Directory "All" | All six sports across campus and KSJ | As expected | Pass |
| TC07 | Filter KSJ; filter Basketball | 4 facilities; 2 (incl. shared court) | As expected | Pass |
| TC08 | Facility detail; unknown id | Rules and hours; 404 | As expected | Pass |
| TC09 | Register `x@gmail.com`, `x@utm.my.evil.com` | Refused | As expected | Pass |
| TC10 | Matric `24MJ3026` | Refused; empty matric accepted | As expected | Pass |

**Automated suites (16 Dec 2026):** database 46/46 checks, API 33/33, frontend 19/19, browser end-to-end 24/24. Commands are in each folder's README.

### 3.7 Technical challenges and solutions

| Challenge | Cause | Solution | Status |
|---|---|---|---|
| No official facility details | Court counts, hours and rules aren't published | Store the source per facility, flag unconfirmed data, make rules settings | Workaround; questions sent to the sports office |
| UTM single sign-on unavailable | UTMID isn't offered to student apps | Restrict sign-up to UTM domains with email confirmation | Done |
| Supabase email limit | Built-in mailer sends 2 emails per hour | Custom SMTP before launch | Open |
| Supabase free projects pause | Paused after a week of inactivity | Check before each demo | Open |
| Express on Cloudflare | Needs `httpServerHandler` and `nodejs_compat` | Deploy in Sprint 3 | Open |

---

## Chapter 4: Sprint Progress Monitoring

### 4.1 Task board (Jira, 16 Dec 2026)

| To Do (1) | In Progress (3) | Review (7) | Done (4) |
|---|---|---|---|
| FB-27 Figma | FB-19 Jira access · FB-22 Supabase project · FB-23 RLS + staging | FB-21 · FB-24 · FB-25 · FB-26 · FB-28 · FB-29 · FB-31 | FB-18 · FB-20 · FB-30 · FB-32 |

### 4.2 Burndown

| Date | Remaining SP (of 55) | Note |
|---|---|---|
| Sprint start | 55 | — |
| 10 Dec (review) | 53 | Only FB-30 done |
| 16 Dec | 44 | 11 SP Done; a further 31 SP built and in Review (counted once accepted) |

Jira's business project has no burndown report; these figures come from the board.

### 4.3 Daily Scrum

| Date | Member | Completed | Next | Blockers |
|---|---|---|---|---|
| `[date]` | `[member]` | `[…]` | `[…]` | `[…]` |

### 4.4 Performance metrics

| Metric | Value |
|---|---|
| Planned SP | 55 |
| Done | 11 SP (FB-18, FB-20, FB-30, FB-32) |
| In Review (built and tested, awaiting peer review) | 31 SP |
| User stories implemented | 9 of 9 |
| Test pass rate | 100% (10 test cases; 122 automated checks) |

### 4.5 Individual contributions

| Member | Responsibilities | Sprint 1 work | Evidence | Status |
|---|---|---|---|---|
| AHMED SAID | PM & Scrum Master | Jira backlog FB-13–FB-40, README Index Table, integration | Jira board; `README.md` | In progress (Jira access) |
| ABDELRAHMAN ABDELKERIM | Frontend | React login, registration, navigation, directory, detail, BM/EN | `frontend/src/` | Review; Figma to do |
| ALRASHADI MOHAMMED | Backend | Express API, role guard, facility endpoints | `backend/src/` | Review |
| ADNAN GHADHBAN | Database & deployment | Schema, UTM-domain rules, RLS, seed, DB tests | `database/` | Review; Supabase/Cloudflare pending |
| MOHAMED SALAHELDIN | QA & documentation | Survey analysis, test cases, report | `docs/`, test suites | Done / Review |

The 16 December commits were pushed from a shared team account (author "5AM-Group"). Each module owner reviews their module's code in GitHub before it is marked Done.

### 4.6 Risks and issues

| ID | Issue | Impact | Mitigation | Status |
|---|---|---|---|---|
| I01 | No code by the 10 Dec review | High | Increment built and tested by 16 Dec | Resolved |
| I02 | Facility details unconfirmed | Medium | Flags in the UI; questions to the sports office | Open |
| I03 | Two members not on Jira | Medium | Invite Adnan and Mohamed | Open |
| I04 | Live Supabase not yet set up | High | Adnan to create the Singapore project | Open |

---

## Chapter 5: Sprint Review

### 5.1 Review meeting (10 Dec 2026)

| Item | Detail |
|---|---|
| Date | 10 Dec 2026 |
| Attendees | 5AM Group, Dr. Halinawati Bt Hirol |
| Platform | Online class `[platform]` |
| Outcome at review | **Partially achieved.** Requirements, design and test cases complete; no working increment yet |
| Update, 16 Dec | All nine Sprint 1 stories implemented and passing tests; deployment and peer review pending |

### 5.2 Goal achievement (as of 16 Dec)

| Objective | Result | Status |
|---|---|---|
| Repository, Jira, schema | Done; schema tested on PostgreSQL | Achieved |
| UTM-email login with roles | Implemented and tested | Achieved (pending review) |
| Real facility directory | 8 facilities from official sources | Achieved (details unconfirmed) |
| BM/EN and privacy notice | Implemented | Achieved |
| Test cases run | 10/10 pass | Achieved |

### 5.3 Stakeholder feedback

| Feedback | From | Priority | Action |
|---|---|---|---|
| `[feedback from the 10 Dec review]` | Dr. Halinawati | `[…]` | `[…]` |

---

## Chapter 6: Sprint Retrospective

| Meeting date | Facilitator | Method |
|---|---|---|
| `[date]` | Ahmed Said | Start–Stop–Continue |

| Went well | Didn't go well | To improve |
|---|---|---|
| Survey gave measurable baselines | No code by the review | First pull request per module in week 1 |
| Research tied the app to real UTM rules | Jira set up late; two members without access | Update the board daily |
| Automated tests cover every rule | Facility details unconfirmed | Meet the sports office early in Sprint 2 |

| ID | Action | Owner | Target |
|---|---|---|---|
| RA01 | Peer-review every module before merging | All | Sprint 2 |
| RA02 | Create the Supabase project and run the migrations | Adnan | Sprint 2, week 1 |
| RA03 | Invite Adnan and Mohamed to Jira | Ahmed | Immediately |
| RA04 | Send the 14 open questions to the sports office | Mohamed | Sprint 2, week 1 |

---

## Chapter 7: Preparation for Sprint 2

**Proposed Sprint 2 goal:** *Let users see live availability and book or cancel slots without double-booking, and let admins close facilities for haze or maintenance.*

| ID | Item | Priority | SP |
|---|---|---|---|
| US10 | Live availability calendar (F3) | High | 8 |
| US11 | Book a free slot and get a reference (F4) | High | 8 |
| US12 | Cancel my booking (F4) | Medium | 3 |
| US13 | Overlapping bookings rejected under concurrency (F4) | High | 5 |
| US15 | Admin closures for haze and maintenance (research-driven) | High | 5 |

Expected deliverables: working calendar and booking, a concurrency test, My Bookings, admin closures, the Sprint 2 report and slides.
