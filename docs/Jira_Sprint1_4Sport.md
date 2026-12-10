# Jira Sprint 1 Task Sheet: 4Sport (project `FB`)

Board: https://mohmedalrashadi.atlassian.net/jira/core/projects/FB/board  
Synced with the board and checked against the GitHub repo on **9 Dec 2026**. The CSV copy is [`Jira_Sprint1_4Sport.csv`](Jira_Sprint1_4Sport.csv).

> **Do not re-import the CSV into `FB`.** These issues already exist (FB-13 to FB-32), so importing would duplicate them. The CSV is a record and a backup. `FB` is a Jira *business* project, so it has no Story Points, Epic or Sprint fields. Story points are tracked here, and the Epic column names the epic-level parent task (FB-13/14/15). On the board those links are shown with labels `epic-governance`, `epic-f1`, `epic-f2`.

## Sprint 1 backlog

| Key | Summary | Epic | Assignee | SP | Status | Evidence (repo / docs) |
|---|---|---|---|---|---|---|
| FB-13 | Project Governance, Documentation & QA | — | Ahmed Said | — | **In Progress** | Epic-level item; children FB-18 and FB-19 in progress, FB-30 done |
| FB-14 | F1: User Login & Role-Based Access Control | — | — | — | **To Do** | No F1 code in repo yet |
| FB-15 | F2: Sports Facility Directory | — | — | — | **To Do** | No F2 code in repo yet |
| FB-18 | Initialize GitHub repository structure, branch rules, and Index Table | FB-13 | Ahmed Said | 3 | **In Progress** | README.md Index Table on branch docs/sprint1-report; folders pending |
| FB-19 | Configure Jira Scrum project, Sprint 1 board, and module ownership | FB-13 | Ahmed Said | 2 | **In Progress** | Issues exist on board |
| FB-20 | Coordinate Sprint 1 code integration and Progress 1 demo flow | FB-13 | Ahmed Said | 3 | **To Do** | No code PRs yet |
| FB-21 | Design PostgreSQL database schema and ERD for 4Sport core entities | FB-15 | Adnan Ghadhban | 5 | **To Do** | No SQL/migrations in repo |
| FB-22 | Set up Supabase PostgreSQL instance and seed 6 UTMKL sports facilities | FB-15 | Adnan Ghadhban | 3 | **To Do** | No seed script in repo |
| FB-23 | Configure Supabase Row-Level Security (RLS) policies and Cloudflare staging | FB-14 | Adnan Ghadhban | 5 | **To Do** | No RLS/deploy config in repo |
| FB-24 | Initialize Node.js + Express.js REST API server and Supabase SDK | FB-14 | Alrashadi Mohammed | 3 | **To Do** | No backend/ in repo |
| FB-25 | Implement Login & Role Verification REST endpoints (F1) | FB-14 | Alrashadi Mohammed | 5 | **To Do** | Contract in report 3.3 only |
| FB-26 | Implement Facility Directory REST endpoints with sport filtering (F2) | FB-15 | Alrashadi Mohammed | 5 | **To Do** | Contract in report 3.3 only |
| FB-27 | Create Figma UI/UX wireframes for Login, Directory, and Booking screens | FB-14 | Abdelrahman Abdelkerim | 3 | **To Do** | No Figma link in repo |
| FB-28 | Build React.js Login & Role-Based Navigation UI (F1) | FB-14 | Abdelrahman Abdelkerim | 5 | **To Do** | No frontend/ in repo |
| FB-29 | Build React.js 6-Sport Facility Directory UI (F2) | FB-15 | Abdelrahman Abdelkerim | 5 | **To Do** | No frontend/ in repo |
| FB-30 | Compile 46-student survey insights and stakeholder requirements | FB-13 | Mohamed Salaheldin | 2 | **Done** | Proposal report submitted |
| FB-31 | Draft Progress 1 (Sprint 1) Report and functional specifications | FB-13 | Mohamed Salaheldin | 3 | **Review** | docs/ in branch docs/sprint1-report |
| FB-32 | Prepare Sprint 1 test plan and test cases for F1 & F2 | FB-13 | Mohamed Salaheldin | 3 | **Review** | Report section 4 |

## Summary

| Status | Issues |
|---|---|
| Done | 1 |
| Review | 2 |
| In Progress | 3 |
| To Do | 12 |

| Member | Sprint 1 story points |
|---|---|
| Ahmed Said | 8 |
| Abdelrahman Abdelkerim | 13 |
| Alrashadi Mohammed | 13 |
| Adnan Ghadhban | 13 |
| Mohamed Salaheldin | 8 |
| **Total** | **55** |

Sprint 2 (FB-16, FB-33 to FB-36) and Sprint 3 (FB-17, FB-37 to FB-40) items stay **To Do** on the board.
