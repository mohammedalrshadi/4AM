# 4Sport — Progress 1 (Sprint 1) Report

| | |
|---|---|
| **Course** | SCSE2243-16 Application Development Project I |
| **Lecturer** | Dr. Halinawati Bt Hirol |
| **Group** | 5AM Group, UTM Kuala Lumpur |
| **Project** | 4Sport: sports facility booking for the UTMKL community (Health & Lifestyle) |
| **Sprint** | Sprint 1: project setup, F1 Login & Roles, F2 Facility Directory |
| **Report date** | 10 December 2026 (Sprint 1 Review) |
| **Status source** | GitHub repo `mohammedalrshadi/4AM` (`main` @ `578d0bd`) and Jira project `FB`, checked 10 Dec 2026 |

Text in `[square brackets]` is for the team to fill in, because only the team knows those facts (meeting dates, feedback, decisions).

---

## Chapter 1: Sprint Goal and Planning

### 1.1 Sprint overview

| Item | Detail |
|---|---|
| Project name | 4Sport: UTMKL Sports Facility Booking System |
| Sprint number | Sprint 1 of 3 |
| Sprint duration | `[start date]` to 10 Dec 2026 (`[n]` weeks) |
| Product Owner | `[name: e.g. the lecturer as client, or a named team member]` |
| Scrum Master | Ahmed Said (A24MJ3026) |
| Development team | 5 members: Abdelrahman Abdelkerim (Frontend), Alrashadi Mohammed (Backend), Adnan Ghadhban (Database & Deployment), Mohamed Salaheldin (QA & Documentation), Ahmed Said (PM) |

**Problem in brief.** UTMKL students and staff have no single place to find sports facilities, see free slots or hear about events. A survey of 46 UTMKL students found that 69.6% are dissatisfied with booking (mean 2.09 / 5), 50.0% face overlapping reservations, 82.6% don't know all the facilities, 54.4% miss events, and 93.5% would use a central website.

### 1.2 Sprint goal

> *Establish the foundation of 4Sport: set up the project and database, let Students, Staff and Admins sign in with the right access (F1), and let users discover facilities for all six sports (F2).*

### 1.3 Sprint objectives

1. Set up the development environment: GitHub repository structure, branching rules, Jira board, Supabase project.
2. Implement user registration and login with three roles: Student, Staff, Admin (F1).
3. Create the initial database structure (profiles, facilities, operating hours) with access rules.
4. Implement the Facility Directory for football, badminton, tennis, futsal, basketball and volleyball (F2).
5. Write and run functional test cases for F1 and F2.

### 1.4 Sprint scope

| In scope (Sprint 1) | Out of scope (later sprints) |
|---|---|
| ✔ Project and repository setup | ✘ Live availability calendar (F3, Sprint 2) |
| ✔ User registration and login | ✘ Booking and cancellation with conflict check (F4, Sprint 2) |
| ✔ Role-based access: Student, Staff, Admin | ✘ Notifications (F5, Sprint 3) |
| ✔ Facility Directory with sport filter and details | ✘ Events and registration (F6, Sprint 3) |
| ✔ Initial database: profiles, facilities, operating hours | ✘ Admin dashboard (F7, Sprint 3) |
| ✔ Sprint 1 test cases | ✘ Native mobile app, maps, analytics (future work) |

### 1.5 Sprint planning meeting

| Item | Detail |
|---|---|
| Meeting date | `[date]` |
| Attendees | `[names]` |
| Platform | `[e.g. Google Meet / Discord / in person]` |
| Agenda | Define the sprint goal, select user stories, estimate story points, assign tasks to module owners |
| Outcome | Sprint 1 backlog of 9 user stories and 15 tasks (55 story points), one module owner per area. Recorded in Jira FB-13 to FB-32. |

**Evidence:** meeting minutes `[link]` · Jira board https://mohmedalrashadi.atlassian.net/jira/core/projects/FB/board · planning screenshot `[link]`

---

## Chapter 2: Sprint Backlog and Task Allocation

### 2.1 Selected product backlog items

| ID | User story | Feature | Priority | Story points |
|---|---|---|---|---|
| US01 | As a student or staff member, I want to sign in with my email and password so that my bookings are linked to me. | F1 | High | 5 |
| US02 | As a new user, I want to register an account so that I can use 4Sport without visiting the counter. | F1 | High | 3 |
| US03 | As the system, I want every account to carry exactly one role (Student, Staff, Admin) so that access can be controlled. | F1 | High | 3 |
| US04 | As an admin, I want admin-only pages and endpoints blocked for other roles so that facility settings stay protected. | F1 | High | 5 |
| US05 | As a signed-in user, I want my session to persist across reloads and to be able to sign out. | F1 | Medium | 2 |
| US06 | As a user, I want to see every UTMKL sports facility in one list so that I know what exists. | F2 | High | 3 |
| US07 | As a user, I want to filter facilities by sport so that I find a court quickly. | F2 | High | 2 |
| US08 | As a user, I want to open a facility and see its location, description and operating hours. | F2 | High | 3 |
| US09 | As an admin, I want facility data to come from the database so that the Sprint 3 dashboard can edit it. | F2 | Medium | 3 |
| | **Total user story points** | | | **29** |

### 2.2 Acceptance criteria

| AC ID | Story | Acceptance criterion |
|---|---|---|
| AC01 | US01 | Valid credentials sign the user in and open the Facility Directory within 3 s. |
| AC02 | US01 | Invalid credentials show one generic message ("Email or password is incorrect"), never which field was wrong. |
| AC03 | US01, US02 | Empty fields or a badly formatted email are rejected before any request is sent. |
| AC04 | US02, US03 | New accounts always get role `student`; only an Admin can change a role. |
| AC05 | US04 | A Student or Staff token calling an admin endpoint gets `403`; no token gets `401`. |
| AC06 | US01, US02 | Passwords are handled only by Supabase Auth; the API never stores or logs them. |
| AC07 | US05 | The session survives a page reload; Sign out ends it. |
| AC08 | US06 | Facilities for all six sports are listed; inactive facilities are hidden. |
| AC09 | US07 | Selecting a sport shows only that sport; "All" shows every facility. |
| AC10 | US08 | Detail view shows name, sport, location, description and daily hours; an unknown id returns `404` "Facility not found". |
| AC11 | US09 | Facility records are read from the `facilities` table, not hard-coded in the frontend. |

*Open decision:* whether guests (not signed in) may browse the directory.

### 2.3 Sprint backlog (technical tasks)

| Task | Related story | Task description | Est. (SP) |
|---|---|---|---|
| FB-18 | Enabler | Repository structure, branch rules, README Index Table | 3 |
| FB-19 | Enabler | Jira board, backlog and module ownership | 2 |
| FB-20 | US01–US09 | Code integration and Sprint 1 demo flow | 3 |
| FB-21 | US03, US06–US09 | Database schema and ERD | 5 |
| FB-22 | US06, US09 | Supabase project and seed data for 6 sports | 3 |
| FB-23 | US03, US04 | Row-Level Security policies and Cloudflare staging | 5 |
| FB-24 | Enabler | Express.js server and Supabase SDK setup | 3 |
| FB-25 | US01–US04 | Auth endpoints: register, login, me + role guard | 5 |
| FB-26 | US06–US08 | Facility endpoints with sport filter | 5 |
| FB-27 | US01, US06–US08 | Figma wireframes for Login and Directory | 3 |
| FB-28 | US01, US02, US05 | React Login and role-based navigation | 5 |
| FB-29 | US06–US08 | React 6-sport Facility Directory | 5 |
| FB-30 | Requirements | Survey insights and stakeholder requirements | 2 |
| FB-31 | Documentation | Sprint 1 report and functional specification | 3 |
| FB-32 | All | Sprint 1 test plan and test cases | 3 |
| | | **Total task points** | **55** |

### 2.4 Task allocation and status

| Member | Tasks | Status (Jira, 10 Dec 2026) |
|---|---|---|
| Ahmed Said | FB-18, FB-19, FB-20 | In Progress, In Progress, To Do |
| Abdelrahman Abdelkerim | FB-27, FB-28, FB-29 | To Do, To Do, To Do |
| Alrashadi Mohammed | FB-24, FB-25, FB-26 | To Do, To Do, To Do |
| Adnan Ghadhban | FB-21, FB-22, FB-23 | To Do, To Do, To Do |
| Mohamed Salaheldin | FB-30, FB-31, FB-32 | Done, Review, Review |

### 2.5 Definition of Done (DoD)

A backlog item is done only when:
- ☐ the functionality is implemented;
- ☐ the source code is committed to GitHub under the member's own account, with the Jira key in the commit message;
- ☐ the code is reviewed by another member through a pull request;
- ☐ the code is merged and integrated into `main`;
- ☐ every acceptance criterion is satisfied;
- ☐ the related test cases pass;
- ☐ no critical defects remain open;
- ☐ the README and documentation are updated.

**Evidence:** product backlog and task assignments on the Jira FB board · `docs/Jira_Sprint1_4Sport.md`

---

## Chapter 3: Development and Implementation

### 3.1 Development environment

| Tool | Role |
|---|---|
| React.js | Frontend |
| Node.js + Express.js | Backend REST API |
| Supabase (PostgreSQL + Auth) | Database and authentication |
| JavaScript | Programming language (frontend and backend) |
| Cloudflare | Hosting and deployment |
| Figma | Wireframes and UI design |
| GitHub | Version control |
| Jira (project `FB`) | Project management |
| `[e.g. VS Code, Postman]` | Development and API testing tools |

### 3.2 Implemented functionalities

| Story | Functionality | Developer | Status | Evidence |
|---|---|---|---|---|
| US01, US02, US05 | Login, registration, session (React) | Abdelrahman | Not started in repo | `[screenshot / commit link]` |
| US01–US04 | Auth endpoints and role guard (Express) | Alrashadi | Not started in repo | `[commit / PR link]` |
| US03, US06–US09 | Database schema, seed, RLS (Supabase) | Adnan | Not started in repo | `[migration file / screenshot]` |
| US06–US08 | Facility Directory (React + API) | Abdelrahman, Alrashadi | Not started in repo | `[screenshot / commit link]` |

As of 10 Dec 2026 no application code is in the GitHub repository, so no user story has been implemented yet. Work done outside GitHub (Figma file, Supabase project, local code) should be pushed or linked above before it can count as evidence.

### 3.3 System integration (proposed design)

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

**Sprint 1 data model (proposed; to be migrated under FB-21)**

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

Proposed access rules: any signed-in user can read active facilities and hours; only `admin` can change them; users can read and update their own profile but not their `role`.

**Proposed API contract (FB-25, FB-26)**

| Method | Endpoint | Auth | Purpose |
|---|---|---|---|
| POST | `/api/auth/register` | none | Create account (role defaults to `student`) |
| POST | `/api/auth/login` | none | Return session token + profile |
| GET | `/api/auth/me` | Bearer | Current user and role |
| GET | `/api/facilities?sport=badminton` | Bearer* | List active facilities, optional sport filter |
| GET | `/api/facilities/:id` | Bearer* | Facility detail + operating hours |

\* Subject to the guest-access decision.

### 3.4 Source code management

| Practice | Current state |
|---|---|
| Repository | https://github.com/mohammedalrshadi/4AM |
| Branches | `main`; `mohammed/ui-requirements` (no extra commits yet). Planned: `feature/<module>-<name>` per task |
| Commits | 3 commits on `main` (15 Oct to 12 Nov 2026), all README changes, by Alrashadi |
| Pull requests | None yet. Planned: every feature merges through a PR reviewed by another member |
| Issue management | Tasks tracked in Jira (FB-13 to FB-40); bugs to be logged in Jira and linked to test cases |

### 3.5 Software testing

| Test ID | Test description | Expected result | Actual result | Status |
|---|---|---|---|---|
| TC01 | Login with valid student credentials | Directory opens; Student menu shown | — | Not run |
| TC02 | Login with wrong password | Generic error; no session created | — | Not run |
| TC03 | Submit empty form, then email `abc@` | Inline errors; no API request sent | — | Not run |
| TC04 | Register a new account, then `GET /api/auth/me` | `role = "student"` | — | Not run |
| TC05 | Student token calls an admin endpoint; then no token | `403`; `401` without token | — | Not run |
| TC06 | Open Directory, tab "All" | Facilities for all six sports shown | — | Not run |
| TC07 | Select "Badminton" | Only badminton facilities; count matches database | — | Not run |
| TC08 | Open a facility; then an unknown id | Location and weekly hours shown; unknown id gives `404` | — | Not run |

The tests are blocked until FB-24 to FB-29 are merged. They will run on the staging build.

### 3.6 Technical challenges and solutions

| Challenge | Cause | Proposed solution | Status |
|---|---|---|---|
| Express backend hosting on Cloudflare | Express doesn't run unchanged on Cloudflare Workers | Use an Express-compatible adapter on Workers, or host the API separately and keep the frontend on Cloudflare Pages | Open |
| Jira project lacks Scrum features | `FB` is a business project with no Sprint, Epic or Story Points fields | Track points in `docs/Jira_Sprint1_4Sport.md`; use labels for epics; consider a Jira Software Scrum project for Sprint 2 | Workaround in place |
| Two members can't be assigned in Jira | Adnan and Mohamed aren't users on the Jira site | Invite them and assign their tasks | Open |

---

## Chapter 4: Sprint Progress Monitoring

### 4.1 Sprint task board (Jira snapshot, 10 Dec 2026)

| To Do (10) | In Progress (2) | Review (2) | Done (1) |
|---|---|---|---|
| FB-20 Integration & demo · Ahmed | FB-18 Repo structure & Index · Ahmed | FB-31 Sprint 1 report · Mohamed | FB-30 Survey insights · Mohamed |
| FB-21 Schema & ERD · Adnan | FB-19 Jira board & owners · Ahmed | FB-32 Test cases · Mohamed | |
| FB-22 Supabase + seed · Adnan | | | |
| FB-23 RLS + staging · Adnan | | | |
| FB-24 Express server · Alrashadi | | | |
| FB-25 Auth endpoints · Alrashadi | | | |
| FB-26 Facility endpoints · Alrashadi | | | |
| FB-27 Figma wireframes · Abdelrahman | | | |
| FB-28 React Login · Abdelrahman | | | |
| FB-29 React Directory · Abdelrahman | | | |

### 4.2 Sprint burndown

| | Story points |
|---|---|
| Planned | 55 |
| Completed (Done) | 2 |
| In Review / In Progress | 11 |
| Remaining (not done) | 53 |

A daily burndown chart couldn't be produced: the Jira business project has no sprint or burndown report, and the board was populated on 9 Dec 2026. Daily tracking starts in Sprint 2 (see RA04).

### 4.3 Daily Scrum

| Date | Member | Completed | Next | Blockers |
|---|---|---|---|---|
| `[date]` | `[member]` | `[…]` | `[…]` | `[…]` |
| `[date]` | `[member]` | `[…]` | `[…]` | `[…]` |

`[Add one row per stand-up held, or state that stand-ups were not held in Sprint 1.]`

### 4.4 Sprint performance metrics

| Metric | Value |
|---|---|
| Planned story points | 55 |
| Completed story points | 2 |
| Remaining story points | 53 |
| Task completion rate | 6.7% (1 of 15 tasks Done) |
| User stories completed | 0 of 9 |
| Test pass rate | Not applicable: 0 of 8 test cases run |

### 4.5 Individual contributions

| Member | Responsibilities | Completed work | Evidence | Status |
|---|---|---|---|---|
| Ahmed Said | PM & Scrum Master | Jira backlog FB-13 to FB-40 created with owners; README Index Table drafted | Jira FB board | In progress |
| Abdelrahman Abdelkerim | Frontend (UI/UX) | `[e.g. Figma wireframes, if done]` | `[Figma link]` | Not started in repo |
| Alrashadi Mohammed | Backend | Repository created; README | Commits `249afd6`, `4d11e24`, `578d0bd` | API not started in repo |
| Adnan Ghadhban | Database & Deployment | `[e.g. Supabase project, if created]` | `[screenshot]` | Not started in repo |
| Mohamed Salaheldin | QA & Documentation | Survey analysis; Sprint 1 report; 8 test cases | Proposal Appendix A; `docs/` | Done / Review |

### 4.6 Risk and issue management

| ID | Issue / risk | Impact | Mitigation | Status |
|---|---|---|---|---|
| I01 | No application code pushed by the Sprint 1 review | High | Each lead opens a feature-branch PR in the first days of Sprint 2 | Open |
| I02 | Backend hosting on Cloudflare undecided | Medium | Adnan decides between an adapter and a separate Node host | Open |
| I03 | Two members missing from Jira | Medium | Invite Adnan and Mohamed; assign FB-21–23, 30–32, 35, 36 | Open |
| I04 | Scope carry-over makes Sprint 2 heavy | High | Finish F1/F2 first; split F3/F4 if needed (Chapter 7) | Open |

---

## Chapter 5: Sprint Review

### 5.1 Sprint review meeting details

| Item | Detail |
|---|---|
| Meeting date | 10 Dec 2026 |
| Attendees | 5AM Group (5 members), Dr. Halinawati Bt Hirol |
| Platform | Online class `[platform]` |
| Sprint goal | Set up the project and database, F1 Login & Roles, F2 Facility Directory |
| Review outcome | **Partially achieved.** Planning, requirements, design and test cases are complete; the working increment (F1, F2) isn't built yet. |

### 5.2 Demonstration of the increment

| Story | Functionality | Demonstration outcome |
|---|---|---|
| US01–US05 | Login, registration, roles, session | Not demonstrated: not yet built |
| US06–US09 | Facility Directory | Not demonstrated: not yet built |
| — | Shown instead: requirements, architecture, ERD, API contract, test cases, Jira board | Presented |

### 5.3 Sprint goal achievement

| Planned objective | Actual achievement | Status |
|---|---|---|
| Set up the development environment | GitHub repo and Jira board ready; Supabase and folder structure not yet | Partially achieved |
| Implement registration and login with roles | Requirements and API contract defined; no code | Not achieved |
| Create the initial database | ERD designed; no migration | Not achieved |
| Implement the Facility Directory | Requirements defined; no code | Not achieved |
| Write and run functional tests | 8 test cases written; none run | Partially achieved |

### 5.4 Completed and incomplete user stories

| Story | Points | Status | Remarks |
|---|---|---|---|
| US01 | 5 | Not done | Build not started; carried to Sprint 2 |
| US02 | 3 | Not done | Build not started; carried to Sprint 2 |
| US03 | 3 | Not done | Build not started; carried to Sprint 2 |
| US04 | 5 | Not done | Build not started; carried to Sprint 2 |
| US05 | 2 | Not done | Build not started; carried to Sprint 2 |
| US06 | 3 | Not done | Build not started; carried to Sprint 2 |
| US07 | 2 | Not done | Build not started; carried to Sprint 2 |
| US08 | 3 | Not done | Build not started; carried to Sprint 2 |
| US09 | 3 | Not done | Build not started; carried to Sprint 2 |

### 5.5 Stakeholder feedback

| Feedback | Given by | Priority | Proposed action |
|---|---|---|---|
| `[feedback from today's review]` | Dr. Halinawati | `[High/Medium/Low]` | `[action / backlog item]` |
| `[…]` | `[…]` | `[…]` | `[…]` |

### 5.6 Product backlog updates

| Type | Update |
|---|---|
| New requirements | `[from stakeholder feedback, if any]` |
| Modified requirements | Guest access to the directory to be decided (affects US06–US08 and the API auth column) |
| Incomplete user stories | US01–US09 return to the backlog for Sprint 2 |
| Priority changes | F1 and F2 stay ahead of F3 and F4, because booking needs signed-in users and facilities |

**Evidence:** review meeting notes `[link]` · screenshots of the presentation `[link]` · feedback record `[link]` · updated Jira backlog

---

## Chapter 6: Sprint Retrospective

### 6.1 Retrospective meeting details

| Item | Detail |
|---|---|
| Meeting date | `[date]` |
| Attendees | `[names]` |
| Platform | `[platform]` |
| Facilitator | Ahmed Said (Scrum Master) |
| Method | Start–Stop–Continue |
| Focus | Team performance, challenges, lessons learned, actions for Sprint 2 |

### 6.2 What went well, what didn't, what to improve

| What went well | What didn't go well | What can be improved |
|---|---|---|
| **Clear evidence base:** the 46-student survey gave measurable baselines for every feature. | **No code by the review:** none of the 9 stories was built or pushed. | **Code early:** first PR per module in the first days of the sprint. |
| **Clear responsibilities:** one module and three tasks per member. | **Late board setup:** the Jira backlog was populated on 9 Dec, the day before the review. | **Daily board updates:** move cards as work happens. |
| **Complete documentation:** requirements, acceptance criteria and test cases are ready for development. | **Tooling gaps:** the Jira business project has no sprints or story points; two members have no access. | **Continuous testing:** run each test case as soon as its feature is merged. |
| | **Unclear hosting plan** for the Express backend. | **Decide early:** resolve the hosting choice in week 1 of Sprint 2. |

### 6.3 Root cause analysis

*Proposed causes; confirm them in the retrospective meeting.*

| Problem | Root cause | Impact |
|---|---|---|
| No code by the review | `[e.g. time spent on the proposal and design; no early integration date]` | Sprint goal only partially achieved; Sprint 2 now carries 9 stories |
| Late board setup | `[e.g. tool chosen late; Trello listed in the proposal, Jira adopted later]` | Progress couldn't be tracked daily |
| Missing Jira access | Members weren't invited when the site was created | Work can't be assigned or traced per member |

### 6.4 Retrospective action plan

| ID | Improvement action | Responsible | Target | Success indicator |
|---|---|---|---|---|
| RA01 | Each lead opens a feature-branch PR in the first days of Sprint 2 | Abdelrahman, Alrashadi, Adnan | Sprint 2, week 1 | 3 PRs open on GitHub |
| RA02 | Every PR is reviewed by another member before merging | All members | Sprint 2 | 100% of merged PRs reviewed |
| RA03 | Run test cases as soon as each feature is merged | Mohamed | Sprint 2 | TC01–TC08 executed with results |
| RA04 | Update the board daily; record story points and a burndown | Ahmed | Daily | Board matches GitHub at every check |
| RA05 | Invite Adnan and Mohamed to Jira | Ahmed | Before Sprint 2 planning | All 5 members assigned in Jira |

---

## Chapter 7: Preparation for Sprint 2

### 7.1 Proposed Sprint 2 goal

> *Deliver working sign-in and the Facility Directory carried over from Sprint 1, then add the live availability calendar and conflict-free booking.*

### 7.2 Outstanding work from Sprint 1

| Item | Outstanding work | Reason | Priority |
|---|---|---|---|
| US01–US05 | Login, registration, roles, session | Build not started in Sprint 1 | High |
| US06–US09 | Facility Directory | Build not started in Sprint 1 | High |
| FB-18 | Create `frontend/`, `backend/`, `database/` folders | Waiting for first code | High |
| TC01–TC08 | Execute Sprint 1 test cases | Blocked by the missing build | High |

### 7.3 Proposed Sprint 2 backlog

| ID | Description | Priority | Story points |
|---|---|---|---|
| US01–US09 | Carry-over: F1 Login & Roles and F2 Facility Directory | High | 29 |
| US10 | As a user, I want to see Available, Booked and Maintenance slots for a facility and date (F3) | High | 8 |
| US11 | As a user, I want to book a free slot and get a confirmation (F4) | High | 8 |
| US12 | As a user, I want to cancel my booking (F4) | Medium | 3 |
| US13 | As the system, I want overlapping bookings rejected, even when two requests arrive at once (F4) | High | 5 |

Related Jira tasks are FB-33 to FB-36. Double-booking prevention works in two layers: the API re-checks the slot at confirmation, and a PostgreSQL exclusion constraint on facility and time range rejects any overlap; the second request receives `409 Conflict`. If capacity runs short, US12 and part of US10 move to Sprint 3.

### 7.4 Incorporating stakeholder feedback

| Feedback | Proposed improvement | Related backlog item |
|---|---|---|
| `[from Chapter 5.5]` | `[…]` | `[US…]` |

### 7.5 Retrospective improvements for Sprint 2

| Improvement | Sprint 2 implementation |
|---|---|
| Earlier integration | First PR per module in week 1; integration check twice a week (RA01) |
| Better tracking | Daily board update and burndown (RA04) |
| Better testing | Test cases run on merge (RA03) |
| Better communication | Regular stand-ups recorded in the Daily Scrum table |

### 7.6 Expected Sprint 2 deliverables

- Working F1 Login & Roles and F2 Facility Directory, merged to `main` and deployed to staging
- F3 availability calendar and F4 booking with conflict check
- Executed test results for TC01–TC08, plus new F3/F4 test cases
- Updated documentation: README Index Table and Sprint 2 report
- An improved, demonstrable software increment

**Evidence to include:** updated product backlog · Sprint 2 backlog draft · stakeholder feedback record · retrospective action plan · Sprint 2 planning notes

*The Sprint 2 backlog is preliminary and is finalised at Sprint 2 planning.*
