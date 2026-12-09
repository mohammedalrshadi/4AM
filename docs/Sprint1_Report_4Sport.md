# 4Sport — Progress 1 (Sprint 1) Report

| | |
|---|---|
| **Course** | SCSE2243-16 Application Development Project I |
| **Lecturer** | Dr. Halinawati Bt Hirol |
| **Group** | 5AM Group, UTM Kuala Lumpur |
| **Sprint** | Sprint 1: project setup, F1 Login & Roles, F2 Facility Directory |
| **Report date** | 9 December 2026 (presented 10 December 2026) |
| **Status source** | Audit of GitHub repo `mohammedalrshadi/4AM` (branch `main`, commit `578d0bd`) and Jira project `FB`, 9 Dec 2026 |

> **How to read this report.** Every status in this report comes from what is actually in the GitHub repository and on the Jira board. Items are marked **Done**, **In Progress**, **Review**, **To Do** or **Planned (Sprint 2/3)**. Designs written in this report (endpoints, ERD) are marked **Proposed** until they are committed as code or migrations.

---

## 1. Project & Sprint 1 Overview

### 1.1 Problem statement
UTMKL students and staff have no single place to find sports facilities, see which slots are free, and hear about sporting events. Booking still depends on counter sign-ups during office hours, paper logbooks and a Google Form. When the team checked, the form was closed to responses. The results are overlapping reservations, wasted time and low participation in campus sport.

### 1.2 Survey highlights (n = 46 UTMKL students)

| Indicator | Result | Feature that addresses it |
|---|---|---|
| Dissatisfied with current booking (rated 1–2 of 5) | **69.6%** (mean **2.09 / 5**) | F1–F4 |
| Booking overlaps always / most of the time | **50.0%** | F4 (Sprint 2) |
| Not aware of all UTMKL sport facilities | **82.6%** | **F2 (Sprint 1)** |
| Miss events always / most of the time | **54.4%** | F6 (Sprint 3) |
| Would use a central website | **93.5%** (43 of 46) | Whole system |

### 1.3 Technology stack

| Layer | Technology | Sprint 1 use |
|---|---|---|
| Frontend | React.js | Login page, role-aware navigation, Facility Directory |
| Backend | Node.js + Express.js (REST) | `/api/auth/*`, `/api/facilities/*` |
| Database & Auth | Supabase (PostgreSQL + Supabase Auth) | `profiles`, `facilities`, `operating_hours`; RLS |
| Deployment | Cloudflare | Frontend hosting (backend hosting option still to confirm, see §3.4) |
| Design | Figma | Wireframes for Login and Directory |
| Collaboration | GitHub, Jira (project `FB`) | Version control, task board |

### 1.4 Sprint 1 goals
1. **Setup:** repository structure, branching rules, Jira board, Supabase project.
2. **F1 Login & Roles:** secure sign-in with three roles: Student, Staff, Admin.
3. **F2 Facility Directory:** browse and filter facilities for all six sports (football, badminton, tennis, futsal, basketball, volleyball) with operating hours.

---

## 2. Sprint 1 Functional & Non-Functional Requirements

### 2.1 F1: User Login & Role-Based Access Control (RBAC)

| ID | User story | Priority |
|---|---|---|
| US-1.1 | As a **student or staff member**, I want to sign in with my email and password so that my bookings are linked to me. | Must |
| US-1.2 | As a **new user**, I want to register an account so that I can use 4Sport without visiting the counter. | Must |
| US-1.3 | As the **system**, I want every account to carry exactly one role (Student, Staff or Admin) so that access can be controlled. | Must |
| US-1.4 | As an **admin**, I want admin-only pages and endpoints to be blocked for other roles so that facility settings stay protected. | Must |
| US-1.5 | As a **signed-in user**, I want my session to persist across page reloads and to be able to sign out. | Should |

**Inputs / outputs**

| Function | Input | Output |
|---|---|---|
| Register | full name, email, password, matric/staff no. | New Supabase Auth user + `profiles` row (role = `student` by default) |
| Login | email, password | Session (JWT access token) + user profile with role |
| Get current user | `Authorization: Bearer <token>` | `{ id, full_name, email, role }` |
| Role guard | token + required role | Request allowed, or `401` (no/invalid token) / `403` (wrong role) |

**Acceptance criteria**
- AC-1.1: Valid credentials sign the user in and redirect them to the Facility Directory within 3 s.
- AC-1.2: Invalid credentials show one generic error message ("Email or password is incorrect"), without revealing which field was wrong.
- AC-1.3: Empty fields or a badly formatted email are rejected on the client before any request is sent.
- AC-1.4: New accounts always get role `student`. Only an admin can change a role to `staff` or `admin`.
- AC-1.5: A Student or Staff token calling an admin endpoint receives `403 Forbidden`. A request without a token receives `401 Unauthorized`.
- AC-1.6: Passwords are handled only by Supabase Auth. The 4Sport API never stores or logs them.

### 2.2 F2: Facility Directory (6 sports)

| ID | User story | Priority |
|---|---|---|
| US-2.1 | As a **user**, I want to see every UTMKL sports facility in one list so that I know what exists. | Must |
| US-2.2 | As a **user**, I want to filter facilities by sport so that I find a court quickly. | Must |
| US-2.3 | As a **user**, I want to open a facility and see its location, description and operating hours. | Must |
| US-2.4 | As an **admin**, I want facility data to come from the database (not hard-coded) so that Sprint 3's dashboard can edit it. | Should |

**Inputs / outputs**

| Function | Input | Output |
|---|---|---|
| List facilities | optional `sport` filter | Array of active facilities: `id, name, sport, location, image_url` |
| Facility detail | facility `id` | Facility record + weekly `operating_hours` |

**Acceptance criteria**
- AC-2.1: The directory shows facilities for **all six sports**. Each sport has at least one seeded facility.
- AC-2.2: Selecting a sport tab shows only that sport's facilities. "All" shows every facility.
- AC-2.3: The detail view shows name, sport, location, description and opening/closing time for each day.
- AC-2.4: An unknown facility id returns `404` and a friendly "Facility not found" message.
- AC-2.5: Inactive facilities (`is_active = false`) are not listed.
- *Open decision for the team:* whether guests (not signed in) may view the directory. The proposal goal O1 (awareness) favours public read access.

### 2.3 Sprint 1 Non-Functional Requirements

| ID | Category | Requirement |
|---|---|---|
| NFR-1 | Security | HTTPS only; Supabase Auth for credentials; Row-Level Security (RLS) on every table; role checks on the server as well as in the UI. |
| NFR-2 | Privacy | Store only what is needed: name, email, matric/staff no., role. |
| NFR-3 | Performance | Directory page loads in under 2 s on campus Wi-Fi. |
| NFR-4 | Usability | Responsive layout from 360 px (phone) to desktop; clear sport icons and labels. |
| NFR-5 | Maintainability | Feature branches + pull request reviewed by another member before merging to `main`. |
| NFR-6 | Traceability | Every commit/PR references a Jira key (e.g. `FB-25`). |

### 2.4 Roadmap: Sprints 2–3

| Feature | Sprint | Summary | Jira | Main owner(s) |
|---|---|---|---|---|
| F3 Live Availability Calendar | 2 | Available / Booked / Maintenance slots by facility and date | FB-16, FB-33 | Abdelrahman |
| F4 Booking & Cancellation with Conflict Check | 2 | Book/cancel; overlapping requests rejected atomically | FB-16, FB-34, FB-35, FB-36 | Alrashadi, Adnan, Mohamed |
| F6 Events | 3 | Browse and register for sporting events | FB-17, FB-37 | Abdelrahman, Alrashadi |
| F7 Admin Dashboard | 3 | Operating hours, maintenance blocks, all bookings | FB-17, FB-38 | Adnan, Abdelrahman |
| F5 Notifications | 3 | Booking confirmation, cancellation, reminders | FB-17, FB-39 | Alrashadi |
| UAT | 3 | Target ≥ 4.0/5 satisfaction, ≥ 80% unaided booking | FB-40 | Mohamed, Ahmed |

---

## 3. System Architecture & Current Progress

### 3.1 High-level architecture (Proposed)

```mermaid
flowchart LR
    U["Users: Student / Staff / Admin<br/>(browser, phone or laptop)"]
    subgraph CF["Cloudflare"]
        FE["React.js SPA<br/>Login, Directory"]
    end
    subgraph API["Node.js + Express.js REST API"]
        AR["/api/auth<br/>register, login, me"]
        FR["/api/facilities<br/>list, detail"]
        MW["Middleware<br/>verify JWT + role guard"]
    end
    subgraph SB["Supabase"]
        AUTH["Supabase Auth"]
        DB[("PostgreSQL<br/>profiles, facilities,<br/>operating_hours + RLS")]
    end
    U -->|HTTPS| FE
    FE -->|"JSON over HTTPS + Bearer JWT"| MW
    MW --> AR
    MW --> FR
    AR --> AUTH
    AR --> DB
    FR --> DB
```

### 3.2 Sprint 1 ERD (Proposed, to be confirmed and migrated under FB-21)

```mermaid
erDiagram
    AUTH_USERS ||--|| PROFILES : "has one"
    FACILITIES ||--o{ OPERATING_HOURS : "open during"

    AUTH_USERS {
        uuid id PK "managed by Supabase Auth"
        text email
    }
    PROFILES {
        uuid id PK "FK to auth.users.id"
        text full_name
        text email
        text matric_or_staff_no
        text role "student, staff or admin"
        timestamptz created_at
    }
    FACILITIES {
        uuid id PK
        text name
        text sport "one of the 6 sports"
        text location
        text description
        text image_url
        boolean is_active
    }
    OPERATING_HOURS {
        uuid id PK
        uuid facility_id FK
        smallint day_of_week "0 = Sunday"
        time open_time
        time close_time
    }
```

**Design notes.** `role` and `sport` are text columns with `CHECK` constraints, which is simpler than lookup tables for a fixed list. Proposed RLS rules: any signed-in user can `SELECT` active facilities and hours. Only `admin` can `INSERT/UPDATE/DELETE` facilities. Users can read and update their own `profiles` row but cannot change `role`. Sprint 2 adds `bookings` and `maintenance_blocks`, and Sprint 3 adds `events` and `event_registrations`.

### 3.3 Proposed Sprint 1 API contract (FB-25, FB-26)

| Method | Endpoint | Auth | Purpose |
|---|---|---|---|
| POST | `/api/auth/register` | none | Create account (role defaults to `student`) |
| POST | `/api/auth/login` | none | Return session token + profile |
| GET | `/api/auth/me` | Bearer | Current user and role |
| GET | `/api/facilities?sport=badminton` | Bearer* | List active facilities, optional sport filter |
| GET | `/api/facilities/:id` | Bearer* | Facility detail + operating hours |

\* Subject to the guest-access decision in §2.2.

### 3.4 Current progress: status of actual repo items (audit 9 Dec 2026)

| Item | Path / evidence | Jira | Owner | Status |
|---|---|---|---|---|
| Project README | `README.md`, commits `249afd6`, `4d11e24`, `578d0bd` (Oct–Nov 2026) | FB-18 | Ahmed | **Done** (Index Table added on branch `docs/sprint1-report`) |
| Sprint 1 docs | `docs/` (this report, Jira sheet, presentation script) | FB-31, FB-32 | Mohamed | **Review** (added on branch `docs/sprint1-report`) |
| Repo folder structure | `frontend/`, `backend/`, `database/` **not yet created** | FB-18 | Ahmed | **In Progress** |
| Jira board | Project `FB`, issues FB-13 to FB-40 created 9 Dec | FB-19 | Ahmed | **In Progress** (2 members not yet on the Jira site) |
| Survey insights & requirements | Proposal report, Appendix A | FB-30 | Mohamed | **Done** |
| Figma wireframes | No Figma link in repo; proposal has a low-fi booking mockup (Fig. 7) | FB-27 | Abdelrahman | **To Do** |
| React Login + role navigation | not in repo | FB-28 | Abdelrahman | **To Do** |
| React Facility Directory | not in repo | FB-29 | Abdelrahman | **To Do** |
| Express server + Supabase SDK | not in repo | FB-24 | Alrashadi | **To Do** |
| Auth endpoints | not in repo (contract in §3.3) | FB-25 | Alrashadi | **To Do** |
| Facility endpoints | not in repo (contract in §3.3) | FB-26 | Alrashadi | **To Do** |
| DB schema / ERD / migrations | no SQL or migrations in repo (draft ERD in §3.2) | FB-21 | Adnan | **To Do** |
| Supabase project + 6-sport seed | not in repo | FB-22 | Adnan | **To Do** |
| RLS policies + Cloudflare staging | not in repo | FB-23 | Adnan | **To Do** |
| Code integration & demo flow | no PRs yet | FB-20 | Ahmed | **To Do** |

**Known risks and blockers.**
1. **No application code in GitHub yet.** All F1/F2 build tasks are still To Do. Any code on members' laptops must be pushed so it counts as evidence.
2. **Backend hosting:** Express does not run unchanged on Cloudflare Workers. Adnan needs to decide between Cloudflare Workers with an Express-compatible adapter and a separate Node host, with Cloudflare Pages for the frontend. The proposal already lists this risk.
3. **Jira setup:** `FB` is a business project. It has no Sprints, Epics or Story Points fields, and Adnan and Mohamed are not yet users on the site, so their tasks cannot be assigned.

---

## 4. Sprint 1 Verification & Test Cases

Status for all cases: **Not yet executed**. They are blocked until FB-24 to FB-29 are merged. They will run against the staging build.

| TC | Feature | Pre-condition | Steps | Expected result |
|---|---|---|---|---|
| TC-01 | F1 Login (valid) | Seeded student account | Enter valid email + password → Sign in | Redirected to Directory; navbar shows Student menu (AC-1.1) |
| TC-02 | F1 Login (invalid) | Seeded account | Enter correct email + wrong password | Generic "Email or password is incorrect"; no session (AC-1.2) |
| TC-03 | F1 Validation | — | Submit empty form; then `abc@` as email | Inline errors; no API request sent (AC-1.3) |
| TC-04 | F1 Registration default role | — | Register a new account → call `GET /api/auth/me` | `role = "student"` (AC-1.4) |
| TC-05 | F1 RBAC | Student token | Call an admin-only endpoint; repeat with no token | `403 Forbidden`; `401 Unauthorized` without token (AC-1.5) |
| TC-06 | F2 All sports listed | 6-sport seed loaded | Open Directory, tab "All" | Facilities for football, badminton, tennis, futsal, basketball and volleyball all shown (AC-2.1) |
| TC-07 | F2 Filter | Seed loaded | Select "Badminton" | Only badminton facilities shown; count matches DB (AC-2.2) |
| TC-08 | F2 Detail / not found | Seed loaded | Open a facility; then open `/facilities/<random-uuid>` | Location, description, weekly hours shown; unknown id → "Facility not found" / `404` (AC-2.3, AC-2.4) |

Bugs will be logged as Jira issues labelled `bug` and linked to the failing test case.

---

## 5. Individual Contribution Matrix

GitHub evidence is the commit history on `main` as of 9 Dec 2026. Jira evidence is project `FB`.

| Member (Matric) | Module (graded scope) | Sprint 1 Jira tasks | GitHub evidence to date | Sprint 1 deliverables |
|---|---|---|---|---|
| **Ahmed Said** (A24MJ3026) | Project Manager & Scrum Master | FB-18 repo structure & Index Table · FB-19 Jira board & ownership · FB-20 integration & demo flow | None under own account yet. README Index Table drafted in branch `docs/sprint1-report`; Ahmed to review and merge | Jira board, README Index Table, repo folder/branch rules, presentation lead |
| **Abdelrahman Abdelkerim** (A24MJ3025) | Frontend Lead (UI/UX) | FB-27 Figma wireframes · FB-28 React Login & role nav · FB-29 React 6-sport Directory | None yet (planned `feature/frontend-login`, `feature/frontend-directory`) | Figma file link, `frontend/` React app with Login + Directory |
| **Alrashadi Mohammed** (A24MJ4015) | Backend Lead | FB-24 Express server · FB-25 Auth endpoints · FB-26 Facility endpoints | 3 commits (`249afd6`, `4d11e24`, `578d0bd`): repo creation and README; branch `mohammed/ui-requirements` | `backend/` Express API implementing §3.3 |
| **Adnan Ghadhban** (A24MJ4019) | Database & Deployment Lead | FB-21 schema & ERD · FB-22 Supabase + 6-sport seed · FB-23 RLS + Cloudflare staging | None yet (planned `database/migrations/`) | SQL migrations, seed script, RLS policies, staging URL |
| **Mohamed Salaheldin** (A24MJ4013) | QA & Documentation Lead | FB-30 survey insights (Done) · FB-31 Sprint 1 report · FB-32 test plan & cases | None under own account yet. Sprint 1 docs drafted in branch `docs/sprint1-report`; Mohamed to review and commit edits under own account | This report, test cases TC-01 to TC-08, bug log |

**Action for every member before the next sprint:** commit under your own GitHub account and reference your Jira key in each commit message (e.g. `FB-29: add sport filter tabs`). Individual marks depend on this evidence.
