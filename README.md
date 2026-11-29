# Evenza

Event management platform — create events, sell tickets, manage waitlists, chat with attendees.

This is a rebuild of my older [Django version](https://github.com/ashwinramesh972/EvenzA--Event-Management-Platform)
with a proper service-based backend.

**Stack:** React (Vite + MUI) · Flask · PostgreSQL · Redis · Docker · Nginx · Stripe

## Architecture

```
                 ┌──────────── nginx gateway :8080 ────────────┐
  React SPA ───▶ │ /api/auth/*      → auth service             │
                 │ /api/payments/*  → payments service         │
                 │ /api/*           → core service             │
                 └─────────────────────────────────────────────┘
   auth      — users, login, JWT (RS256), refresh tokens      → auth_db
   core      — events, participants, waitlist, chat, posts    → core_db
   payments  — Stripe checkout, subscriptions, webhooks       → payments_db
   redis     — token blocklist, cache, event bus, celery broker
   minio     — image storage (S3 compatible)
```

`auth` and `payments` are written to be project-agnostic so they can be reused in other projects.
More detail in [docs/architecture.md](docs/architecture.md).

## Running locally

```bash
cp .env.example .env
docker compose up --build
```

| URL | What |
|---|---|
| http://localhost:8080/api/auth/health | auth service |
| http://localhost:8080/api/health | core service |
| http://localhost:8080/api/payments/health | payments service |
| http://localhost:5050 | pgAdmin — browse the databases (server password = `POSTGRES_PASSWORD`) |
| http://localhost:9001 | MinIO console |

## Running a service without Docker

```bash
cd services/auth
python -m venv .venv && source .venv/bin/activate   # .venv\Scripts\activate on Windows
pip install -r requirements.txt -r requirements-dev.txt
pytest
```

## Roadmap

- [x] Project setup — compose, gateway, service skeletons, CI
- [ ] Auth service
- [ ] Frontend shell + login
- [ ] Events + admin approval
- [ ] Joining, waitlist, emails
- [ ] Payments service (Stripe)
- [ ] Realtime chat
- [ ] Community posts + reviews
- [ ] Admin analytics
- [ ] Tests, docs, deploy
- [ ] Event recommendations (pgvector)

## Credits

Designed and built by Ashwin P, pair-programming with [Claude](https://claude.ai) (Anthropic).
