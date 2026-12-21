# Resume Reviewer

Scan a resume against an ATS-style rubric, match it to a job description, then generate a cover letter and interview questions. Accounts, history, scan comparison and PDF reports are included.


## Screenshots

Screenshots use the built-in practice AI and sample data, so the scores are examples.

| Scores and keyword scan | Compare two scans |
|---|---|
| ![Scores, breakdown and keyword scan](docs/results.png) | ![Side-by-side comparison of two scans](docs/compare-scans.png) |

| Interview prep | On a phone |
|---|---|
| ![Interview questions with tips and category filter](docs/interview-prep.png) | ![Mobile layout](docs/mobile.png) |

## Tech stack

- **Frontend:** React 18, Vite, Axios, plain CSS
- **Backend:** Node.js, Express, SQLite (better-sqlite3), JWT, bcrypt, Multer, PDFKit
- **AI:** any OpenAI-compatible API (OpenAI, Google Gemini and others) through the official OpenAI SDK
- **Quality:** Node's built-in test runner (39 tests), a Playwright browser test (29 checks), GitHub Actions CI, Docker

## Features

- **Resume scan** from a PDF, Word (.docx) file or pasted text
- **ATS score** built from five category scores (keywords, impact, structure, formatting, grammar) and combined with fixed weights on the server, so the same inputs combine the same way
- **Job match** score, matched keywords and gap keywords when you add a job description
- **Before / after bullet rewrites**, grammar fixes, missing skills, recommended projects
- **Cover letter** in three tones, with copy and download
- **Interview prep**: 15 questions (technical, behavioral, situational) with tips and a category filter
- **History** with a score trend, per-scan deltas, side-by-side **comparison** of two scans, and delete
- **PDF report** of any scan
- **Accounts**: email verification, password reset by email, change password, data export (JSON), delete account

## Easiest way on Windows

Double-click **start.bat**. The first time it installs what it needs, creates `server\.env` in practice mode (no OpenAI key needed), opens the three windows and your browser. Double-click **stop.bat** to stop everything. Put a real key in `server\.env` (and delete the `OPENAI_BASE_URL` line) to switch to real AI.

## Quick start (development)

Requires Node 20 or newer.

```bash
# 1. API
cd server
cp .env.example .env        # then set JWT_SECRET and OPENAI_API_KEY
npm install
npm run dev                 # http://localhost:5000

# 2. Website (second terminal)
cd client
npm install
npm run dev                 # http://localhost:5173
```

No API key yet? Run the free practice AI to try the whole app (scores come from a simple keyword check, not real AI):

```bash
cd server
npm run mock-ai                                   # terminal A
OPENAI_API_KEY=mock OPENAI_BASE_URL=http://localhost:5999/v1 JWT_SECRET=dev npm start   # terminal B
```

Without SMTP settings, verification and reset emails are printed in the server console.

## Run with Docker

```bash
cp server/.env.example server/.env     # fill in JWT_SECRET (32+ chars) and OPENAI_API_KEY
docker compose up --build              # http://localhost:5000
```

One container serves the API and the built website. Data lives in the `resume-data` volume. (The Docker setup is written but has not yet been tested on a real host.)

## Tests

```bash
cd server && npm test      # 39 tests: auth, reset flow, uploads, scoring, history, reports, migration, database location
cd client && npm run build
```

Tests use a fake AI, so they are free and need no key. GitHub Actions runs them, plus `npm audit`, on every push.

### Browser test (clicks through the whole app)

```bash
cd client && npm install && npm run build     # once
cd ../e2e && npm install && npm run setup     # once: downloads a test browser
npm test                                      # 27 checks, about 1 minute
```

It starts the practice AI and the real server on spare ports (5150 and 5199), then signs up, scans a weak and a strong resume, generates a cover letter and interview questions, compares scans, resets a password and checks a phone-sized screen. It does not touch your own data. If a check fails it saves `e2e/failure.png`.

## Where your data is stored

By default in `server/data/app.db`. If the project sits inside a cloud-synced folder (OneDrive, Dropbox, Google Drive, iCloud), the app stores the database in a local folder instead (on Windows: `%LOCALAPPDATA%\ResumeReviewer`) and copies any existing database there once, because sync tools can lock or stall a database that is constantly being written. Set `DB_PATH` to choose your own location.

## Configuration

See `server/.env.example`. Important ones:

| Variable | Purpose |
|---|---|
| `JWT_SECRET` | Required. 32+ characters in production. |
| `OPENAI_API_KEY` | Required in production. The server still boots without it in development and reports a clear error on scan. |
| `OPENAI_MODEL` | Defaults to `gpt-4o-mini`. |
| `SCANS_PER_DAY` | Per-user daily cap to protect your API bill (default 30). |
| `CLIENT_URL` | Public URL, used in email links. |
| `SMTP_*` | Email delivery. |
| `DB_PATH` | Database file location (see above). |
| `TRUST_PROXY` | Set to `1` behind a reverse proxy so rate limits see real IPs. |

## Security notes

- Passwords hashed with bcrypt; login timing does not reveal whether an email exists
- Rate limits on auth (per IP) and AI routes (per user), plus a daily scan cap
- Uploaded files are kept in memory only and checked by their real content, not the browser-reported type
- Resume text is sent to the AI as clearly delimited untrusted data to resist prompt injection
- Helmet security headers and a Content Security Policy; CORS closed by default
- Changing or resetting a password signs out every other session
- The login token is stored in `localStorage`. That is simple and works with the CSP above, but an httpOnly cookie would be the next hardening step if you add third-party scripts.

## Known limits

- Scanned (image-only) PDFs cannot be read. The app tells the user to paste the text instead; there is no OCR.
- Scores are AI estimates, not the output of any real employer ATS. The app says so.
- Resumes and results are stored in plain text in SQLite. Use disk encryption and backups in production.

## Using a different AI provider

The AI layer uses the OpenAI SDK, so any OpenAI-compatible service works by changing three settings in `server/.env`: `OPENAI_API_KEY`, `OPENAI_BASE_URL` and `OPENAI_MODEL`. For example, Google Gemini's OpenAI-compatible endpoint is `https://generativelanguage.googleapis.com/v1beta/openai/`.

## Layout

```
server/   Express API (routes, middleware, lib, tests, SQLite)
client/   React + Vite app
e2e/      Browser test (Playwright)
Dockerfile, docker-compose.yml, .github/workflows/ci.yml
```

## License

MIT. See [LICENSE](LICENSE).
