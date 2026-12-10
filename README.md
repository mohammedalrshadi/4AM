# 4Sport — UTMKL Sports Facility Booking System

4Sport is a centralised website for the UTMKL community (theme: **Health & Lifestyle**). It lets students and staff discover sports facilities (football, badminton, tennis, futsal, basketball, volleyball), see live slot availability, book or cancel slots without double-booking, and register for sporting events.

| | |
|---|---|
| **Course** | SCSE2243-16 Application Development Project I (ADP1) |
| **Lecturer** | Dr. Halinawati Bt Hirol |
| **Group** | 5AM Group |
| **University** | Universiti Teknologi Malaysia Kuala Lumpur (UTMKL), MJIIT |
| **Current sprint** | Sprint 1: setup, F1 Login & Roles, F2 Facility Directory |
| **Status (9 Dec 2026)** | Requirements and design complete; Sprint 1 implementation starting. See the [Sprint 1 Report](docs/Sprint1_Report_4Sport.md#41-sprint-task-board-jira-snapshot-10-dec-2026). |

---

## GitHub Index Table

| No. | Item | Location | Description | Owner | Status |
|---|---|---|---|---|---|
| 1 | Project overview | [`README.md`](README.md) | Project summary, team, index table | Ahmed Said | Done |
| 2 | Sprint 1 Progress Report | [`docs/Sprint1_Report_4Sport.md`](docs/Sprint1_Report_4Sport.md) | 7 chapters: planning, backlog, implementation, progress, review, retrospective, Sprint 2 prep | Mohamed Salaheldin | Review |
| 3 | Jira Sprint 1 task sheet | [`docs/Jira_Sprint1_4Sport.md`](docs/Jira_Sprint1_4Sport.md) · [`docs/Jira_Sprint1_4Sport.csv`](docs/Jira_Sprint1_4Sport.csv) | Sprint 1 backlog mirrored from Jira project `FB` | Ahmed Said | Review |
| 4 | Sprint 1 presentation script | [`docs/Sprint1_Presentation_Script.md`](docs/Sprint1_Presentation_Script.md) | 5-minute screen-share flow and Q&A | Ahmed Said | Review |
| 5 | Jira board | [FB board](https://mohmedalrashadi.atlassian.net/jira/core/projects/FB/board) | Task tracking for Sprints 1–3 (FB-13 to FB-40) | Ahmed Said | In Progress |
| 6 | Student survey (n = 46) | [Google Form](https://forms.gle/BPTUSQA6GM7fgRT680) | Evidence for the problem statement | Mohamed Salaheldin | Done |
| 7 | Project proposal report | *not yet in repo* (submitted Nov 2026) | Proposal sections 1–12 and appendices; add to `docs/` | Ahmed Said | To Do |
| 8 | Figma wireframes | *link to be added* | Login, Directory and Booking screens (FB-27) | Abdelrahman Abdelkerim | To Do |
| 9 | Frontend (React.js) | [`frontend/`](frontend/) | Login, Register, role-aware navigation, Facility Directory and detail (FB-28, FB-29) | Abdelrahman Abdelkerim | Review |
| 10 | Backend (Node.js + Express.js) | [`backend/`](backend/) | REST API: `/api/auth/*`, `/api/facilities/*`, `/api/admin/status`; 13 tests (FB-24 to FB-26) | Alrashadi Mohammed | Review |
| 11 | Database (Supabase PostgreSQL) | [`database/`](database/) | Migration, RLS policies, 6-sport seed (FB-21 to FB-23) | Adnan Ghadhban | Review |
| 12 | Deployment (Cloudflare) | *staging URL to be added* | Hosting and staging environment (FB-23) | Adnan Ghadhban | To Do |
| 13 | Test cases & bug log | [Report §3.5](docs/Sprint1_Report_4Sport.md#35-software-testing) | TC-01 to TC-08 for F1 and F2 (FB-32) | Mohamed Salaheldin | Review |

> **Review** means the code is on branch `feature/sprint1-f1-f2` and still needs its owner's review, a Supabase project and staging tests before it moves to Done.

---

## Team Members & Responsibilities

| Name | Matric No. | Role | Module (individual grading) | Sprint 1 Jira tasks |
|---|---|---|---|---|
| Ahmed Said | A24MJ3026 | Project Manager & Scrum Master | Jira board, backlog, repo integration, presentation lead | FB-18, FB-19, FB-20 |
| Abdelrahman Abdelkerim | A24MJ3025 | Frontend Lead (UI/UX) | Figma wireframes, React Login & Facility Directory | FB-27, FB-28, FB-29 |
| Alrashadi Mohammed | A24MJ4015 | Backend Lead | Node.js/Express REST API, Auth & Facility endpoints | FB-24, FB-25, FB-26 |
| Adnan Ghadhban | A24MJ4019 | Database & Deployment Lead | Supabase schema, RLS/access rules, Cloudflare | FB-21, FB-22, FB-23 |
| Mohamed Salaheldin | A24MJ4013 | QA & Documentation Lead | Sprint reports, test cases, bug tracking | FB-30, FB-31, FB-32 |

---

## Sprint Plan

| Sprint | Scope | Status |
|---|---|---|
| Sprint 1 | Project & DB setup, **F1** Login & Roles (Student/Staff/Admin), **F2** Facility Directory (6 sports) | In progress |
| Sprint 2 | **F3** Live Availability Calendar, **F4** Booking & Cancellation with conflict check | Planned |
| Sprint 3 | **F6** Events, **F7** Admin Dashboard, **F5** Notifications, UAT | Planned |

## Run Locally

1. Set up Supabase: [`database/README.md`](database/README.md)
2. Start the API: [`backend/README.md`](backend/README.md) (or `npm run dev:mock` for sample data)
3. Start the app: [`frontend/README.md`](frontend/README.md)

## Tech Stack

React.js · Node.js + Express.js · Supabase (PostgreSQL + Auth) · Cloudflare · Figma · GitHub · Jira

## Contribution Rules

- Branch from `main` as `feature/<module>-<short-name>` (e.g. `feature/backend-auth`).
- Put the Jira key in every commit message, e.g. `FB-25: add POST /api/auth/login`.
- Open a pull request; another member reviews before merge.
- Commit under your own GitHub account. Individual grading uses this history.

## License

Developed for academic purposes as part of SCSE2243, UTM.
