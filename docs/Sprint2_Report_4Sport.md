# 4Sport — Progress 2: Sprint 2 Report

| | |
|---|---|
| **Course** | SCSE2243-16 Application Development Project I |
| **Lecturer** | Dr. Halinawati Bt Hirol |
| **Group** | 5AM Group, Universiti Teknologi Malaysia Kuala Lumpur |
| **Project** | 4Sport: sports facility booking for the UTMKL community (Health & Lifestyle) |
| **Sprint** | Sprint 2: F3 Live Availability Calendar, F4 Booking & Cancellation with Conflict Check, facility closures |
| **Report date** | 16 December 2026 |
| **Repository** | https://github.com/mohammedalrshadi/4am (branch `feature/sprint2-f3-f4`, merged to `main`) |
| **Jira** | https://mohmedalrashadi.atlassian.net/jira/core/projects/FB/board |

| Member | Matric No. | Role |
|---|---|---|
| AHMED SAID | A24MJ3026 | Project Manager & Scrum Master |
| ABDELRAHMAN ABDELKERIM | A24MJ3025 | Frontend Lead (UI/UX) |
| ALRASHADI MOHAMMED | A24MJ4015 | Backend Lead |
| ADNAN GHADHBAN | A24MJ4019 | Database & Deployment Lead |
| MOHAMED SALAHELDIN | A24MJ4013 | QA & Documentation Lead |

Items in `[brackets]` are facts only the team can supply (meeting dates, feedback).

---

## Chapter 1: Sprint Goal and Planning

### 1.1 Sprint overview

| Item | Detail |
|---|---|
| Sprint number | Sprint 2 of 3 |
| Sprint duration | 10 Dec 2026 – `[end date]` |
| Product Owner | `[name]` |
| Scrum Master | Ahmed Said |
| Development team | 5 members (above) |
| Inputs | Sprint 1 increment; Sprint 1 retrospective actions; [UTM KL requirements research](UTM_Requirements_Research.md) |

### 1.2 Sprint goal

> *Let UTM KL students and staff see live slot availability and book or cancel without double-booking, and let administrators close facilities for haze or maintenance.*

### 1.3 Sprint objectives

1. Show every slot for a facility and day as Available, Booked, Your booking, Closed (with reason) or Past (F3).
2. Update other users' calendars without reloading (F3).
3. Book one or two consecutive slots and get a reference; enforce every booking rule (F4).
4. Make double-booking impossible, even when requests arrive at the same moment (F4).
5. Let users cancel their own bookings up to the cut-off, and admins cancel any booking with a reason (F4).
6. Let admins close one facility, all outdoor facilities or everything, as UTM's haze circular requires (Pekeliling Pentadbiran Bil. 54/2026).

### 1.4 Sprint scope

| In scope (Sprint 2) | Out of scope (Sprint 3) |
|---|---|
| ✔ Live availability calendar with Realtime and polling fallback | ✘ Email and in-app notifications (F5) |
| ✔ Booking with rule checks and a reference | ✘ Events and registration (F6) |
| ✔ Database-level conflict check | ✘ Full admin dashboard: utilisation, rules editor, no-shows (F7) |
| ✔ My Bookings and cancellation | ✘ Deployment to Supabase and Cloudflare |
| ✔ Admin closures (haze, maintenance, events) | ✘ Audit log, data export |

### 1.5 Sprint planning meeting

| Item | Detail |
|---|---|
| Meeting date | `[date]` |
| Attendees | `[names]` |
| Platform | `[platform]` |
| Agenda | Review research findings; select stories; estimate; assign module owners |
| Outcome | 6 user stories (31 SP) and 10 tasks (45 SP); research-driven closures added to scope |

---

## Chapter 2: Sprint Backlog and Task Allocation

### 2.1 Selected product backlog items

| ID | User story | Feature | Priority | SP |
|---|---|---|---|---|
| US10 | As a user, I want to see which slots are free for a facility and day so that I can pick a time without asking the office. | F3 | High | 8 |
| US11 | As a user, I want to book one or two consecutive free slots and get a reference. | F4 | High | 8 |
| US12 | As a user, I want to cancel my booking so that others can use the slot. | F4 | Medium | 3 |
| US13 | As the system, I want overlapping bookings rejected even when two people book at the same moment. | F4 | High | 5 |
| US14 | As an admin, I want to cancel any booking with a reason the user can see. | F4 | Medium | 2 |
| US15 | As an admin, I want to close facilities for haze or maintenance so that no one books them and affected bookings are cancelled. | F7 (early) | High | 5 |
| | **Total** | | | **31** |

### 2.2 Acceptance criteria

| AC | Story | Criterion | Requirement |
|---|---|---|---|
| AC13 | US10 | Every slot within opening hours shows its status in words as well as colour. | FR3.1 |
| AC14 | US10 | A booking by another user appears without reloading (live, or within 10–30 s when polling). | FR3.2 |
| AC15 | US10 | Times are Malaysia time on any device. | FR3.4 |
| AC16 | US10 | Students and staff never see who holds a slot; admins do. | FR3.5 |
| AC17 | US10 | Only today to +7 days can be viewed. | FR3.6 |
| AC18 | US11 | Past, off-grid, out-of-hours, longer than 2 slots and beyond 7 days are refused, each with its own BM/EN message. | FR4.3 |
| AC19 | US11 | At most 2 upcoming bookings per user per facility. | FR4.4 |
| AC20 | US11 | Each booking gets a reference (`4S-XXXXXXXX`) and appears in My Bookings. | FR4.7 |
| AC21 | US13 | Of 20 simultaneous requests for one slot, exactly one succeeds; the rest get HTTP 409. | FR4.1 |
| AC22 | US13 | Back-to-back bookings (10:00–11:00 and 11:00–12:00) are both accepted. | FR4.2 |
| AC23 | US12 | Owners cancel up to 2 hours before; the record stays and the slot frees at once. | FR4.5 |
| AC24 | US14 | Admin cancellation needs a reason, shown to the user. | FR4.6 |
| AC25 | US15 | A closure cancels the confirmed bookings it covers, shows "Closed · reason" on the calendar and blocks new bookings; indoor courts stay open during an outdoor (haze) closure. | FR4.8 |

### 2.3 Sprint backlog and allocation

| Task | Story | Description | SP | Owner | Status |
|---|---|---|---|---|---|
| FB-33 | US10 | Live availability calendar UI | 8 | Abdelrahman | Review |
| FB-34 | US11–14 | Booking and cancellation API with conflict handling | 8 | Alrashadi | Review |
| FB-35 | US13 | Exclusion constraint and booking functions in PostgreSQL | 5 | Adnan | Review |
| FB-36 | US12–13 | Concurrency and cancellation test cases | 3 | Mohamed | Done |
| FB-41 | All | UTM KL requirements research | 3 | Mohamed | Done |
| FB-42 | US15 | Closure functions and API | 5 | Adnan | Review |
| FB-43 | US12, US15 | My Bookings and admin closures pages | 5 | Abdelrahman | Review |
| FB-44 | US10 | Realtime change feed and polling fallback | 3 | Alrashadi | Review |
| FB-45 | All | Sprint 2 report, slides and screenshots | 3 | Mohamed | Review |
| FB-46 | All | Sprint 2 planning, integration and demo | 2 | Ahmed | In Progress |
| | | **Total** | **45** | | |

### 2.4 Definition of Done

Implemented · committed with the Jira key · reviewed by another member · merged to `main` · acceptance criteria met · tests pass · no critical defects · documentation updated.

---

## Chapter 3: Development and Implementation

### 3.1 Development environment

| Tool | Use |
|---|---|
| React 19 + Vite, React Router | Frontend |
| Node.js 22 + Express 5 | REST API |
| Supabase: PostgreSQL 15+, Auth, Realtime (Singapore) | Data, sign-in, live updates |
| PostgreSQL `btree_gist`, `tstzrange` | Double-booking prevention |
| Node test runner + Supertest, Vitest, Playwright | API, UI and browser tests |
| GitHub, Jira (`FB`) | Version control, task board |

### 3.2 Implemented functionalities

| Story | Functionality | Owner | Status | Evidence |
|---|---|---|---|---|
| US10 | Calendar: date strip (today … +7), slot grid with text status, legend, live indicator | Abdelrahman | Implemented, tested | `frontend/src/pages/BookPage.jsx`; Figs. 1, 6, 8, 10 |
| US10 | Availability function: slots in Malaysia time, holder hidden except for admins | Adnan | Implemented, tested | `get_availability` in `database/migrations/002_sprint2_bookings.sql` |
| US10 | Realtime change feed (`slot_changes`) and 10–30 s polling fallback | Alrashadi, Adnan | Implemented; Realtime needs the live project | `frontend/src/lib/realtime.js` |
| US11, US13 | `create_booking`: all rules in one transaction; exclusion constraint; `SLOT_TAKEN` → HTTP 409 | Adnan, Alrashadi | Implemented, tested | Figs. 2–3 |
| US12, US14 | `cancel_booking`: owner cut-off, admin reason, record kept | Adnan, Alrashadi | Implemented, tested | Figs. 4–5 |
| US15 | `create_closure` / `lift_closure`; admin page | Adnan, Abdelrahman | Implemented, tested | Figs. 7–9 |

**Figure 1. Choosing two consecutive slots** (09:00, 18:00 and 19:00 are booked by others)
![Calendar selection](screenshots/sprint2/01-calendar-select.png)

**Figure 2. Booking confirmed with a reference**
![Booking confirmed](screenshots/sprint2/02-booking-confirmed.png)

**Figure 3. A second student tried to book the same slot at the same time: 409 "slot taken", and the slot now shows as Booked**
![Conflict](screenshots/sprint2/03-conflict-409.png)

**Figure 4. My Bookings: cancelling asks for confirmation**
![Cancel](screenshots/sprint2/04-my-bookings-cancel.png)

**Figure 5. The cancelled booking moves to Past and the slot frees**
![After cancel](screenshots/sprint2/05-my-bookings-after-cancel.png)

**Figure 6. Admins can see who holds each slot**
![Admin calendar](screenshots/sprint2/06-admin-calendar-holders.png)

**Figure 7. Admin closes all outdoor facilities for haze (API above 100)**
![Haze closure](screenshots/sprint2/07-admin-haze-closure.png)

**Figure 8. The football field's slots show "Closed · Haze"**
![Closed calendar](screenshots/sprint2/08-calendar-closed-haze.png)

**Figure 9. An affected student sees the reason, in Bahasa Melayu**
![Closure in BM](screenshots/sprint2/09-my-bookings-closure-bm.png)

**Figure 10. Calendar on a 360 px phone screen**

<img src="screenshots/sprint2/10-mobile-calendar.png" alt="Mobile calendar" width="300">

### 3.3 System integration

```mermaid
flowchart LR
    U["Students / Staff / Admins"]
    subgraph CF["Cloudflare"]
        FE["React app<br/>calendar, My Bookings, admin"]
    end
    subgraph API["Express REST API"]
        MW["Token + role check"]
        BK["/api/bookings"]
        AV["/api/facilities/:id/availability"]
        CL["/api/closures"]
    end
    subgraph SB["Supabase (Singapore)"]
        FN["create_booking · cancel_booking<br/>get_availability · create_closure"]
        DB[("bookings (exclusion constraint)<br/>closures · slot_changes")]
        RT["Realtime"]
    end
    U --> FE
    FE -->|"JSON + Bearer token"| MW
    MW --> BK & AV & CL
    BK & AV & CL -->|"RPC as the signed-in user"| FN
    FN --> DB
    DB -->|"slot_changes insert"| RT
    RT -.->|"facility changed → re-fetch"| FE
```

**What happens when two people book the same slot**

```mermaid
sequenceDiagram
    participant A as Siti (browser)
    participant B as Ali (browser)
    participant API as Express API
    participant DB as PostgreSQL
    A->>API: POST /api/bookings 10:00–12:00
    B->>API: POST /api/bookings 10:00–11:00
    API->>DB: create_booking (Siti)
    API->>DB: create_booking (Ali)
    DB-->>API: Siti: row inserted (4S-…)
    DB-->>API: Ali: exclusion violation → SLOT_TAKEN
    API-->>A: 201 Created + reference
    API-->>B: 409 "Sorry, someone has just booked this slot"
    DB-->>B: slot_changes → Realtime → calendar refreshes
```

**Sprint 2 data model**

```mermaid
erDiagram
    FACILITIES ||--o{ BOOKINGS : "is booked in"
    PROFILES ||--o{ BOOKINGS : "makes"
    FACILITIES ||--o{ CLOSURES : "may be closed by"
    FACILITIES ||--o{ SLOT_CHANGES : "announces"
    BOOKINGS {
        uuid id PK
        text reference "4S-XXXXXXXX"
        uuid facility_id FK
        uuid user_id FK
        tstzrange slot "[start, end)"
        text status "confirmed or cancelled"
        uuid cancelled_by FK
        text cancel_reason
    }
    CLOSURES {
        uuid id PK
        text scope "facility, outdoor or all"
        uuid facility_id FK
        tstzrange period
        text reason_category "haze, maintenance…"
        text note
        boolean active
    }
    SLOT_CHANGES {
        bigint id PK
        uuid facility_id FK
        timestamptz changed_at
    }
```

The key rule is one line of SQL:

```sql
constraint bookings_no_overlap exclude using gist (facility_id with =, slot with &&)
  where (status = 'confirmed')
```

Bookings and closures change only through the database functions (`security definer`), which check every rule in one transaction. Row-Level Security lets users read only their own bookings. `slot_changes` carries only facility ids, so the live feed never reveals who booked.

### 3.4 API added in Sprint 2

| Method | Endpoint | Result |
|---|---|---|
| GET | `/api/facilities/:id/availability?date=` | Slots with status, reason; own booking id; holder for admins |
| POST | `/api/bookings` | 201 booking; 409 `SLOT_TAKEN` / `FACILITY_CLOSED` / `LIMIT_REACHED`; 422 rule codes |
| GET | `/api/bookings/me` | Upcoming and past |
| POST | `/api/bookings/:id/cancel` | Owner (before cut-off) or admin (with reason) |
| GET / POST | `/api/closures` | List; admins create (returns how many bookings were cancelled) |
| POST | `/api/closures/:id/lift` | Admins reopen |

Every error carries a code and both languages, e.g. `{ "code": "SLOT_TAKEN", "error": "Sorry, someone has just booked this slot…", "errorMs": "Maaf, slot ini baru sahaja ditempah…" }`.

### 3.5 Source code management

| Practice | State |
|---|---|
| Branch | `feature/sprint2-f3-f4`, merged to `main` |
| Commits | One per module with Jira keys: database (FB-21–23, FB-35), backend (FB-24–26, FB-34), frontend (FB-28–29, FB-33), screenshots (FB-36) |
| Rebuild and test | `database/tests/run_tests.sh`; `npm test` in `backend/` and `frontend/`; `tests/e2e/run_e2e.py` |

### 3.6 Software testing

| Test | Description | Expected | Actual | Status |
|---|---|---|---|---|
| TC11 | Open the futsal calendar for tomorrow | 14 slots 08:00–22:00; others' bookings "Booked" | As expected | Pass |
| TC12 | Select 10:00 and 11:00, confirm | 201; reference `4S-…`; listed in My Bookings | As expected | Pass |
| TC13 | Second user confirms 10:00 at the same time | 409 with BM/EN message; slot shows Booked | As expected | Pass |
| TC14 | 20 users book the same slot simultaneously | 1 success, 19 `SLOT_TAKEN`, 1 row stored | 1 / 19 / 1 | Pass |
| TC15 | Book 10:00–11:00 and 11:00–12:00 | Both accepted | As expected | Pass |
| TC16 | Book 07:00; 10:30; 21:00 for 2 h; Saturday 19:00; 8 days ahead; 3 slots; in the past | `OUTSIDE_HOURS`, `NOT_ALIGNED`, `OUTSIDE_HOURS`, `OUTSIDE_HOURS`, `BEYOND_WINDOW`, `TOO_LONG`, `IN_PAST` | As expected | Pass |
| TC17 | Third upcoming booking at one facility | `LIMIT_REACHED`; other facilities unaffected | As expected | Pass |
| TC18 | Cancel own booking 24 h ahead; then another 1.5 h ahead | Cancelled and slot freed; then `TOO_LATE_TO_CANCEL` | As expected | Pass |
| TC19 | Cancel someone else's booking | 404 (existence not revealed) | As expected | Pass |
| TC20 | Admin cancels without, then with, a reason | `REASON_REQUIRED`; then cancelled, reason shown to user | As expected | Pass |
| TC21 | Admin closes outdoor facilities for haze | Outdoor bookings cancelled; slots "Closed · Haze"; indoor badminton still bookable | As expected | Pass |
| TC22 | Book a closed facility; lift closure; book again | `FACILITY_CLOSED`; then 201 | As expected | Pass |
| TC23 | Student vs admin view of a booked slot | Holder hidden; admin sees name | As expected | Pass |
| TC24 | Device in UTC shows a 10:00+08 slot | "10:00" | As expected | Pass |
| TC25 | Calendar at 360 px width | No horizontal scroll | scrollWidth 360 | Pass |

**Automated suites (16 Dec 2026):**

| Suite | Where | Result |
|---|---|---|
| Database rules + RLS (real PostgreSQL 16) | `database/tests/run_tests.sql` | 46 / 46 |
| Concurrency (20 parallel sessions) | `database/tests/concurrency.sh` | Pass |
| API (fixed clock) | `backend/test/` | 33 / 33 |
| Frontend unit (validation, time, BM/EN) | `frontend/src/**/*.test.js` | 19 / 19 |
| Browser end-to-end (Chromium) | `tests/e2e/run_e2e.py` | 24 / 24 |

**Not yet verified:** the live Supabase project (Auth emails, the sign-up hook and Realtime delivery) because the project hasn't been created. The database code ran on PostgreSQL 16 with a stand-in for Supabase's `auth` schema, and the API ran against in-memory services that follow the same rules.

### 3.7 Technical challenges and solutions

| Challenge | Cause | Solution | Status |
|---|---|---|---|
| Race between two bookings | Checking "is it free?" in code then inserting leaves a gap | Exclusion constraint inside PostgreSQL; tested with 20 parallel requests | Resolved |
| Booking cap could be raced | Two requests by one user could both pass the count | Per-user transaction lock (`pg_advisory_xact_lock`) | Resolved |
| Live updates without leaking names | Realtime follows RLS; users can't read others' bookings | Separate `slot_changes` feed with facility ids only | Resolved |
| Time zones | Devices may not be set to Malaysia time | Store `timestamptz`; display with `Asia/Kuala_Lumpur` | Resolved |
| Haze closures | Pekeliling 54/2026 closes outdoor sport when API > 100 | Closure scopes: facility, outdoor, all | Resolved |
| Live Supabase project | Not created yet | Adnan to create it in Sprint 3, week 1 | Open |

---

## Chapter 4: Sprint Progress Monitoring

### 4.1 Task board (Jira, 16 Dec 2026)

| To Do (0) | In Progress (1) | Review (7) | Done (2) |
|---|---|---|---|
| — | FB-46 Planning & integration (Ahmed) | FB-33 · FB-34 · FB-35 · FB-42 · FB-43 · FB-44 · FB-45 | FB-36 · FB-41 |

### 4.2 Burndown

| Date | Remaining SP (of 45) | Note |
|---|---|---|
| 10 Dec | 45 | Sprint start |
| 16 Dec | 39 | 6 SP Done; 37 SP built and in Review; 2 SP in progress |

### 4.3 Daily Scrum

| Date | Member | Completed | Next | Blockers |
|---|---|---|---|---|
| `[date]` | `[member]` | `[…]` | `[…]` | `[…]` |

### 4.4 Performance metrics

| Metric | Value |
|---|---|
| Planned SP | 45 (31 user-story SP) |
| Done | 6 SP |
| Built and tested, awaiting peer review | 37 SP |
| User stories implemented | 6 of 6 |
| Test cases | 15 of 15 pass (TC11–TC25) |
| Automated checks | 123 of 123 pass |

### 4.5 Individual contributions

| Member | Responsibilities | Sprint 2 work | Evidence | Status |
|---|---|---|---|---|
| AHMED SAID | PM & Scrum Master | Sprint planning, Jira, integration, merge to `main` | Jira board; Git history | In progress |
| ABDELRAHMAN ABDELKERIM | Frontend | Calendar, My Bookings, admin closures page, BM/EN text | `frontend/src/pages/` | Review |
| ALRASHADI MOHAMMED | Backend | Booking, cancellation and closure endpoints; bilingual errors; realtime client | `backend/src/routes/`, `frontend/src/lib/realtime.js` | Review |
| ADNAN GHADHBAN | Database | Exclusion constraint, booking/closure functions, change feed, DB tests | `database/migrations/002_sprint2_bookings.sql` | Review |
| MOHAMED SALAHELDIN | QA & documentation | Research, concurrency and E2E tests, report, slides | `docs/`, `tests/e2e/` | Done / Review |

The 16 December commits were pushed from a shared team account (author "5AM-Group"). Each module owner reviews their module in GitHub before it is marked Done.

### 4.6 Risks and issues

| ID | Issue | Impact | Mitigation | Status |
|---|---|---|---|---|
| I05 | Live Supabase not created | High | Create the Singapore project, run migrations, enable the hook | Open |
| I06 | Facility hours and rules unconfirmed | Medium | All rules are per-facility settings; 14 questions to the sports office | Open |
| I07 | Supabase free plan pauses after a week | Medium | Open the project before demos | Open |
| I08 | Two members not on Jira | Medium | Invite Adnan and Mohamed | Open |
| I09 | Peer review backlog (7 tasks) | Medium | Review pairs: Adnan↔Alrashadi, Abdelrahman↔Mohamed | Open |

---

## Chapter 5: Sprint Review

### 5.1 Review meeting

| Item | Detail |
|---|---|
| Date | `[date]` |
| Attendees | 5AM Group, Dr. Halinawati Bt Hirol |
| Platform | `[platform]` |
| Sprint goal | Live availability, conflict-free booking and cancellation, closures |
| Outcome | **Achieved in code and tests**; live deployment pending |

### 5.2 Demonstration of the increment

| Story | Demonstrated | Outcome |
|---|---|---|
| US10 | Calendar with booked, own, closed and past slots; live indicator | Successful (Figs. 1, 6, 8) |
| US11 | Booking two slots with a reference | Successful (Fig. 2) |
| US13 | Two users booking the same slot | Successful: one 201, one 409 (Fig. 3) |
| US12 | Cancelling from My Bookings | Successful (Figs. 4–5) |
| US14 | Admin cancelling with a reason | Successful (TC20) |
| US15 | Haze closure of outdoor facilities | Successful (Figs. 7–9) |

### 5.3 Completed and incomplete user stories

| Story | SP | Status | Remarks |
|---|---|---|---|
| US10 | 8 | Done in code | Realtime delivery to be confirmed on the live project |
| US11 | 8 | Done in code | All rules tested |
| US12 | 3 | Done in code | — |
| US13 | 5 | Done in code | 20-request concurrency test passes |
| US14 | 2 | Done in code | — |
| US15 | 5 | Done in code | Notifications to affected users in Sprint 3 (F5) |

### 5.4 Stakeholder feedback

| Feedback | From | Priority | Action |
|---|---|---|---|
| `[feedback]` | Dr. Halinawati | `[…]` | `[…]` |
| `[answers to the 14 open questions]` | Seksyen Kecemerlangan Sukan UTM KL | High | Update facility settings |

### 5.5 Product backlog updates

| Type | Update |
|---|---|
| New | Closures (US15) added from the research; notifications for closures (F5) |
| Modified | Rules became per-facility settings (slot length, window, limit, cut-off) |
| Incomplete | Live deployment; Figma wireframes (FB-27) |
| Priority | Deployment and notifications first in Sprint 3 |

---

## Chapter 6: Sprint Retrospective

| Meeting date | Facilitator | Method |
|---|---|---|
| `[date]` | Ahmed Said | Start–Stop–Continue |

| What went well | What didn't go well | What to improve |
|---|---|---|
| Research turned guesses into evidence (haze circular, UTM email domains, PDPA) | Live Supabase still not created | Create cloud accounts in week 1 |
| Conflict check proved under real concurrency | Many tasks waiting for peer review | Review within 2 days of each PR |
| Every rule has an automated test | Meetings not recorded | Fill the Daily Scrum table after each stand-up |

| ID | Action | Owner | Target | Success indicator |
|---|---|---|---|---|
| RA05 | Create the Supabase project; run migrations; enable the hook and SMTP | Adnan | Sprint 3, week 1 | Sign-up with a real UTM email works |
| RA06 | Review open pull requests in pairs | All | Within 2 days | Review column empty |
| RA07 | Record each stand-up in Chapter 4.3 | Ahmed | Every stand-up | Table filled |
| RA08 | Get answers from the sports office | Mohamed | Sprint 3, week 1 | Facility settings confirmed |

---

## Chapter 7: Preparation for Sprint 3

### 7.1 Proposed Sprint 3 goal

> *Put 4Sport online for UTM KL, notify users about their bookings and closures, add sporting events, and give administrators a dashboard.*

### 7.2 Outstanding work from Sprint 2

| Item | Work | Reason | Priority |
|---|---|---|---|
| Deployment | Supabase project (Singapore), Cloudflare Pages + Workers | Accounts not yet created | High |
| Realtime | Confirm live delivery on the real project | Needs deployment | High |
| FB-27 | Figma wireframes | Superseded by the built UI; keep for the report | Low |
| Peer reviews | 7 tasks in Review | Process | High |

### 7.3 Proposed Sprint 3 backlog

| ID | Description | Feature | Priority | SP |
|---|---|---|---|---|
| US16 | Email and in-app notice on booking, cancellation and closure; reminder 2 h before | F5 | High | 8 |
| US17 | Admins create sporting events with capacity, deadline and facility slots | F6 | High | 8 |
| US18 | Users register and unregister for events; waitlist | F6 | Medium | 5 |
| US19 | Dashboard: utilisation by facility and hour, cancellations | F7 | Medium | 5 |
| US20 | Admins edit facility details, hours and rules | F7 | High | 5 |
| US21 | Audit log of admin actions | F7 | Medium | 3 |
| US22 | Download my data; delete my account | NFR-P3 | Medium | 3 |

### 7.4 Expected Sprint 3 deliverables

- 4Sport online on Cloudflare with the Singapore Supabase project
- Notifications, events and the admin dashboard
- Facility settings confirmed by the sports office
- User acceptance testing with students and staff (target ≥ 4.0/5, ≥ 80% book unaided)
- Final report, poster and presentation
