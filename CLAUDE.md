# Evenza

Event platform: React (Vite, JavaScript, MUI) + Flask backend + Postgres + Redis, run with docker compose.
Auth and payments are separate reusable repos (`../auth-service`, `../payment-service`).
Read `docs/architecture.md` before adding a feature and `docs/design.md` before building any UI.

## Layout

- `backend/` — the Evenza Flask service (events, participants, chat, posts, admin). Port 5000.
- `../auth-service` — users, login, JWT. Port 5001. Must stay project-agnostic.
- `../payment-service` — Stripe. Port 5002. Must stay project-agnostic.
- `gateway/nginx.conf` — routes `/api/auth`, `/api/payments`, `/api/*` on :8080.
- `frontend/` — React app (Vite, JavaScript, MUI). Port 5173 in dev.

Evenza-specific logic never goes into auth-service or payment-service — it goes in `backend/`.

## Commands

```bash
docker compose up --build              # whole stack (needs the sibling repos cloned)
cd backend && pytest -q                # tests
cd backend && ruff check .             # lint
flask --app wsgi db migrate -m "..."   # new migration (then review it)
cd frontend && npm run dev             # frontend on :5173
cd frontend && npm test && npm run lint
```

## Rules

- Backend layers: routes → controller → service → repository → model. Controllers never query the DB;
  services never touch `request`.
- Raise `ApiError` from services; don't add try/except in controllers.
- Validate request bodies with marshmallow schemas, not manual `data.get()` checks.
- One service never reads another's database. Cross-service = JWT claims or Redis Streams events.
- Every new endpoint gets at least one pytest test.
- Frontend: pages never call axios directly — go through `modules/<feature>/services/`.
  Use the shared UI kit in `src/shared/components/ui/` (SectionCard, StatCard, StatusPill, DataTable…) and
  theme tokens (`ev.*` palette, light + dark) — no hardcoded colours in pages.
  Server data via TanStack Query. Copy is sentence case and says what happens ("Save changes").
- No secrets in code. Add new env vars to `.env.example`.

## Git

- One branch per step: `feat/NN-short-name`, PR into `main`. A step that touches auth or payments
  gets a branch with the same name in that repo too.
- Commit messages: short, lowercase, describe the change plainly ("add refresh token rotation").
