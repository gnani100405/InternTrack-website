# InternTrack

A full-stack MERN app for tracking internship and job applications. Each application moves through a pipeline (Wishlist, Applied, Assessment, Interview, Offer, Rejected), and the pipeline bar at the top of the dashboard doubles as a filter.

## The problem

While applying to many roles, deadlines, links and interview stages end up scattered across emails, tabs and notes. InternTrack keeps them in one private, searchable place and surfaces what is due soon.

## Features

- Sign up and sign in with JWT authentication; passwords are hashed with bcrypt
- Request a one-time password reset link by email
- Add, edit and delete applications (company, role, stage, location, job link, applied date, deadline, notes)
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
      components/            PipelineBar, ApplicationRow, ApplicationForm
```

Request flow: route, then validation chain, then `validate` middleware, then controller, then Mongoose. `asyncHandler` forwards controller errors to one central handler so every failure has the same JSON shape (`{ message, errors? }`).

### API

| Method | Path | Purpose |
|---|---|---|
| POST | `/api/auth/register` | Create an account, returns token + user |
| POST | `/api/auth/login` | Sign in, returns token + user |
| POST | `/api/auth/forgot-password` | Request a one-time password reset email |
| POST | `/api/auth/reset-password` | Set a new password with a valid reset token |
| GET | `/api/auth/me` | Current user from token |
| GET | `/api/applications?status=&q=&sort=` | List own applications |
| GET | `/api/applications/stats` | Counts per stage + deadlines due in 7 days |
| POST | `/api/applications/import` | Fetches a public job page and returns suggested details only |
| POST | `/api/applications` | Create |
| GET / PUT / DELETE | `/api/applications/:id` | Read, update, delete |

All `/api/applications` routes need `Authorization: Bearer <token>`.

The job-link importer accepts only public HTTP(S) URLs, checks DNS-resolved addresses, revalidates every redirect, limits requests to 5 seconds and 1 MB, and never saves imported details automatically. Review suggestions and save them through the normal application form. Some sites block server-side requests; enter details manually if an import cannot be read.

### Design decisions

- **Ownership is enforced in the query** (`{ _id, user }`), so another user's id returns 404 rather than leaking existence.
- **Field whitelisting** on create/update prevents clients from setting `user` or other protected fields.
- **Search input is regex-escaped** so characters like `(` cannot break or abuse the query.
- **Login errors are generic** ("Incorrect email or password") so emails cannot be probed.
- **Password reset tokens are random, hashed at rest, single-use, and expire after one hour.** Reset requests return the same response for registered and unregistered addresses.
- **Job links must be http(s)**, which blocks `javascript:` URLs in rendered links.
- **Job-page redirects are revalidated** against the public-address rules before another request is made.

The importer uses Node.js built-ins only; it adds no dependencies or environment variables. The bookmarklet and Gmail import are not included in this stage.

## Setup

Requirements: Node.js 18+, and MongoDB running locally or a MongoDB Atlas connection string.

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

## Run

```bash
npm run dev
```

- Web app: http://localhost:5173
- API: http://localhost:5000 (the Vite dev server proxies `/api` to it)

Run the pieces separately with `npm run dev --prefix server` and `npm run dev --prefix client`.

If MongoDB is not installed locally, run the app with a throwaway in-memory database:

```bash
npm run dev:memory
```

## Tests

```bash
npm test
```

The tests start a throwaway in-memory MongoDB (the first run downloads a MongoDB binary), so no local database is needed. They cover registration and login, protected routes, full CRUD, validation errors, search and filtering, stats, and data isolation between users.

## Known limitations

- The JWT is kept in `localStorage`; an httpOnly cookie would be safer for production.
- No email verification or general auth-route rate limiting; password reset requests are limited to five per IP every 15 minutes.
- The list is capped at 200 applications with no pagination.
- No file attachments (for example resumes or cover letters).
- Frontend has no automated tests; the UI was checked manually.

## Screenshots

_Add 2-3 screenshots here: sign-in, dashboard with the pipeline bar, and the add/edit dialog._

## AI development experience (Code0)

> Fill this section in yourself, using only what you actually did. The assessment asks for 3-5 real tasks, and you will be asked to explain them.

For each task, write: **what you asked Code0**, **what it produced**, **what you checked or changed yourself**, and **the outcome**.

1. **Task:** _e.g. generating the Mongoose schema for applications_
   - Asked Code0: _..._
   - Verified myself: _..._
   - Outcome: _..._
2. **Task:** _..._
3. **Task:** _..._
