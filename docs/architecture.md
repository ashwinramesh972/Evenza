# Architecture

## Services

| Service | Repo | Port | Owns | Database |
|---|---|---|---|---|
| **auth** | `auth-service` | 5001 | users, credentials, roles, refresh tokens, password reset | `auth_db` |
| **core** | `evenza/backend` | 5000 | events, participants, waitlist, chat, posts, reviews, admin | `core_db` |
| **payments** | `payment-service` | 5002 | Stripe customers, checkout sessions, subscriptions, refunds, webhooks | `payments_db` |

`auth-service` and `payment-service` are their own repos so they can be reused. A new project
clones them next to its own repo, builds them from its compose file and gives them its own
databases through env vars — the code doesn't change. Each project runs its own copy; there is no
single shared auth server.

Rules:

- A service never reads another service's database.
- `auth` and `payments` know nothing about events. They are meant to be reusable in other projects,
  so anything Evenza-specific (badges, event counts, user type) lives in `core`.
- Other services verify JWTs themselves using the auth service's **public key** — no call to auth
  on every request.
- `payments` tells `core` that something was paid by publishing an event on **Redis Streams**
  (`payment.succeeded`, `payment.refunded`, `subscription.updated`). Core consumes these.
  Stripe webhooks are the source of truth, and every webhook is stored by its Stripe event id so
  it's only processed once.

## Inside a service — feature first, then layer

```
app/
├── __init__.py          # create_app()
├── config.py
├── extensions.py        # db, migrate
├── shared/              # response envelope, ApiError, pagination parser, base model
└── modules/
    └── <feature>/
        ├── routes.py        # blueprint, URL → controller
        ├── controller.py    # HTTP only: read request, call service, return api_response
        ├── service.py       # business rules, transactions, raises ApiError
        ├── repository.py    # SQLAlchemy queries only
        ├── models.py
        └── schemas.py       # marshmallow: validate input (load), shape output (dump)
```

Test for "is this in the right layer": could I call this service from a Celery task with no
HTTP request? If not, HTTP leaked into it.

## Conventions

**Response envelope** — every endpoint:

```json
{ "status": "success" | "error", "message": "...", "data": {}, "code": 200 }
```

**Errors** — services `raise ApiError("message", code)`. One global handler turns it into the
envelope. Codes: 400 bad input, 401 not logged in, 403 not allowed, 404, 409 conflict,
422 validation, 500.

**URLs** — RESTful: `GET /events`, `POST /events`, `PATCH /events/<id>`, `DELETE /events/<id>`.
List endpoints take `?page=&per_page=&sort=&order=` plus filters.

**Database** — Postgres, `snake_case` everywhere, Alembic migrations (never edit an applied one).
Business tables get `created_at, updated_at, deleted_at` (soft delete).

**Auth tokens** — short-lived access token (15 min) sent as `Authorization: Bearer`. Refresh token
in an httpOnly cookie, rotated on each use, revoked tokens kept in Redis.

**Slow work** — emails, status updates and anything slow go through Celery, never inside a request.

## Frontend

React 19 + Vite + MUI, organised by feature to mirror the backend:

```
frontend/src/
├── main.jsx               providers: theme, react-query, router, auth
├── routes/AppRoutes.jsx   combines every module's routes with guards + layout
├── components/            app shell: AppLayout, RouteGuards, dialogs
├── context/               AuthProvider + useAuth()
├── services/api.js        axios instance, token handling, error helpers
├── shared/                reusable components and utils
└── modules/<feature>/     pages/, components/, services/, routes.jsx
```

- **Pages never call axios.** Each module has a service file that calls the API and maps
  `snake_case` into the camelCase shape the UI uses. If the API changes, one file changes.
- **Access token in memory only** (not localStorage). On reload, `/auth/refresh` uses the
  httpOnly cookie to get a new one.
- **401 → refresh once → replay.** Parallel requests that hit 401 share one refresh call.
  If the refresh fails, a "you've been logged out" dialog appears.
- **TanStack Query** for server data (caching, loading and error states).
- **Route guards**: `RequireAuth roles={[...]}` and `PublicOnly`. The backend enforces the
  same checks — guards are for UX.
- **Lazy-loaded pages** per module; MUI and other libraries in separate cached chunks.
- In dev, Vite proxies `/api` to the gateway so the browser sees a single origin.
