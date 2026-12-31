# 4Sport — Progress 3: Sprint 3 (Final) Report

| | |
|---|---|
| **Course** | SCSE2243-16 Application Development Project I |
| **Lecturer** | Dr. Halinawati Bt Hirol |
| **Group** | 5AM Group, Universiti Teknologi Malaysia Kuala Lumpur |
| **Project** | 4Sport: sports facility booking for the UTMKL community (Health & Lifestyle) |
| **Sprint** | Sprint 3 (final sprint): F5 Notifications, F6 Sporting Events, F7 Admin Dashboard, privacy tools, outstanding defects |
| **Report date** | 24 December 2026 |
| **Repository** | https://github.com/mohammedalrshadi/4am |
| **Jira** | https://mohmedalrashadi.atlassian.net/jira/core/projects/FB/board |

| Member | Matric No. | Role |
|---|---|---|
| AHMED SAID | A24MJ3026 | Project Manager & Scrum Master |
| ABDELRAHMAN ABDELKERIM | A24MJ3025 | Frontend Lead (UI/UX) |
| ALRASHADI MOHAMMED | A24MJ4015 | Backend Lead |
| ADNAN GHADHBAN | A24MJ4019 | Database & Deployment Lead |
| MOHAMED SALAHELDIN | A24MJ4013 | QA & Documentation Lead |

> **Summary.** We have a high-fidelity prototype for all 7 features we had planned (F1–F7) in English as well as Bahasa Melayu. We are able to run this on one computer using sample data. It's **not yet online**. We didn't send real emails. And it hasn't been tested by real users (these things will be done in Application Development Project 2, ADP2). We've built and tested code for Sprint 3, and that code is waiting for a second team member to review it before it's considered Done.

---

## Chapter 1: Sprint 3 Goal and Planning

### 1.1 Sprint overview

| Item | Detail |
|---|---|
| Sprint number | Sprint 3 of 3 (final sprint) |
| Sprint duration | 19 – 24 December 2026 |
| Product Owner | Shared by module: Ahmed Said (backlog and priorities), Abdelrahman Abdelkerim (user interface), Alrashadi Mohammed (API), Adnan Ghadhban (data and deployment), Mohamed Salaheldin (quality and documentation) |
| Scrum Master | Ahmed Said |
| Development team | 5 members (above) |
| Inputs | Sprint 2 increment and retrospective actions; [UTM KL requirements research](UTM_Requirements_Research.md); the lecturer's Sprint 3 guide |

### 1.2 Sprint goal

> *Complete 4Sport's remaining features, fix its known defects, and prove the whole system works together, ready for final submission.*

The objective in the Sprint 2 report also mentioned getting 4Sport online. This got moved to ADP2 (24 December, see section 1.5).

### 1.3 Final objectives

| Objective | Result | Status |
|---|---|---|
| Complete all remaining functionality | F5, F6, F7, privacy tools and password reset built and tested | Achieved, pending review |
| Resolve outstanding defects | 7 known defects and 7 found in the walkthrough fixed | Achieved, pending review |
| Integrate and validate the full system | Tested together as a prototype; not online | Achieved for the prototype |
| Comprehensive testing, including UAT | 550 automated checks pass; an acceptance walkthrough was done, but no UAT with real users | Partly achieved |
| Incorporate stakeholder feedback | Lecturer's guidance applied; no answer from the sports office on record | Partly achieved |
| Finalise documentation and submission materials | READMEs and this report updated, slides drafted; poster and release to follow | In progress |

### 1.4 Sprint scope

| In scope (Sprint 3) | Moved to ADP2 |
|---|---|
| ✔ In-app notices, email texts and reminders (F5) | ✘ Sending real emails to UTM inboxes |
| ✔ Sporting events, registration and waitlist (F6) | ✘ Hosting the app on Cloudflare |
| ✔ Dashboard, facility settings and activity log (F7) | ✘ Sign-in settings of the online Supabase project |
| ✔ Download my data, delete my account | ✘ Live calendar updates on the real Supabase service |
| ✔ Password reset and automatic session renewal | ✘ Opening hours and rules confirmed by the sports office |
| ✔ Fixes for every known defect | |

### 1.5 Planning and changes to the plan

| Item | Detail |
|---|---|
| Plan approved | 22 Dec 2026, by Ahmed Said |
| Planning meeting | No separate meeting was held |
| Plan | 7 user stories and 5 supporting tasks (54 SP), built one story at a time: database, API, screens, tests |
| Change on 24 Dec | The lecturer's guidance, passed on by Ahmed Said, is that ADP1 needs a working high-fidelity prototype and that the project continues in ADP2. Online hosting and real emails were moved out of this sprint |

---

## Chapter 2: Sprint Backlog and Task Allocation

### 2.1 Remaining requirements selected

| ID | User story | Feature | Priority | SP |
|---|---|---|---|---|
| US16 | As a user, I want a notice and an email when my booking is made, cancelled or affected by a closure, and a reminder before it starts. | F5 | High | 8 |
| US17 | As an admin, I want to publish sporting events with places, a deadline and a reserved facility. | F6 | High | 8 |
| US18 | As a user, I want to register for an event, or wait for a place if it is full. | F6 | Medium | 5 |
| US19 | As an admin, I want to see how much each facility is used, when, and how often bookings are cancelled. | F7 | Medium | 5 |
| US20 | As an admin, I want to change a facility's details, hours and rules without a programmer. | F7 | High | 5 |
| US21 | As the sports office, I want every admin action recorded. | F7 | Medium | 3 |
| US22 | As a user, I want to download my data and delete my account. | Privacy | Medium | 3 |
| | **Total** | | | **37** |

### 2.2 Acceptance criteria

| AC | Story | Criterion | Result |
|---|---|---|---|
| AC26 | US16 | Every booking, cancellation and closure creates one notice for the user, saved together with the change itself. | Met |
| AC27 | US16 | Unread notices show a number in the menu; opening the page clears it. | Met |
| AC28 | US16 | Emails carry the same facts as the notice, in English and Malay. | Met in the prototype; not sent to real inboxes |
| AC29 | US17 | An event reserves its slots, so an event and a booking can't overlap. | Met |
| AC30 | US18 | When a place becomes free, the first person waiting gets it and is told. | Met |
| AC31 | US19 | The dashboard shows use by facility and by hour, and who cancelled: user, admin or closure. | Met |
| AC32 | US20 | New hours and rules apply to the calendar at once; the admin is warned about bookings that no longer fit. | Met |
| AC33 | US21 | Each admin action is logged with who, what, when and why, and entries can't be edited. | Met |
| AC34 | US22 | Deleting an account needs the password, frees future slots and removes the name from past bookings. | Met |
| AC35 | F1 | A forgotten password can be replaced through a link that works once, for one hour. | Met in the prototype |

### 2.3 Sprint backlog and allocation

| Task | Story | Description | SP | Module lead | Status (24 Dec) |
|---|---|---|---|---|---|
| FB-39 | US16 | Notices, emails and reminders | 8 | Alrashadi | Review |
| FB-37 | US17, US18 | Events, registration and waitlist | 13 | Alrashadi, Abdelrahman | Review |
| FB-38 | US19, US20 | Dashboard and facility settings | 10 | Abdelrahman | Review |
| FB-48 | US21 | Activity log of admin actions | 3 | Adnan | Review |
| FB-49 | US22 | Download my data, delete my account | 3 | Ahmed | Review |
| FB-47 | — | Database permissions and account-deletion rules | 3* | Adnan | Review |
| FB-50 | F1 | Password reset | 3* | Ahmed | Review |
| FB-40 | — | User acceptance testing | 5* | Mohamed | To Do |
| — | — | Final report, documents, slides and poster | 3* | Mohamed | In Progress |
| — | — | Final demo, v1.0.0 release and submission package | 3* | Ahmed | To Do |
| | | **Total** | **54** | | |

\* Estimate from the sprint plan. Other points come from the Sprint 2 backlog. The defect fixes of 22 and 24 December were not estimated. Setup tasks FB-22 and FB-23 carried over from Sprint 1 and stay counted there.

### 2.4 Definition of Done

Implemented · committed with the Jira key · reviewed by another member · merged to `main` · acceptance criteria met · tests pass · no critical defects · documentation updated.

---

## Chapter 3: Development and Implementation

### 3.1 Development environment

| Tool | Use |
|---|---|
| React 19 + Vite, React Router | Frontend |
| Node.js 22 + Express 5 | REST API |
| Supabase: PostgreSQL, Auth, Realtime (Singapore) | Data, sign-in, live updates |
| Cloudflare Workers | Planned for hosting and the scheduled email job |
| Node test runner + Supertest, Vitest, Playwright, Docker | Tests |
| GitHub, Jira (`FB`) | Version control, task board |

### 3.2 Implemented functionality

| Story | Functionality | Evidence |
|---|---|---|
| US16 | Notices page with unread count; bilingual emails; reminder 2 hours before a booking or event | Figs. 1–2; `005_notices.sql`, `009_emails_and_retention.sql` |
| US17, US18 | Home page, event pages, registration, automatic waitlist, admin event screens | Figs. 3–5; `006_events.sql` |
| US19 | Dashboard: use by facility and hour, cancellations by cause, four periods | Fig. 7; `007_usage_report.sql` |
| US20 | Facility details, opening hours and booking rules edited on screen | Fig. 9; `004_facility_settings_and_audit_log.sql` |
| US21 | Activity log, newest first, read-only | Fig. 6 |
| US22 | My account: download my data, delete my account | Fig. 10; `008_my_data.sql` |
| US14 | Screen for an admin to cancel one booking with a reason | Fig. 8 |
| F1 | Password reset; sessions renew themselves instead of ending after an hour | `backend/src/routes/auth.js` |

**Figure 1. Notices, with the reason for each cancellation**

<img src="screenshots/sprint3/05-notices.png" alt="Notices" width="600">

**Figure 2. A cancellation as an email, in both languages (sample shown on a local page, not sent)**

<img src="screenshots/sprint3/18-email-cancelled.png" alt="Cancellation email" width="300">

**Figure 3. Home page: what is coming up for the user, and the next events**

<img src="screenshots/sprint3/07-home.png" alt="Home page" width="600">

**Figure 4. A full event in Bahasa Melayu: the user is first on the waitlist**

<img src="screenshots/sprint3/08-event-waitlist-bm.png" alt="Event waitlist" width="600">

**Figure 5. An admin's view of an event and who registered**

<img src="screenshots/sprint3/09-admin-event.png" alt="Admin event" width="540">

**Figure 6. Activity log of admin actions**

<img src="screenshots/sprint3/03-admin-activity-log.png" alt="Activity log" width="540">

**Figure 7. Admin dashboard (made-up sample figures, not real use)**

<img src="screenshots/sprint3/11-dashboard.png" alt="Dashboard" width="430">

**Figure 8. An admin cancels a single booking with a reason**

<img src="screenshots/sprint3/01-admin-cancel-booking.png" alt="Cancel one booking" width="540">

| Figure 9. Facility settings: hours and rules without a programmer | Figure 10. My account on a phone |
|---|---|
| <img src="screenshots/sprint3/02-admin-facility-settings.png" alt="Facility settings" width="430"> | <img src="screenshots/sprint3/13-account-mobile.png" alt="My account" width="152"> |

### 3.3 System integration

```mermaid
flowchart LR
    U["Students,<br/>staff,<br/>admins"] --> FE["React app<br/>EN / BM"]
    FE -->|"JSON<br/>+ token"| API["Express API<br/>token + role check<br/>8 route groups"]
    API -->|"as the<br/>signed-in user"| DB[("Supabase PostgreSQL<br/>booking rules as functions<br/>10 tables, Row-Level Security")]
    DB -->|"unsent<br/>notices"| JOB["Scheduled<br/>email job"]
    JOB -.->|"ADP2"| MAIL["UTM<br/>inboxes"]
```

In the prototype, the sample data is in-memory (using the same rules as the database) and the emails are on a local page. We also test our database code (in real PostgreSQL and on a local version of Supabase) separately.

**Data model added in Sprint 3**

```mermaid
erDiagram
    PROFILES ||--o{ NOTICES : "receives"
    BOOKINGS ||--o{ NOTICES : "causes"
    PROFILES ||--o{ EVENT_REGISTRATIONS : "makes"
    EVENTS ||--o{ EVENT_REGISTRATIONS : "has"
    FACILITIES ||--o{ EVENTS : "hosts"
    EVENTS ||--o| BOOKINGS : "reserves its time with"
    PROFILES ||--o{ AUDIT_LOG : "acts in"
    EVENTS {
        uuid id PK
        text title_en
        text title_ms
        uuid facility_id FK
        int capacity
        timestamptz registration_deadline
        text status "published or cancelled"
    }
    EVENT_REGISTRATIONS {
        bigint id PK "gives the waitlist order"
        uuid event_id FK
        uuid user_id FK
        text status "registered or waitlisted"
    }
    NOTICES {
        bigint id PK
        uuid user_id FK
        text kind "8 kinds"
        timestamptz read_at
    }
    AUDIT_LOG {
        bigint id PK
        uuid actor_id FK
        text action
        jsonb details
    }
```

Three design choices hold the features together:

- **Events are slots (rows) in `bookings`.** So the rule about not overlapping things from Sprint 2 applies to both events and bookings.
- **The database writes each notice in the same transaction** as the booking or cancellation, so no notice is lost. Emails are sent afterwards by a separate job.
- **The API holds no master key.** It is acting as the logged-in user, so all requests have Row-Level Security.

### 3.4 API added in Sprint 3

| Method | Endpoint | Purpose |
|---|---|---|
| POST | `/api/auth/refresh` · `/logout` · `/forgot` · `/reset` | Renew or end a session; reset a password |
| GET / POST | `/api/notices` · `/unread` · `/read` | List, count and mark notices |
| GET / POST | `/api/events` · `/:id` · `/:id/register` · `/:id/unregister` | See, join and leave events |
| POST / PATCH / GET | `/api/events` · `/:id` · `/:id/cancel` · `/:id/registrations` | Admins publish, edit, cancel, see who registered |
| GET / PATCH | `/api/admin/facilities` · `/:id` | Facility settings |
| GET | `/api/admin/bookings` · `/events` · `/usage` · `/audit` | One day's bookings, events, dashboard figures, activity log |
| GET / POST | `/api/account/export` · `/delete` | Download my data; delete my account |

### 3.5 Defects resolved

| ID | Defect | Resolution |
|---|---|---|
| D1 | Users were signed out after an hour | Sessions renew in the background |
| D2 | No screen for an admin to cancel one booking (US14) | Added to the admin page |
| D3 | The browser test failed on Fridays and Saturdays | Sample data fits weekend hours |
| D4 | Deleting an account would erase or block booking history | History is kept without the name |
| D5 | Two wrong numbers in on-screen messages | Read from the real settings |
| D6 | No password reset | Added |
| D7 | Database functions could be open to visitors on Supabase | Permissions removed and tested |

**Correction to the Sprint 2 report:** we had US14 marked as demonstrated. Though the API was operational, we didn't have the screen for it (not until 22 December, D2). There were 7 more issues discovered and resolved (see acceptance walkthrough, section 5.3).

### 3.6 Source code management

| Practice | State on 24 Dec 2026 |
|---|---|
| Branches | One per topic, each built on the one before, from `feature/sprint3-fixes` to `feature/walkthrough-fixes` |
| Size | 35 commits; 96 files changed; about 7,400 lines added |
| Pushed / merged | **Pushed to GitHub on 31 Dec, not merged yet.** The branches are waiting for review by a second member |
| Database changes | Seven new numbered migrations (003–009); earlier ones were not edited |

### 3.7 Software testing

| Test | Description | Actual | Status |
|---|---|---|---|
| TC26 | Admin closes the outdoor courts; affected users open 4Sport | Unread count shown; notice gives the reason in the user's language | Pass |
| TC27 | Second user joins an event with one place; the first leaves | Second user waits as number 1, then gets the place and a notice | Pass |
| TC28 | Look at the calendar during an event | Its slots show "Closed · Official event" | Pass |
| TC29 | Admin cancels an event with, and without, a reason | Reason required; everyone registered is told | Pass |
| TC30 | Admin saves wrong settings, then new hours and slot length | One error per wrong field; then the calendar follows | Pass |
| TC31 | Open the activity log after four admin actions | All four listed, newest first, with who and why | Pass |
| TC32 | Delete an account with a wrong, then the right, password | Nothing deleted; then deleted, and sign-in refused | Pass |
| TC33 | The only administrator tries to delete the account | Refused, with the reason | Pass |
| TC34 | Session token expires while choosing slots | Renewed; the chosen slots are kept | Pass |
| TC35 | Press Enter twice on "Close facilities" | The app asks first; nothing is closed | Pass |
| TC36 | Book after the cancellation time has passed | Warned before booking; no Cancel button afterwards | Pass |
| TC37 | My account at 360 px width, in Malay | No horizontal scroll | Pass |

**Automated checks**

| Suite | Last full run | Result |
|---|---|---|
| Database rules and permissions (PostgreSQL 16) | 23 Dec | 191 / 191 |
| Concurrency (parallel sessions) | 23 Dec | 5 / 5 |
| Database and API with a local copy of Supabase | 23 Dec | 105 / 105 |
| API and email job | 24 Dec | 100 / 100 |
| Frontend unit tests | 24 Dec | 51 / 51 |
| Browser, end to end (Chromium) | 24 Dec | 98 / 98 |
| **Total** | | **550 / 550** |

There has been no change in the database code since 23 December. The online Supabase project was created on 24 December. Its structure was verified (tables, rules, functions, permissions): everything was the same as the repository.

**Not yet verified:** real email delivery, live updates on the online service, sign-up with a real UTM inbox, and use by many people at once.

### 3.8 Technical challenges and solutions

| Challenge | Solution | Status |
|---|---|---|
| Events and bookings must never overlap | Both use the same table and the same no-overlap rule | Resolved |
| A notice must not be lost if email fails | Notice saved with the booking; email sent separately and retried | Resolved |
| Deleting an account while keeping usage totals | Past bookings stay without a user | Resolved |
| Two people taking the last event place | Places are given out in the database, one request at a time | Resolved |
| Sending email without owning a web domain | The email job is built; the provider will be chosen in ADP2 | Open |

---

## Chapter 4: Sprint Progress Monitoring

### 4.1 Task board (Jira, 24 Dec 2026)

| To Do | In Progress | Review (built and tested) | Done |
|---|---|---|---|
| FB-40 UAT · FB-17 (parent task) · release and submission | Report and documents | FB-37 · FB-38 · FB-39 · FB-47 · FB-48 · FB-49 · FB-50 | — |

### 4.2 Burndown

| Date | Not yet built (of 54) | Not yet Done (reviewed) | Note |
|---|---|---|---|
| Sprint start | 54 | 54 | |
| 22 Dec | 43 | 54 | Permissions, facility settings, activity log |
| 23 Dec | 11 | 54 | Notices, events, dashboard, privacy tools, password reset, emails |
| 24 Dec | 11 | 54 | Walkthrough and its fixes; report drafted |

![Burndown](screenshots/sprint3/chart-burndown.svg)

Here are the dates based on Jira and the Git history.

### 4.3 Daily Scrum

No stand-ups were held in Sprint 3.

The Sprint 2 report planned one twice a week (RA07).

### 4.4 Comparative performance, Sprints 1–3

| Sprint | Planned SP | Done | Completion rate | Built, awaiting review | Rate if all reviews pass |
|---|---|---|---|---|---|
| Sprint 1 | 55 | 11 | 20% | 34 | 82% |
| Sprint 2 | 45 | 6 | 13% | 37 | 96% |
| Sprint 3 | 54 | 0 | 0% | 43 | 80% |
| **Total** | **154** | **17** | **11%** | **114** | **85%** |

![Sprint comparison](screenshots/sprint3/chart-sprints.svg)

We implement the bulk of what we plan.

### 4.5 Individual contributions

| Member | Responsibility | Modules in Sprint 3 | What the modules contain |
|---|---|---|---|
| AHMED SAID | PM & Scrum Master | Sprint planning and Jira · System integration · Password reset and session renewal (FB-50) · My account (FB-49) · Walkthrough and defect fixes · Release and demo | Plan, backlog and scope change; joining the database, API, web app and sample-data mode; one-time reset links; data download and account deletion; 14 fixed defects |
| ABDELRAHMAN ABDELKERIM | Frontend | Event screens (FB-37) · Dashboard and facility settings (FB-38) · Home page and app design | 13 new and 7 changed pages in `frontend/src/pages/`; phone layout; English and Bahasa Melayu text |
| ALRASHADI MOHAMMED | Backend | Notices, emails and reminders (FB-39) · Events API and waitlist (FB-37) | Endpoints in `backend/src/routes/`; scheduled email job in `backend/src/email-job/`; bilingual messages |
| ADNAN GHADHBAN | Database & deployment | Permissions and deletion rules (FB-47) · Activity log (FB-48) · Online database | Migrations 003–009 in `database/migrations/`; Supabase project created and verified |
| MOHAMED SALAHELDIN | QA & documentation | Test suites · Test cases · Sprint 3 documents | 550 automated checks; test cases TC26–TC37; this report and the slides |

All the commits for Sprint 3 are done from one account. The table shows which member is responsible for each module.

### 4.6 Risks and issues

| ID | Issue | Impact | Mitigation | Status |
|---|---|---|---|---|
| I09 | Peer review backlog, now 22 tasks | High | Review in pairs before the final demo | Open |
| I10 | Sprint 3 code exists on one computer only | High | Branches pushed to GitHub on 31 Dec | Closed |
| I05 | Online Supabase project | Low | Created 24 Dec, structure verified; settings follow in ADP2 | Reduced |
| I06 | Facility hours and rules are assumptions | Medium | Admins can now correct them on screen (US20) | Open |
| I08 | Two members not on Jira | Medium | Invite Adnan and Mohamed (FB-19) | Open |
| I11 | No test with real users | Medium | Session with students on the prototype, or in ADP2 | Open |

---

## Chapter 5: Final Sprint Review

### 5.1 Final demonstration

| Item | Detail |
|---|---|
| Date, attendees, platform | Not held yet; planned for Week 15 |
| Sprint goal | Remaining features, defects fixed, whole system working together |
| Outcome | **Achieved in the prototype and its tests.** Peer review, release and real-user testing remain |

### 5.2 Completed and incomplete user stories

| Story | SP | Status | Remarks |
|---|---|---|---|
| US16 | 8 | Built, tested | Emails not sent to real inboxes yet |
| US17 | 8 | Built, tested | — |
| US18 | 5 | Built, tested | — |
| US19 | 5 | Built, tested | Shows made-up sample figures until there is real use |
| US20 | 5 | Built, tested | — |
| US21 | 3 | Built, tested | — |
| US22 | 3 | Built, tested | — |

### 5.3 Acceptance walkthrough

There was no participation from students or facility staff. On 24 December the working prototype was gone through in a browser step by step (see Use of AI, at the end of this report). That was as a new student, as a staff member, and as an administrator. It demonstrates that it's possible to do the tasks. The problems we found can't show us how useful our system is yet, as actual user testing will be done in ADP2.

| No. | Role | Task | Result |
|---|---|---|---|
| 1 | Student | Register with a Gmail address, then a UTM address | Refused, then accepted |
| 2 | Student | Find a futsal court and book two hours | Completed, reference given |
| 3 | Student | Break the rules: separate slots, a third booking | Prevented, with a clear message |
| 4 | Student | Cancel a booking that starts within the hour | Refused correctly, but the app should not have offered it (W3) |
| 5 | Student | Register for an event in Bahasa Melayu | Completed |
| 6 | Student | Use home, calendar and account on a phone screen | Completed, no sideways scrolling |
| 7 | Student | Open the admin page | Refused |
| 8 | Admin | Close all outdoor facilities for haze | Completed: 5 bookings and events cancelled, users told (W5) |
| 9 | Admin | Shorten a court's hours while it has a booking | Saved, with a warning about that booking |
| 10 | Admin | Publish an event on a closed court, then an open one | Refused, then published |
| 11 | Admin | Cancel one booking with a reason | Completed |
| 12 | Staff | Read notices, then look at the calendar | Two new notices with reasons; event slots shown as taken |
| 13 | Student | Replace a forgotten password and sign in | Completed |
| 14 | Student | Delete the account | Completed |

**Problems found, all fixed the same day**

| ID | Problem | Fix |
|---|---|---|
| W1 | The example on the sign-up form was a team member's real matric number | Replaced with a made-up one |
| W2 | Error messages stayed after the field was corrected | They disappear as soon as the user types |
| W3 | A late booking still offered "Cancel", which always failed; nothing warned the user before booking | Warning before booking; button hidden afterwards |
| W4 | Empty space beside the "back" link was clickable | Only the text is clickable |
| W5 | One press closed all outdoor courts and cancelled everyone's bookings | The app now asks for confirmation |
| W6 | The Malay closure text did not mention that events are cancelled too | Text corrected |
| W7 | A day without free slots still said "Select a slot" | Now suggests another date |

**Figure 11. After the walkthrough: closing facilities needs confirmation (W5)**

<img src="screenshots/sprint3/19-closure-confirm.png" alt="Confirm closure" width="600">

**Figure 12. After the walkthrough: warning before a booking that can't be cancelled (W3)**

<img src="screenshots/sprint3/20-no-cancel-mobile.png" alt="Late booking warning" width="210">

### 5.4 User acceptance testing with real users

Not done yet (FB-40). The goal is still to hit at least 4.0 out of 5 on satisfaction and to have at least 80% of people make their booking on their own.

### 5.5 Stakeholder feedback

| Source | Feedback | Action |
|---|---|---|
| Lecturer (passed on by Ahmed Said, 24 Dec) | A working high-fidelity prototype is enough for ADP1; the project continues in ADP2 | Online deployment and real emails moved to ADP2 |
| Seksyen Kecemerlangan Sukan UTM KL | No feedback confirmed yet | Hours and rules are still marked "to be confirmed" in the app |

---

## Chapter 6: Sprint Retrospective and Overall Project Reflection

### 6.1 Sprint 3 retrospective

| Meeting date | Facilitator | Method |
|---|---|---|
| 24 December 2026 | Ahmed Said | Start–Stop–Continue |

The points below come from the project's records.

| What went well | What didn't go well | What to improve |
|---|---|---|
| All seven features work together in two languages | No task was reviewed by a second member | Review each task before starting the next |
| Every feature came with tests | All Sprint 3 code stayed on one computer | Push every day |
| Trying the app as a user found 7 problems that 93 browser checks had missed | No real users have tried it | Test with users from the first working version |

### 6.2 Actions from Sprint 2

| ID | Action | Result |
|---|---|---|
| RA05 | Create the Supabase project, run migrations, enable the hook and SMTP | Partly: project and database done on 24 Dec; hook and email in ADP2 |
| RA06 | Review open pull requests in pairs | Not done |
| RA07 | Stand-up twice a week | Not done |
| RA08 | Visit the sports office | Not done |

### 6.3 Reflection on the whole project

| Problem in the survey (46 students) | What 4Sport does about it |
|---|---|
| 50.0% faced overlapping reservations | The database refuses overlaps; tested with 20 requests at the same moment |
| 82.6% did not know every facility | One directory of 8 facilities on both sites |
| 54.4% missed events | Events on the home page, with registration, waitlist and reminders |
| 93.5% would use a central website | A working prototype of that website |

Satisfaction level will be measured in ADP2 when real users can test the fully deployed project.

**Lessons learned**

1. **Research before building.** Reading UTM's haze circular and email rules changed the design before it was expensive to change.
2. **Put the critical rule in the database.** One line of SQL prevents double-booking in bookings and events alike.
3. **"Built" is not "Done".** Without reviews, the completion rate stays low however much is built.
4. **Automated tests don't replace using the app.** They confirm what we thought of; the walkthrough found what we didn't.
5. **Start with the outside dependencies.** The online accounts and the sports office were still open in the last sprint.

### 6.4 Review of our Agile practice

| Practice | How it went |
|---|---|
| Sprints with a goal | Kept: each sprint had one goal and one increment |
| Backlog and user stories | Kept: stories, acceptance criteria and tests are linked |
| Responding to change | Worked: closures came from research, and the move to ADP2 was handled in a day |
| Sprint reviews and retrospectives | Retrospectives held in all three sprints; the final review follows with the demo |
| Daily Scrum | Not held in any of the three sprints |
| Definition of Done | Written, but the review step was not followed |

### 6.5 Individual reflections

| Member | Reflection |
|---|---|
| AHMED SAID | This sprint taught me that a plan has to change when the requirements do. When we learned that ADP1 only needs a working prototype, I moved hosting and real emails to ADP2 so we could finish all seven features properly. Next time I would get each task reviewed before starting the next one, because a lot of our work was still waiting for review at the end. |
| ABDELRAHMAN ABDELKERIM | I learned that a screen can work correctly and still confuse people. For example, the app offered a Cancel button on late bookings even though cancelling always failed, and now it warns the user before they book. In ADP2 I want to see real students use the pages on their own phones, in both English and Malay. |
| ALRASHADI MOHAMMED | The most useful idea for me was reusing what we already had. Events reserve their time in the same table as bookings, so one rule stops both from overlapping. In ADP2 I want to see the emails reach real inboxes, because so far we have only tested them locally. |
| ADNAN GHADHBAN | This sprint showed me how much the database protects the system. Permissions are checked on every request, and when an account is deleted, past bookings stay in the totals without the person's name. Our online database is ready, but the app isn't deployed yet, so that will be my main focus in ADP2. |
| MOHAMED SALAHELDIN | I learned that passing tests doesn't mean an app is ready. All our automated checks passed, but going through the app step by step still found seven problems. In ADP2 I want to test with real students and staff, because only they can tell us if 4Sport is easy to use. |

---

## Chapter 7: Preparation for Final Project Submission

### 7.1 Submission readiness

| Deliverable | State | Left to do |
|---|---|---|
| Final software product | Prototype complete, F1–F7, EN and BM | Peer review and merge |
| Test results and UAT | 550 / 550 automated checks; walkthrough done | UAT with real users, if required in ADP1 |
| Technical documents | READMEs, setup, API and data model current | Final check after the merge |
| Repository and release | Sprint 3 branches ready; pushed on 31 Dec | Review, merge, tag **v1.0.0** |
| Report | This document | Add the Use of AI section |
| Slides | Drafted, 18 slides | Fill in own work, rehearse |
| Poster, demo | Poster made on 31 Dec; demo not rehearsed | Check and print the poster; rehearse the demo |

### 7.2 Running the final demo

```bash
cd backend && npm install && npm run dev:mock      # API with sample data
cd frontend && npm install && npm run dev          # app on http://localhost:5173
```

Sample accounts are in `README.md`; sample emails appear at `http://localhost:4000/mock/emails`.

### 7.3 Work continuing in ADP2

| Item | Work | Priority |
|---|---|---|
| Hosting | Adapt the API for Cloudflare Workers; put the app and API online | High |
| Sign-in | Turn on the sign-up check and set addresses in the online Supabase project | High |
| Emails | Choose a provider, then test with real student and staff inboxes | High |
| User testing | UAT with students and facility staff on the live site | High |
| Sports office | Confirm facilities, hours and rules | High |
| Live updates | Confirm instant calendar updates online | Medium |
| Reminder time | A reminder 2 hours before arrives just as online cancellation closes: consider 3 hours | Medium |

**Final statement.** 4Sport finishes as the tested, working prototype of all the planned features in ADP1. It will be a finished product when the code is reviewed by the team, it is tested by actual users, and it is running online.

## Use of AI

<mark>[To fill: how the team used AI]</mark>
