# frontend/ — 4Sport React app

Owner: **Abdelrahman Abdelkerim** · Jira FB-28, FB-29

## Run it

```bash
cd frontend
npm install
npm run dev               # http://localhost:5173 (calls the API on :4000)
```

Start the backend first (`npm run dev`, or `npm run dev:mock` for sample data).

## Screens (Sprint 1)

| Route | Screen | Stories |
|---|---|---|
| `/login` | Sign in, inline validation, one generic error | US01, AC01–AC03 |
| `/register` | Create account (always a Student) | US02 |
| `/facilities` | Directory with All + 6 sport tabs | US06, US07 |
| `/facilities/:id` | Facility detail with weekly hours; "Facility not found" | US08 |
| `/admin` | Admin-only page; others see "Not allowed" | US04 |

The session is saved in the browser and restored after a reload (US05). The navigation bar shows the user's role and shows the Admin link only to admins.

## Tests and build

```bash
npm test                  # form validation tests (Vitest)
npm run build             # production build in dist/
```

## Deploy to Cloudflare Pages

Build command `npm run build`, output folder `dist`, root directory `frontend`.
Set `VITE_API_URL` to the backend's public URL. `public/_redirects` sends every route to the app.
