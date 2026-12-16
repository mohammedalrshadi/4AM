# Jira Sprint 1 Task Sheet: 4Sport (project `FB`)

Board: https://mohmedalrashadi.atlassian.net/jira/core/projects/FB/board  
Synced with Jira and the GitHub repository on **16 Dec 2026**. CSV copy: [`Jira_Sprint1_4Sport.csv`](Jira_Sprint1_4Sport.csv).

> **Review** = built and tested, waiting for a teammate's code review. `FB` is a Jira business project with no Story Points, Epic or Sprint fields, so points live in this sheet and epics are labels (`epic-f1`, `epic-f2`, `epic-governance`). Don't re-import the CSV: the issues already exist.

| Key | Summary | Epic | Assignee | SP | Status | Evidence |
|---|---|---|---|---|---|---|
| FB-18 | Initialize GitHub repository structure, branch rules, and Index Table | FB-13 | Ahmed Said | 3 | **Done** | database/, backend/, frontend/, docs/ with READMEs; Index Table |
| FB-19 | Configure Jira board and module ownership | FB-13 | Ahmed Said | 2 | **In Progress** | Adnan and Mohamed not yet on the Jira site |
| FB-20 | Coordinate code integration and demo flow | FB-13 | Ahmed Said | 3 | **Done** | Merged to main; E2E 24/24 |
| FB-21 | Database schema and ERD | FB-15 | Adnan Ghadhban | 5 | **Review** | database/migrations/001_init_sprint1.sql; DB tests |
| FB-22 | Supabase project and 6-sport facility seed | FB-15 | Adnan Ghadhban | 3 | **In Progress** | Seed done (8 facilities); live project not created |
| FB-23 | Row-Level Security and Cloudflare staging | FB-14 | Adnan Ghadhban | 5 | **In Progress** | RLS done and tested; Cloudflare not set up |
| FB-24 | Express server and Supabase client | FB-14 | Alrashadi Mohammed | 3 | **Review** | backend/src/app.js, services/ |
| FB-25 | Login, registration and role endpoints | FB-14 | Alrashadi Mohammed | 5 | **Review** | UTM domains, role from domain; API tests |
| FB-26 | Facility directory endpoints with filters | FB-15 | Alrashadi Mohammed | 5 | **Review** | sport/site/indoor/search; API tests |
| FB-27 | Figma wireframes | FB-14 | Abdelrahman Abdelkerim | 3 | **To Do** | No Figma file yet |
| FB-28 | React login, registration, role-based navigation | FB-14 | Abdelrahman Abdelkerim | 5 | **Review** | frontend/src/pages; E2E |
| FB-29 | React facility directory and detail | FB-15 | Abdelrahman Abdelkerim | 5 | **Review** | Filters, evidence flags, BM/EN |
| FB-30 | Survey insights and stakeholder requirements | FB-13 | Mohamed Salaheldin | 2 | **Done** | Proposal Appendix A |
| FB-31 | Sprint 1 report | FB-13 | Mohamed Salaheldin | 3 | **Review** | docs/Sprint1_Report_4Sport.md (revised 16 Dec) |
| FB-32 | Sprint 1 test plan and test cases | FB-13 | Mohamed Salaheldin | 3 | **Done** | TC01–TC10 pass |

| Status | Tasks | SP |
|---|---|---|
| Done | 4 | 11 |
| Review | 7 | 31 |
| In Progress | 3 | 10 |
| To Do | 1 | 3 |

| Member | SP |
|---|---|
| Ahmed Said | 8 |
| Abdelrahman Abdelkerim | 13 |
| Alrashadi Mohammed | 13 |
| Adnan Ghadhban | 13 |
| Mohamed Salaheldin | 8 |
| **Total** | **55** |
