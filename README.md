# Evenza

Event management platform — create events, sell tickets, manage waitlists, chat with attendees.

This is a rebuild of my older [Django version](https://github.com/ashwinramesh972/EvenzA--Event-Management-Platform)
with a service-based backend.

**Stack:** React (Vite + MUI) · Flask · PostgreSQL · Redis · Docker · Nginx · Stripe

## Architecture

Evenza is built from three services. Auth and payments are separate repos so I can reuse them
in other projects — each project runs its own copy against its own database.

| Service | Repo | Port | Database |
|---|---|---|---|
| Evenza backend — events, participants, waitlist, chat, posts | this repo (`backend/`) | 5000 | `core_db` |
| Auth — users, login, JWT | [auth-service](https://github.com/ashwinramesh972/auth-service) | 5001 | `auth_db` |
| Payments — Stripe checkout, subscriptions, webhooks | [payment-service](https://github.com/ashwinramesh972/payment-service) | 5002 | `payments_db` |

```
                 ┌──────────── nginx gateway :8080 ────────────┐
  React SPA ───▶ │ /api/auth/*      → auth-service      :5001  │
                 │ /api/payments/*  → payment-service   :5002  │
                 │ /api/*           → evenza backend    :5000  │
                 └─────────────────────────────────────────────┘
          postgres · redis (tokens, events, celery)
```

More detail in [docs/architecture.md](docs/architecture.md).

## Running locally

Clone the three repos side by side:

```bash
git clone https://github.com/ashwinramesh972/Evenza.git evenza
git clone https://github.com/ashwinramesh972/auth-service.git
git clone https://github.com/ashwinramesh972/payment-service.git

cd evenza
cp .env.example .env        # Windows: copy .env.example .env
docker compose up --build
```

| URL | What |
|---|---|
| http://localhost:5173 | **the app** (React dev server) |
| http://localhost:8080 | gateway (what the frontend calls) — set `GATEWAY_PORT` in `.env` if 8080 is taken |
| http://localhost:5000/health | evenza backend |
| http://localhost:5001/health | auth service |
| http://localhost:5002/health | payment service |
| http://localhost:5050 | Adminer — browse the databases (System: PostgreSQL, Server: `postgres`, user/password from `.env`) |
| http://localhost:8025 | Mailpit — every email the backend sends (ticket confirmations, waitlist, cancellations) |

`worker` and `beat` run the backend's Celery jobs: sending emails, releasing seats that weren't paid for
in time (every minute), reminder emails 24 h and 1 h before events (every 5 minutes) and marking
finished events completed (every 15 minutes).

**Scanning tickets on a phone:** browsers only allow the camera on `https` or `localhost`, so a phone
opening `http://<laptop-ip>:5173` can't scan. Either tunnel it over https (for example
`ngrok http 5173`) or check guests in by name from the guest list.

Create an admin account:

```bash
docker compose exec auth flask --app wsgi create-admin
```

**Demo data** — so the app isn't empty: 14 people, 16 events around Kerala (live, paid, private, full
with a waitlist, in review, a draft, finished with reviews, cancelled), tickets, check-ins, posts and
notifications.

```bash
docker compose exec backend flask --app wsgi seed-demo           # add it (safe to run twice)
docker compose exec backend flask --app wsgi seed-demo --reset   # remove it again
```

Every demo account is `<name>@demo.evenza.dev` with password `Evenza@2026` — hosts `maya`, `rahul`,
`anjali`, `joseph`; attendees `neha`, `arjun`, `sara`, `vivek`, `fathima`, `kiran`, `divya`, `aditya`,
`meera`, `rohan`. The admin queue has two events waiting, so create an admin (above) to see it.

Evenza roles: `joiner` (attends events), `creator` (hosts events), `admin`. Premium is a paid plan
handled by payments, not a role.

## Frontend without Docker

```bash
cd frontend
npm install
npm run dev        # http://localhost:5173, proxies /api to the gateway on :8080
npm test           # vitest
npm run lint
```

Feature folders mirror the backend: `src/modules/<feature>/{pages,components,services,routes.jsx}`.
Pages never call axios directly — each module's service file calls the API and maps
`snake_case` responses into the shape the UI uses.

## Backend without Docker

```bash
cd backend
python -m venv .venv && source .venv/bin/activate   # .venv\Scripts\activate on Windows
pip install -r requirements.txt -r requirements-dev.txt
pytest                                     # SQLite, fast

# the last-seat race test needs Postgres (row locks); CI runs this too
TEST_DATABASE_URL=postgresql+psycopg://evenza:evenza@localhost:5432/core_test pytest

celery -A make_celery worker --loglevel=info   # background jobs (needs Redis)
celery -A make_celery beat --loglevel=info     # the schedule
```

## Roadmap

- [x] Project setup — compose, gateway, service skeletons, CI
- [x] Auth service — register/login, RS256 JWT + JWKS, refresh rotation, roles, admin, password reset
- [x] Frontend shell — login/register/reset, auto token refresh, dashboards per role, profile, admin users
- [x] Events + admin approval — CRUD, private codes, auto-approval checks with a report, admin queue
- [x] Joining, waitlist, emails — race-safe seats, held seats for paid events, waitlist promotion, cancellation fees, Celery
- [x] QR tickets + door check-in, in-app notifications, reminders + calendar export
- [ ] Payments service (Stripe)
- [x] Profiles, reviews, community feed, ban appeals (appeals live in auth-service)
- [ ] Realtime chat
- [ ] Admin analytics
- [ ] Tests, docs, deploy
- [ ] Event recommendations (pgvector)

## Credits

Designed and built by Ashwin P, pair-programming with [Claude](https://claude.ai) (Anthropic).
