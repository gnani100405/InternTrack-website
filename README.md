# InternTrack

InternTrack is a full-stack MERN application for organizing internship and job applications. It brings application stages, dates, contacts, document versions, and follow-ups together in a private dashboard.

## What InternTrack does

- **Accounts and sign-in:** Register and log in with JWT authentication. Passwords are hashed before storage. Password reset uses single-use, expiring links delivered through configurable SMTP.
- **Application pipeline:** Create, edit, delete, search, sort, and filter applications by company, role, location, deadline, applied date, and stage.
- **Calendar and reminders:** View application dates, deadlines, interviews, and follow-ups. The reminder center supports snoozing and completion; optional browser notifications work only while the app is open.
- **Recruiter and referral contacts:** Keep contact names, relationship, organization, email, profile link, notes, and follow-up dates with an application.
- **Resume and cover-letter tracking:** Track resume, cover-letter, portfolio, and other document names, versions, links, and submission status. Files remain in storage you control; InternTrack does not upload them.
- **Interview preparation:** Store a checklist and a private activity timeline with each application.
- **Insights and backup:** Review current pipeline rates and download owner-scoped JSON or CSV backups.
- **Job-link connectors:** Import suggestions from a public job page, or use the bookmarklet to prefill a job title and URL for review before saving.
- **Responsive interface:** The dashboard includes loading, error, and empty states and is designed for phone through desktop sizes.

### Application stages

Applications can be tracked as **Wishlist**, **Applied**, **Assessment**, **Interview**, **Offer**, or **Rejected**. The pipeline bar shows stage counts and filters the list.

## Project history

This section records the work completed for InternTrack so far:

1. **Core tracker and sign-in:** Built the MERN application with registration, login, owner-scoped application CRUD, stage changes, search, sorting, filtering, validation, and deadline warnings.
2. **Local development and demo data:** Added in-memory development, a disk-backed local development option, and a safe-to-rerun demo seed. Persistent local data is stored under `server/data/`; it is not part of the repository.
3. **Password reset:** Added expiring, single-use reset tokens, SMTP email delivery, and a local-only option to print reset links in the API terminal when testing without email.
4. **Job connectors:** Added public-page metadata suggestions and a bookmarklet. Suggestions are reviewed in the Add form and are never saved automatically.
5. **Calendar and application follow-up:** Added a calendar, personal reminders, recruiter/referral contacts, document-version tracking, preparation checklists, activity timelines, pipeline metrics, and data exports.
6. **Reliability and usability:** Added API tests, server-side validation and ownership checks, UI loading/error/empty states, responsive styles, and shared async error handling.

Features that require third-party platform permissions have deliberately not been presented as available: InternTrack does not sign in to job platforms or Gmail on your behalf.

## AI-assisted development with Code0

Code0 was used as a coding assistant during the development of InternTrack. The work followed the requests made in the Code0 chat:

- **Build and troubleshoot the tracker:** Set up the MERN application, resolved reported sign-in and reset-link problems, added demo data and development modes, and checked core application tracking behavior.
- **Make job entry easier:** Added public job-page suggestions and a bookmarklet that pre-fills the job title and URL for the user to review. The requested LinkedIn, Naukri, and Gmail account integrations were not added because they require supported permissions and privacy-safe access.
- **Improve planning:** Added a calendar, personal reminders, recruiter/referral contacts, resume and cover-letter version records, interview preparation tasks, pipeline insights, and data exports.
- **Maintain the project:** Added validation and API tests, documented setup and limitations, and kept the README and code aligned with the delivered features.

The features are implemented in the repository; Code0 is not a runtime dependency. Server tests and the client production build passed in local checks. SMTP delivery and fetching live third-party job pages depend on external configuration and access and were not confirmed by those checks.

## Screenshots

![InternTrack screenshot 1](https://github.com/user-attachments/assets/a010d2f3-3c80-4aa7-b32d-e7156fa09be9)
![InternTrack screenshot 2](https://github.com/user-attachments/assets/706cdeed-61f8-44c3-a69f-3e0393e7b80f)
![InternTrack screenshot 3](https://github.com/user-attachments/assets/928906f6-0731-436f-b398-3861cef27a47)
![InternTrack screenshot 4](https://github.com/user-attachments/assets/a7a5294a-7dd8-48c7-87c4-219cfbe582ab)
![InternTrack screenshot 5](https://github.com/user-attachments/assets/84f126df-aebb-4d61-9d37-4a244d2193a2)
![InternTrack screenshot 6](https://github.com/user-attachments/assets/eea3f760-edb9-4a51-97a6-2566e0456d64)

## Technology

| Area | Technologies |
|---|---|
| Client | React 18, React Router, Vite |
| API | Node.js, Express |
| Database | MongoDB, Mongoose |
| Authentication | JSON Web Tokens, bcryptjs |
| Validation and protection | express-validator, Helmet, CORS, express-rate-limit |
| Password reset email | Nodemailer over configurable SMTP |
| Tests | Jest, Supertest, mongodb-memory-server |

## Repository layout

```text
interntrack/
  client/                  React application
    src/
      components/          Application form/list, calendar, reminders, insights
      pages/               Authentication, dashboard, connectors, password reset
  server/
    scripts/               Local development database helpers
    src/
      config/              Database connection
      controllers/         Authentication and application logic
      middleware/          Authentication, validation, error handling
      models/              User and application schemas
      routes/              API route definitions
      services/             Job-page import and password-reset email
    tests/                 API, reset-email, and persistence tests
```

API requests pass through route validation and authentication before reaching controllers and Mongoose. Application queries are scoped to the signed-in user.

## Requirements and installation

- Node.js 18 or newer
- npm
- MongoDB for standard development, or use the included local development modes

Install the root, server, and client dependencies:

```sh
npm run install:all
```

Copy the example server environment file and edit it. In PowerShell:

```powershell
Copy-Item server\.env.example server\.env
```

At minimum, set a private, long `JWT_SECRET`. For a separately managed MongoDB, configure `MONGODB_URI`. To send real password-reset email, configure the SMTP values described below. Keep real credentials in `server/.env`; never commit that file.

## Run locally

### Persistent local development

```sh
npm run dev:persistent
```

This starts the API and client and stores the local development database under `server/data/`. The first run may download a MongoDB development binary. On a new local database, a demo account is created if it does not already exist:

- Email: `demo@interntrack.dev`
- Password: `Demo@12345`

This demo account and database are for local development only. The data directory is ignored by Git and remains on the computer after stopping the app.

### Use an existing MongoDB

Set `MONGODB_URI` in `server/.env`, then run:

```sh
npm run dev
```

### Temporary in-memory database

```sh
npm run dev:memory
```

The in-memory database is discarded when the process stops. The app is also runnable in two terminals with `npm run dev --prefix server` and `npm run dev --prefix client`.

The client is served at `http://localhost:5173` and the API at `http://localhost:5000`. Vite proxies `/api` requests to the API.

### Seed a development database

```sh
npm run seed --prefix server
```

The seed command requires `MONGODB_URI`. It creates the demo user and sample applications only if the demo user does not already exist; it does not overwrite existing data. Use it only with a development database, never production.

## Configuration

The server reads configuration from `server/.env`:

| Variable | Purpose |
|---|---|
| `PORT` | API port; defaults to `5000` |
| `MONGODB_URI` | MongoDB connection string |
| `JWT_SECRET` | Secret used to sign authentication tokens |
| `JWT_EXPIRES_IN` | Token lifetime; example is `7d` |
| `CLIENT_ORIGIN` | Client origin allowed by CORS |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE` | SMTP server settings |
| `SMTP_USER`, `SMTP_PASS` | Optional SMTP credentials |
| `MAIL_FROM` | Sender address for reset email |
| `DEV_RESET_LINKS` | Local-only reset-link output when SMTP is unavailable; ignored in production |

SMTP authentication is optional. When using implicit TLS (commonly port 465), set `SMTP_SECURE=true`; port 587 commonly uses STARTTLS. Without SMTP, password-reset email is unavailable unless the local-only `DEV_RESET_LINKS=true` option is enabled. Reset links are never returned in API responses.

## API overview

All `/api/applications` endpoints require `Authorization: Bearer <token>`.

| Method | Path | Purpose |
|---|---|---|
| `POST` | `/api/auth/register` | Register an account |
| `POST` | `/api/auth/login` | Sign in |
| `GET` | `/api/auth/me` | Get the signed-in user |
| `POST` | `/api/auth/forgot-password` | Request a reset link |
| `POST` | `/api/auth/reset-password` | Set a password using a valid reset token |
| `GET` | `/api/applications` | List applications; supports `status`, `q`, and `sort` |
| `GET` | `/api/applications/stats` | Stage counts, pipeline metrics, deadlines, and 14-day agenda |
| `GET` | `/api/applications/export?format=json` | Download a JSON backup |
| `GET` | `/api/applications/export?format=csv` | Download a CSV export |
| `POST` | `/api/applications/import` | Suggest details from a public job-page URL |
| `POST` | `/api/applications` | Create an application |
| `GET`, `PUT`, `DELETE` | `/api/applications/:id` | Read, update, or delete an application |
| `POST` | `/api/applications/:id/activity` | Add an activity note |
| `PATCH` | `/api/applications/:id/reminder-actions` | Snooze or complete a reminder |

Contacts, documents, dates, preparation tasks, and application details are submitted with application create/update requests. An application accepts up to 20 contacts, 20 document records, and 20 preparation tasks.

## Data, privacy, and security

- Application data is stored in MongoDB, not only in the browser. The browser stores the sign-in token in `localStorage`.
- Application access is scoped to the authenticated owner. Create/update fields are whitelisted, and validation is enforced by the API.
- Passwords are hashed. Password-reset tokens are stored hashed, expire after one hour, and can be used once. Reset responses do not reveal whether an email address is registered.
- Password-reset requests are rate limited. The local reset-link output option must not be enabled in production.
- The public job-page importer accepts HTTP(S), blocks localhost/private addresses, rechecks redirect destinations, and limits requests to five seconds and one megabyte. It returns suggestions only; a person reviews and saves them.
- The bookmarklet reads the current page title and URL only. It does not read page contents, log in to job platforms, or require extra browser permissions.
- Document links point to files in storage the user controls. InternTrack does not fetch or upload the files.
- JSON and CSV exports include only the signed-in user's applications. CSV formula-like values are escaped. Exports are downloads; there is no restore endpoint.

## Connectors and known limitations

- Some public job sites block automated page requests. If import cannot read a page, enter the details manually.
- LinkedIn, Naukri, other job-platform OAuth connections, and Gmail import are **not implemented**. The app does not collect third-party passwords or scrape logged-in pages.
- Browser notifications require permission and only run while the app is open. There is no background scheduler or reminder email service.
- Pipeline rates describe current stage counts, not historical cohort conversion.
- The application list is capped at 200 items and does not have pagination.
- There are automated server tests; the client UI has been checked manually and has no automated test suite.

## Test and build

Run the server tests:

```sh
npm test
```

The tests use throwaway MongoDB instances through `mongodb-memory-server`; the first run may download a MongoDB binary. They cover authentication, protected routes, application CRUD and validation, search and filtering, metrics, reminders, contacts/documents, owner-scoped exports, password-reset email behavior, and local database persistence.

Build the client for production:

```sh
npm run build --prefix client
```

Latest checked locally: all 20 server tests passed and the client production build succeeded.

## AI-assisted development with Code0

Code0 was used as a coding assistant during the development of InternTrack. The work followed the requests made in the Code0 chat:

- **Build and troubleshoot the tracker:** Set up the MERN application, resolved reported sign-in and reset-link problems, added demo data and development modes, and checked core application tracking behavior.
- **Make job entry easier:** Added public job-page suggestions and a bookmarklet that pre-fills the job title and URL for the user to review. The requested LinkedIn, Naukri, and Gmail account integrations were not added because they require supported permissions and privacy-safe access.
- **Improve planning:** Added a calendar, personal reminders, recruiter/referral contacts, resume and cover-letter version records, interview preparation tasks, pipeline insights, and data exports.
- **Maintain the project:** Added validation and API tests, documented setup and limitations, and kept the README and code aligned with the delivered features.

The features are implemented in the repository; Code0 is not a runtime dependency. Server tests and the client production build passed in local checks. SMTP delivery and fetching live third-party job pages depend on external configuration and access and were not confirmed by those checks.

