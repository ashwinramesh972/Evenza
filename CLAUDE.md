# Evenza

Event platform: React (Vite, JavaScript, MUI) + three Flask services + Postgres + Redis, run with docker compose.
Read `docs/architecture.md` before adding a feature.

## Layout

- `services/auth` — users, login, JWT. Must stay project-agnostic (reused in other projects).
- `services/payments` — Stripe. Also project-agnostic.
- `services/core` — everything Evenza-specific.
- `gateway/nginx.conf` — routes `/api/auth`, `/api/payments`, `/api/*`.
- `frontend/` — React app (added in step 2).

## Commands

```bash
docker compose up --build              # whole stack, gateway on :8080
cd services/<name> && pytest -q        # tests for one service
cd services/<name> && ruff check .     # lint
flask --app wsgi db migrate -m "..."   # new migration (then review it)
```

## Rules

- Backend layers: routes → controller → service → repository → model. Controllers never query the DB;
  services never touch `request`.
- Raise `ApiError` from services; don't add try/except in controllers.
- Validate request bodies with marshmallow schemas, not manual `data.get()` checks.
- One service never reads another's database. Cross-service = JWT claims or Redis Streams events.
- Every new endpoint gets at least one pytest test.
- No secrets in code. Add new env vars to `.env.example`.

## Git

- One branch per step: `feat/NN-short-name`, PR into `main`.
- Commit messages: short, lowercase, describe the change plainly ("add refresh token rotation").
