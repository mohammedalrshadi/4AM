# 4Sport — Sprint 1 Presentation & Screen-Share Script

**Class:** Thursday 10 Dec 2026, online · **Length:** 5 min (about 1 min per member) · **Order:** Ahmed → Mohamed → Adnan → Alrashadi → Abdelrahman

**Before class (tonight):**
- [ ] Commit these files on branch `docs/sprint1-report`, push, and merge to `main` so the README Index Table and `docs/` show on `main`.
- [ ] Open these tabs in this order: Jira FB board · GitHub repo README · `docs/Sprint1_Report_4Sport.md` · Supabase dashboard *(if created)* · Figma *(if ready)*.
- [ ] Anyone with unpushed code: push to a feature branch tonight and move your Jira task. Then update the line you say below.
- [ ] Rule for everyone: **say only what the screen shows.** Say "planned" and "designed" for planned and designed work; don't say "built".

---

## 0:00–1:00 · Ahmed Said: Problem, survey, Jira & GitHub
**Shares:** Jira FB board → GitHub README (Index Table)

> "Good morning Dr. Halinawati. We are 5AM Group with **4Sport**, one website where the UTMKL community can find sports facilities, check live availability, book without double-booking and join events.
> Our survey of 46 students showed 69.6% are dissatisfied with booking today, at an average of 2.09 out of 5. Half face overlapping reservations, 82.6% don't know all the facilities, and 93.5% would use a central website.
> *(Jira)* This is our board. Sprint 1 covers setup, F1 Login and Roles, and F2 Facility Directory. Every task has one owner. The proposal and survey work is Done, and the Sprint 1 report and test cases are in Review. The build tasks for F1 and F2 are To Do, and that's our focus this week.
> *(GitHub)* This is the README Index Table. It links each document, each module folder and each member's responsibility. Mohamed will take you through the report."

## 1:00–2:00 · Mohamed Salaheldin: Sprint 1 requirements & test cases
**Shares:** `docs/Sprint1_Report_4Sport.md` (scroll to §2, then §4)

> "Section 2 has our Sprint 1 requirements. For **F1** we have five user stories: login, registration, one role per account, admin-only protection and session persistence. A key acceptance criterion is that a Student token calling an admin endpoint gets 403, and a request with no token gets 401.
> For **F2**, users see all six sports, filter by sport and open a facility to see its location and weekly hours.
> *(scroll to §4)* We wrote eight test cases, TC-01 to TC-08, covering valid and invalid login, validation, default role, role-based access, all six sports, filtering and facility-not-found. They'll run on staging as soon as the F1 and F2 code is merged. Any bug gets logged in Jira and linked to its test case."

## 2:00–3:00 · Adnan Ghadhban: Database, auth & deployment
**Shares:** Report §3.2 ERD *(plus Supabase Table Editor if the project exists)*

> "This is our Sprint 1 data model. Supabase Auth manages accounts. Each user has one **profiles** row with a role: student, staff or admin. **Facilities** stores the six sports, and **operating_hours** holds the weekly hours for each facility.
> Security sits in the database through Row-Level Security. Any signed-in user can read active facilities, only admins can change them, and users can't change their own role.
> Next I migrate this schema, seed the six facilities and set up Cloudflare staging. One decision is still open: Express doesn't run unchanged on Cloudflare Workers, so we'll either use an adapter or host the API separately and keep the frontend on Cloudflare Pages."

## 3:00–4:00 · Alrashadi Mohammed: REST API & Sprint 2 conflict check
**Shares:** Report §3.3 API table → §3.1 architecture diagram

> "The backend is a Node and Express REST API with five Sprint 1 endpoints. Register, login and `/auth/me` handle F1. List facilities, with a sport filter, and get one facility handle F2. Middleware checks the Supabase JWT and the user's role before a request reaches a route.
> For Sprint 2, double-booking prevention has two layers. First, the API re-checks the slot when the user confirms. Second, and more important, PostgreSQL enforces an **exclusion constraint** on facility and time range, so two overlapping confirmed bookings can't both be saved, even if both requests arrive in the same millisecond. The second request gets **409 Conflict** and the user is asked to pick another slot."

## 4:00–5:00 · Abdelrahman Abdelkerim: UI wireframes & frontend plan
**Shares:** Figma file *(if ready)*; otherwise the proposal's low-fidelity booking mockup and report §2.1–2.2

> "These are our screens. The Login page shows one clear error message and inline validation. After login, the navigation changes by role, so Admins see an admin menu and Students and Staff don't. The Facility Directory has six sport tabs and facility cards, and each card opens a detail view with weekly hours.
> I'm building these as React components: Login and Directory in Sprint 1, then the availability calendar in Sprint 2, reusing the same card and slot components. Thank you. We're happy to take questions."

---

## Likely Q&A (answer in 2–3 sentences)

**Q1. How are your individual modules separated for grading?**
*(Ahmed)* "Each member owns one module and three Sprint 1 Jira tasks. Ahmed has project management, FB-18 to 20. Abdelrahman has the frontend, FB-27 to 29. Alrashadi has the backend API, FB-24 to 26. Adnan has the database and deployment, FB-21 to 23. Mohamed has QA and documentation, FB-30 to 32. Each of us commits under our own GitHub account with the Jira key in the message, so the commit history shows who did what. Section 5 of the report has the full matrix."

**Q2. How exactly do you prevent double booking?**
*(Alrashadi / Adnan)* "Checking in the app alone isn't enough, because two users can pass the check at the same moment. So the database is the final guard. A PostgreSQL exclusion constraint on the facility and the booking's time range rejects any overlapping confirmed booking inside the transaction. The API turns that rejection into a 409 response and tells the user the slot was just taken."

**Q3. What are your current blockers?**
*(Ahmed)* "Three. First, F1 and F2 code isn't merged to GitHub yet, so our priority this week is the first feature-branch PRs. Second, we still have to choose how to host the Express API on Cloudflare. Third, two members don't have Jira site access yet, so their tasks can't be assigned to them. We'll fix that today."

**Q4. Are you ready for Sprint 2?**
*(Ahmed)* "The Sprint 2 backlog is already on the board: the availability calendar, the booking API with the conflict check, the database constraint and concurrency tests (FB-33 to FB-36). Sprint 2 depends on F1 and F2 being finished, because bookings need logged-in users and facilities. So we'll close the Sprint 1 build tasks before we start Sprint 2."
