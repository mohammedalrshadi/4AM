# 4Sport — UTM KL Sports Facility Booking System

4Sport is a website for the UTM Kuala Lumpur community (theme: **Health & Lifestyle**). Students and staff find every sports facility on the KL campus and at Kolej Siswa Jaya, see live slot availability, and book or cancel without double-booking. Administrators close facilities for haze or maintenance. The interface is in Bahasa Melayu and English.

| | |
|---|---|
| **Course** | SCSE2243-16 Application Development Project I (ADP1) |
| **Lecturer** | Dr. Halinawati Bt Hirol |
| **Group** | 5AM Group |
| **University** | Universiti Teknologi Malaysia Kuala Lumpur (UTMKL), MJIIT |
| **Status (24 Dec 2026)** | All features (F1–F7) built and tested as a prototype with sample data; Sprint 3 code awaits peer review. Hosting, real emails and tests with real users continue in ADP2 |

---

## GitHub Index Table

| No. | Item | Location | Description | Owner | Status |
|---|---|---|---|---|---|
| 1 | Project overview | [`README.md`](README.md) | Summary, team, index, how to run | Ahmed Said | Done |
| 2 | Requirements research | [`docs/UTM_Requirements_Research.md`](docs/UTM_Requirements_Research.md) | How bookings, sign-in, haze closures and PDPA work at UTM KL; FR/NFR IDs; open questions | Mohamed Salaheldin | Done |
| 3 | Sprint 1 report (revised) | [`docs/Sprint1_Report_4Sport.md`](docs/Sprint1_Report_4Sport.md) · [PDF](docs/Sprint1_Report_4Sport.pdf) | 7 chapters: planning, backlog, implementation, progress, review, retrospective, Sprint 2 prep | Mohamed Salaheldin | Review |
| 4 | Sprint 2 report | [`docs/Sprint2_Report_4Sport.md`](docs/Sprint2_Report_4Sport.md) · [PDF](docs/Sprint2_Report_4Sport.pdf) | Same 7 chapters for F3/F4 and closures, with screenshots | Mohamed Salaheldin | Review |
| 4a | Sprint 3 report (final) | [`docs/Sprint3_Report_4Sport.md`](docs/Sprint3_Report_4Sport.md) | Same 7 chapters for F5–F7, defects, tests, acceptance walkthrough and sprint comparison | Mohamed Salaheldin | In Progress |
| 5 | Jira task sheets | [`docs/Jira_Sprint1_4Sport.md`](docs/Jira_Sprint1_4Sport.md) · [`docs/Jira_Sprint2_4Sport.md`](docs/Jira_Sprint2_4Sport.md) | Tasks, owners, story points, status (CSV copies alongside) | Ahmed Said | Done |
| 6 | Sprint 1 presentation script | [`docs/Sprint1_Presentation_Script.md`](docs/Sprint1_Presentation_Script.md) | 5-minute flow and Q&A | Ahmed Said | Done |
| 7 | Screenshots | [`docs/screenshots/`](docs/screenshots/) | From the end-to-end browser run | Mohamed Salaheldin | Done |
| 8 | Jira board | [FB board](https://mohmedalrashadi.atlassian.net/jira/core/projects/FB/board) | FB-13 to FB-50 | Ahmed Said | In Progress |
| 9 | Database (Supabase PostgreSQL) | [`database/`](database/) | Schema, Row-Level Security, booking/closure functions, permissions, account-deletion rules, facility settings, audit log, notices, events with waitlist, usage report, data download and account deletion, email queue, reminders, one-year limit on booking history, seed, 191 tests + 5 concurrency tests | Adnan Ghadhban | Review |
| 10 | Backend (Node.js + Express) | [`backend/`](backend/) | REST API: auth with password reset, facilities, availability, bookings, closures, facility settings, audit log, notices, events, usage report, my data and account deletion; scheduled email job; 100 tests | Alrashadi Mohammed | Review |
| 11 | Frontend (React) | [`frontend/`](frontend/) | BM/EN app: login, password reset, home page, directory, live calendar, My Bookings, notices, events with waitlist, admin closures, booking cancellation, facility settings, events, dashboard, activity log and My account; 51 tests | Abdelrahman Abdelkerim | Review |
| 12 | End-to-end test | [`tests/e2e/run_e2e.py`](tests/e2e/run_e2e.py) | 98 browser checks (Playwright) | Mohamed Salaheldin | Done |
| 13 | Student survey (n = 46) | [Google Form](https://forms.gle/BPTUSQA6GM7fgRT680) | Evidence for the problem statement | Mohamed Salaheldin | Done |
| 14 | Figma wireframes | *to be added* | FB-27 | Abdelrahman Abdelkerim | To Do |
| 15 | Deployment (Supabase + Cloudflare) | *ADP2* | Supabase project created with its database (24 Dec); sign-in settings, emails and Cloudflare hosting to do | Adnan Ghadhban | In Progress |

**Review** means built and tested, waiting for a teammate's code review.

---

## Team

| Name | Matric No. | Role | Module (individual grading) |
|---|---|---|---|
| AHMED SAID | A24MJ3026 | Project Manager & Scrum Master | Jira, integration, password reset, My account, presentations |
| ABDELRAHMAN ABDELKERIM | A24MJ3025 | Frontend Lead (UI/UX) | React app, BM/EN interface |
| ALRASHADI MOHAMMED | A24MJ4015 | Backend Lead | Express REST API |
| ADNAN GHADHBAN | A24MJ4019 | Database & Deployment Lead | Supabase schema, RLS, booking rules, deployment |
| MOHAMED SALAHELDIN | A24MJ4013 | QA & Documentation Lead | Research, tests, reports |

---

## Run it locally

**Quick demo with sample data (no Supabase needed):**

```bash
cd backend && npm install && npm run dev:mock      # API on :4000 with sample data
cd frontend && npm install && npm run dev          # app on http://localhost:5173
```

Sign in with `student@graduate.utm.my`, `ali@graduate.utm.my`, `staff@utm.my` or `admin@utm.my` (password `Password123`).

**With Supabase:** follow [`database/README.md`](database/README.md), then put the project URL and anon key in `backend/.env` and `frontend/.env`, and run `npm run dev` in `backend/`.

**Tests:**

```bash
PSQL="psql -h localhost -U postgres" ./database/tests/run_tests.sh   # 191 checks + 5 concurrency
cd backend && npm test                                                # 100
cd frontend && npm test                                               # 51
python3 tests/e2e/run_e2e.py                                          # 98 (needs the demo running)
```

---

## Sprint plan

| Sprint | Scope | Status |
|---|---|---|
| 1 | Setup; **F1** UTM-email login with roles; **F2** facility directory (UTM KL campus + KSJ) | Built and tested |
| 2 | **F3** live availability calendar; **F4** booking and cancellation with conflict check; haze/maintenance closures | Built and tested |
| 3 | **F5** notifications; **F6** events; **F7** admin dashboard; privacy tools; defect fixes | Built and tested; awaiting peer review |

## Tech stack

React 19 · Node.js 22 + Express 5 · Supabase (PostgreSQL, Auth, Realtime; Singapore) · Cloudflare · GitHub · Jira

## Contribution rules

- Branch from `main` as `feature/<module>-<name>`; put the Jira key in each commit message.
- Open a pull request; another member reviews before merging.
- Commit under your own GitHub account: individual grading uses this history.

## License

Developed for academic purposes as part of SCSE2243, UTM.
