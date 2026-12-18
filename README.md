# InternTrack

A full-stack MERN app for tracking internship and job applications. Each application moves through a pipeline (Wishlist, Applied, Assessment, Interview, Offer, Rejected), and the pipeline bar at the top of the dashboard doubles as a filter.

## The problem

While applying to many roles, deadlines, links and interview stages end up scattered across emails, tabs and notes. InternTrack keeps them in one private, searchable place and surfaces what is due soon.

## Features

- Sign up and sign in with JWT authentication; passwords are hashed with bcrypt
- Request a one-time password reset link by email
- Add, edit and delete applications (company, role, stage, location, job link, applied date, deadline, interview date and notes)
- Calendar view for applied dates, deadlines, interviews, follow-ups and reminders
- Add a follow-up date and a personal reminder date to each application
- Per-application activity timeline with automatic stage changes and manual recruiter notes
- Interview preparation checklist saved with each application
- Recruiter, hiring-manager and referral contacts with email/profile links and follow-up dates
- Resume, cover-letter and portfolio version tracking using links to your own file storage
- Upcoming-reminder center with snooze/complete actions and optional browser alerts while the app is open
- Pipeline response, interview and offer rates
- Downloadable per-user JSON backups and CSV exports
- “Save to InternTrack” bookmarklet to prefill a job title and link from the current page
- Import suggested company, role and location from a public job page URL
- Pipeline bar showing a count per stage; click a stage to filter
- Search by company, role or location, and sort by recent update, deadline, applied date or company
- Change a stage directly from the list
- Deadline warnings for the next 7 days and for passed deadlines
- Each user only ever sees their own data

## Tech stack

| Layer | Tools |
|---|---|
| Database | MongoDB with Mongoose |
| API | Node.js, Express, express-validator, helmet, cors |
| Auth | JSON Web Tokens, bcryptjs |
| Email | Nodemailer over configurable SMTP |
| Abuse protection | express-rate-limit for reset requests |
| Frontend | React 18, React Router, Vite |
| Tests | Jest, Supertest, mongodb-memory-server |

## Architecture

```
interntrack/
  server/
    src/
      app.js                 Express app (middleware + routes), exported for tests
      index.js               Loads env, connects to MongoDB, starts the server
      config/db.js
      models/                User.js, Application.js (Mongoose schemas)
      routes/                auth.js, applications.js (URL + validation rules)
      controllers/           authController.js, applicationController.js (logic)
      services/              jobPageImporter.js (job page parsing), passwordResetMailer.js (SMTP delivery)
      middleware/            auth.js (JWT), asyncHandler.js, validate.js, error.js
    tests/api.test.js
  client/
    src/
      api.js                 fetch wrapper, attaches the JWT
      AuthContext.jsx        session state
      pages/                 AuthPage.jsx, Dashboard.jsx
      components/            PipelineBar, ApplicationRow, ApplicationForm, ApplicationCalendar,
                             ReminderCenter, InsightsPanel
      pages/                 ConnectorsPage.jsx (bookmarklet setup)
```

Request flow: route, then validation chain, then `validate` middleware, then controller, then Mongoose. `asyncHandler` forwards controller errors to one central handler so every failure has the same JSON shape (`{ message, errors? }`).

The calendar and reminder center show application dates, deadlines, interviews, recruiter follow-ups and personal reminders. Browser alerts are opt-in and appear only while InternTrack is open; no background scheduler or reminder email is configured. Each application also keeps its stage-change/recruiter-note timeline and interview prep checklist.

Add recruiter/referral details and follow-up dates to each application. Resume and cover-letter records track name, version, link and submission status; InternTrack stores the link, not the file. Keep files in your own storage and use a link with access settings you control. The insights show rates based on current pipeline stages, not historical cohort conversion.

On the Connectors page, add the bookmarklet to your browser bookmarks bar. It reads only the current page URL and title and opens the Add form for review. It does not log in to job platforms or scrape page contents. If you want richer suggestions, use “Suggest details” in the Add form; the public-page importer still follows the SSRF protections below.

### API

| Method | Path | Purpose |
|---|---|---|
| POST | `/api/auth/register` | Create an account, returns token + user |
| POST | `/api/auth/login` | Sign in, returns token + user |
| POST | `/api/auth/forgot-password` | Request a one-time password reset email |
| POST | `/api/auth/reset-password` | Set a new password with a valid reset token |
| GET | `/api/auth/me` | Current user from token |
| GET | `/api/applications?status=&q=&sort=` | List own applications |
| GET | `/api/applications/stats` | Stage counts, pipeline rates, due-soon count and 14-day agenda |
| GET | `/api/applications/export?format=json\|csv` | Download a backup of the signed-in user's applications |
| POST | `/api/applications/import` | Fetches a public job page and returns suggested details only |
| POST | `/api/applications` | Create |
| GET / PUT / DELETE | `/api/applications/:id` | Read, update, delete |
| POST | `/api/applications/:id/activity` | Add a private activity note to an application |
| PATCH | `/api/applications/:id/reminder-actions` | Snooze or complete an upcoming reminder |

All `/api/applications` routes need `Authorization: Bearer <token>`.

Follow-up dates, reminder dates, prep checklist items, contacts and document records are part of application create/update requests. Each application accepts up to 20 contacts, 20 document records and 20 prep tasks. Stage updates automatically append a timeline entry; application creation also adds an initial entry.

The JSON export preserves nested contacts, document records, checklists and activity. CSV includes those nested records as quoted JSON cells; formula-like text is escaped for spreadsheet safety. Exports are downloads only—there is no restore/import endpoint yet.

The job-link importer accepts only public HTTP(S) URLs, checks DNS-resolved addresses, revalidates every redirect, limits requests to 5 seconds and 1 MB, and never saves imported details automatically. Review suggestions and save them through the normal application form. Some sites block server-side requests; enter details manually if an import cannot be read.

### Design decisions

- **Ownership is enforced in the query** (`{ _id, user }`), so another user's id returns 404 rather than leaking existence.
- **Field whitelisting** on create/update prevents clients from setting `user` or other protected fields.
- **Search input is regex-escaped** so characters like `(` cannot break or abuse the query.
- **Login errors are generic** ("Incorrect email or password") so emails cannot be probed.
- **Password reset tokens are random, hashed at rest, single-use, and expire after one hour.** Reset requests return the same response for registered and unregistered addresses.
- **Job links must be http(s)**, which blocks `javascript:` URLs in rendered links.
- **Job-page redirects are revalidated** against the public-address rules before another request is made.
- **Document links are recorded, not fetched:** only HTTP(S) links are accepted and the app never downloads or uploads the linked file.
- **Exports are owner-scoped:** only the authenticated user's applications are included; CSV cells that could be interpreted as spreadsheet formulas are prefixed safely.
- **Job platform OAuth is not enabled:** LinkedIn's open OAuth permissions do not provide a member's application history. Other platform connections require an approved API with a documented application-history read scope; never enter a platform password into InternTrack.

The public-page importer uses Node.js built-ins. The bookmarklet adds no browser permissions or third-party dependencies. Gmail import and platform OAuth are not included.

These features add no npm dependencies or environment variables. Persistent local development reuses the already-installed `mongodb-memory-server` development dependency and explicitly uses MongoDB's WiredTiger storage engine.

## Setup

Requirements: Node.js 18+. The standard `npm run dev` command also needs a running MongoDB and a valid `MONGODB_URI`; `npm run dev:persistent` starts a local disk-backed development database for you.

```bash
# 1. Install everything
npm run install:all

# 2. Configure the server
cp server/.env.example server/.env
# edit server/.env: set JWT_SECRET to a long random string,
# MONGODB_URI if you are not using local MongoDB or want Atlas,
# and SMTP_HOST / SMTP_PORT / MAIL_FROM for password reset email
```

SMTP authentication is optional; if used, set both `SMTP_USER` and `SMTP_PASS`. Set `SMTP_SECURE=true` for implicit TLS (commonly port 465); port 587 defaults to STARTTLS. Keep these values in `server/.env` and never commit real credentials. Password reset requests are limited to five per IP every 15 minutes. Until SMTP is configured, password reset requests report that email delivery is unavailable.

For local development only, set `DEV_RESET_LINKS=true` in `server/.env` to print one-time reset links in the API terminal when SMTP is not configured. The link is never returned by the API, expires after one hour, and can only be used once. This option is ignored when `NODE_ENV=production`; use SMTP for real email delivery.

## Run

For a local development database that persists across restarts, use:

```bash
npm run dev:persistent
```

This starts the existing MongoDB development binary with its data files under `server/data/` (ignored by Git; this folder holds local account and application data). The first run may download a MongoDB binary. On a fresh database it creates the local demo login `demo@interntrack.dev` / `Demo@12345`; later restarts leave existing data unchanged. This demo account is for local development only. The files remain after the app stops. For production or a shared database, run MongoDB separately and set `MONGODB_URI` in `server/.env`.

To run against your own MongoDB instead:

```bash
npm run dev
```

- Web app: http://localhost:5173
- API: http://localhost:5000 (the Vite dev server proxies `/api` to it)

Run the pieces separately with `npm run dev --prefix server` and `npm run dev --prefix client`.

If MongoDB is not installed locally and you do not need data to persist, run the app with a throwaway in-memory database:

```bash
npm run dev:memory
```

The memory mode is cleared on restart. The safe-to-rerun `npm run seed --prefix server` creates the demo user and sample applications only when that demo user does not already exist; it does not overwrite existing data. It requires `MONGODB_URI` and should only be used with a local development database, never production.

## Tests

```bash
npm test
```

The tests start throwaway MongoDB instances (the first run may download a MongoDB binary), so no local database is needed. They cover registration and login, protected routes, CRUD, validation, search and filtering, metrics and reminders, data isolation, activity updates, contact/document records, owner-scoped JSON/CSV exports, and persistence across a database restart.

## Known limitations

- The JWT is kept in `localStorage`; an httpOnly cookie would be safer for production.
- No email verification or general auth-route rate limiting; password reset requests are limited to five per IP every 15 minutes.
- Browser alerts require permission and only appear while InternTrack is open; there is no background scheduler or email reminder service.
- The Connectors bookmarklet transfers only the page URL and title. Job platform OAuth and Gmail import are not available.
- Resume and cover-letter files are not uploaded or stored by InternTrack; only links and version/submission metadata are tracked. JSON/CSV exports are available, but restore/import is not.
- Pipeline rates describe current stage counts and should not be read as historical cohort conversion rates.
- The list is capped at 200 applications with no pagination.
- No file upload/storage; resume and cover-letter records point to files kept in your own storage.
- Frontend has no automated tests; the UI was checked manually.

## Screenshots


<img width="362" height="374" alt="Screenshot 2026-12-17 020149" src="https://github.com/user-attachments/assets/a010d2f3-3c80-4aa7-b32d-e7156fa09be9" />
<img width="522" height="506" alt="Screenshot 2026-12-18 165331" src="https://github.com/user-attachments/assets/706cdeed-61f8-44c3-a69f-3e0393e7b80f" />
<img width="266" height="468" alt="Screenshot 2026-12-18 165356" src="https://github.com/user-attachments/assets/928906f6-0731-436f-b398-3861cef27a47" />
<img width="524" height="497" alt="Screenshot 2026-12-18 170241" src="https://github.com/user-attachments/assets/a7a5294a-7dd8-48c7-87c4-219cfbe582ab" />
<img width="362" height="196" alt="Screenshot 2026-12-18 170957" src="https://github.com/user-attachments/assets/84f126df-aebb-4d61-9d37-4a244d2193a2" />
<img width="395" height="269" alt="Screenshot 2026-12-18 170944" src="https://github.com/user-attachments/assets/eea3f760-edb9-4a51-97a6-2566e0456d64" />

## AI development experience (Code0)

These examples summarize actual InternTrack requests and work from the Code0 chat. Test/build results below are the results reported during those sessions; email delivery and external job-site fetching were not verified where noted.

1. **Running and checking the app**
   - Asked Code0: Find the error, run the MERN app, check the website and core application-tracking flows, and add demo data.
   - Code0 produced: A temporary in-memory development mode, a demo seed, UI loading/error/empty states, and a responsive dashboard.
   - Checked in the session: Registration/login, application CRUD, filters/search/sort, form validation, refresh sign-in, and mobile layout; the reported API tests and production build passed.
   - Outcome: The app could be tested without a local MongoDB installation, but memory-mode data disappeared after shutdown. Persistent local storage is now available with `npm run dev:persistent`.
2. **Reducing job-entry work safely**
   - Asked Code0: Add job-link import and connectors without scraping logged-in pages or storing platform passwords.
   - Code0 produced: A public-page metadata importer with private-network/redirect checks, a review-before-save flow, and the bookmarklet on the Connectors page.
   - Checked in the session: Import parsing and blocked-private-URL tests; a live public-page fetch could not be verified because outbound access was unavailable.
   - Outcome: The bookmarklet reads only the current page URL/title; LinkedIn OAuth was not added because its standard permissions do not expose application history.
3. **Making password reset work**
   - Asked Code0: Add forgot-password/reset-password, then fix the reset link when SMTP and MongoDB were unavailable locally.
   - Code0 produced: Expiring, single-use, hashed reset tokens and an opt-in local development link printed only in the API terminal.
   - Checked in the session: Reset-token expiry/reuse, password change and login tests; client build passed. No real email was sent because SMTP was not configured.
   - Outcome: Local testing can use `DEV_RESET_LINKS=true`; production still requires configured SMTP and a persistent MongoDB account.
4. **Expanding the application tracker**
   - Asked Code0: Add a useful calendar, recommend practical features, then implement the recommendations—especially resume/cover-letter tracking and recruiter/referral contacts.
   - Code0 produced: Calendar dates, an upcoming reminder center, optional browser alerts while the app is open, contact and document-version records, pipeline metrics, and JSON/CSV downloads.
   - Checked in this session: API tests cover validation, per-user exports, reminder agenda and metrics; the client production build passed.
   - Outcome: Files stay in user-controlled storage and are tracked by link; alerts are not sent in the background. Platform OAuth remains unavailable without an approved API scope for application history.
5. **Making the code easier to maintain**
   - Asked Code0: Make the code more human-readable and less repetitive without weakening validation or security.
   - Code0 produced: A shared async controller error handler and small cleanup of redundant client code.
   - Checked in the session: Existing validation and SSRF protections were kept; the reported API tests and production build passed.
   - Outcome: Common async errors use one consistent middleware path, without adding dependencies.
