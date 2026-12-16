# Jira Sprint 2 Task Sheet: 4Sport (project `FB`)

Board: https://mohmedalrashadi.atlassian.net/jira/core/projects/FB/board  
Synced with Jira and the GitHub repository on **16 Dec 2026**. CSV copy: [`Jira_Sprint2_4Sport.csv`](Jira_Sprint2_4Sport.csv).

> **Review** = built and tested, waiting for a teammate's code review. `FB` is a Jira business project with no Story Points, Epic or Sprint fields, so points live in this sheet and epics are labels (`epic-f1`, `epic-f2`, `epic-governance`). Don't re-import the CSV: the issues already exist.

| Key | Summary | Epic | Assignee | SP | Status | Evidence |
|---|---|---|---|---|---|---|
| FB-33 | Live availability calendar UI (F3) | FB-16 | Abdelrahman Abdelkerim | 8 | **Review** | frontend/src/pages/BookPage.jsx |
| FB-34 | Booking and cancellation API with conflict handling (F4) | FB-16 | Alrashadi Mohammed | 8 | **Review** | backend/src/routes/bookings.js |
| FB-35 | Exclusion constraint and booking functions in PostgreSQL (F4) | FB-16 | Adnan Ghadhban | 5 | **Review** | database/migrations/002_sprint2_bookings.sql |
| FB-36 | Concurrency and cancellation test cases (F3–F4) | FB-16 | Mohamed Salaheldin | 3 | **Done** | 20 parallel requests: 1 success, 19 SLOT_TAKEN |
| FB-41 | UTM KL requirements research | FB-13 | Mohamed Salaheldin | 3 | **Done** | docs/UTM_Requirements_Research.md |
| FB-42 | Facility closures: database functions and API | FB-16 | Adnan Ghadhban | 5 | **Review** | create_closure / lift_closure; /api/closures |
| FB-43 | My Bookings and admin closures pages | FB-16 | Abdelrahman Abdelkerim | 5 | **Review** | MyBookingsPage.jsx, AdminPage.jsx |
| FB-44 | Realtime change feed with polling fallback | FB-16 | Alrashadi Mohammed | 3 | **Review** | slot_changes; frontend/src/lib/realtime.js |
| FB-45 | Sprint 2 report, slides and screenshots | FB-13 | Mohamed Salaheldin | 3 | **Review** | docs/Sprint2_Report_4Sport.md |
| FB-46 | Sprint 2 planning, integration and demo | FB-13 | Ahmed Said | 2 | **In Progress** | Peer-review pairs; merge to main |

| Status | Tasks | SP |
|---|---|---|
| Done | 2 | 6 |
| Review | 7 | 37 |
| In Progress | 1 | 2 |

| Member | SP |
|---|---|
| Ahmed Said | 2 |
| Abdelrahman Abdelkerim | 13 |
| Alrashadi Mohammed | 11 |
| Adnan Ghadhban | 10 |
| Mohamed Salaheldin | 9 |
| **Total** | **45** |
