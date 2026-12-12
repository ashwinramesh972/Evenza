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

## Events and approvals (step 3)

Backend modules: `app/modules/events` (CRUD, listing, private codes, submit, cancel) and
`app/modules/approvals` (check engine, rules, admin decisions).

**Status flow:** `draft → (submit) → approved` if every enabled check passes and auto-approval is on,
otherwise `pending` → admin approves or rejects (with a reason). Rejected events can be edited and resubmitted.
Hosts can cancel pending or approved events before they start. Only drafts can be deleted.

**Auto-approval never rejects.** All checks run on every submit (strategy pattern, one class per rule in
`approvals/checks.py`): account age, track record, reliability, rating, standing, lead time, price limit,
capacity limit, content (links / phone numbers / blocked words), overlapping events. Results are stored as a
snapshot in `event_review_checks`, so a decision stays explainable after rules change. Admins can switch rules
off, change thresholds, turn auto-approval off entirely, and re-run checks.

| Method | Path | Who |
|---|---|---|
| GET | `/events?search=&type=&city=&is_paid=&from=&to=&page=&per_page=&sort=&order=` | anyone (live, public, upcoming) |
| GET | `/events/<id>` | anyone if live + public; host / admin always |
| GET | `/events/code/<code>` | anyone (private events by code) |
| POST | `/events` | hosts |
| PATCH / DELETE | `/events/<id>` | the host (drafts / rejected) |
| POST | `/events/<id>/submit`, `/events/<id>/cancel` | the host |
| GET | `/me/events`, `/me/events/summary` | hosts |
| GET | `/admin/events?status=pending` (+ counts), `/admin/events/<id>` | admin |
| POST | `/admin/events/<id>/approve`, `/reject` (reason), `/recheck` | admin |
| GET / PATCH | `/admin/approval-rules`, `/admin/approval-rules/<code>` | admin |
| PUT | `/admin/settings/auto-approval` | admin |

The backend verifies auth-service's RS256 tokens with the public key from its JWKS endpoint (cached), and
reads `sub`, `name`, `roles` and `joined_at` from the token. A logged-out token stays valid here until it
expires (15 min) — the blocklist lives in auth-service.

## Joining, waitlist and cancellations (step 4)

Backend module: `app/modules/participants` (one row per person per event — a seat, a held seat or a
waitlist spot). Background jobs: `app/jobs` (Celery worker + beat, same image as the backend).

**Ticket statuses:** `confirmed` · `pending_payment` (seat held until `held_until`) · `waitlisted` ·
`cancelled` · `expired` (didn't pay in time). A person has at most one active ticket per event; leaving and
joining again makes a new row so the history stays.

**The last seat.** Join, leave, payment and expiry all lock the event row first
(`SELECT … FOR UPDATE`), then count seats. Two people can't take the last seat, two people can't get the
same waitlist place, and a double-click can't create two tickets. `tests/test_concurrency.py` fires 20
parallel joins at a 1-seat event on Postgres; it fails if the lock is removed.

**Paid events.** Joining holds a seat for `CHECKOUT_HOLD_MINUTES` (10) while the person pays. Held seats
count towards capacity. Until payment-service checkout is connected (step 5), `POST /tickets/<id>/pay`
confirms straight away when `FAKE_PAYMENTS=true` (dev only). Step 5 calls `participant_service.mark_paid()`
from the `payment.succeeded` stream event — it's idempotent, so a repeated event is harmless.

**Waitlist promotion** happens in the same transaction as whatever freed the seat (a leave or an expired
hold). Free event → straight to `confirmed`. Paid event → `pending_payment` with **24 h to pay**
(`PROMOTION_HOLD_HOURS`), never past the start time. A beat job runs every minute, expires unpaid holds
and promotes the next person.

**Host cancels** (decided 1 Dec 2026): attendees always get a full refund (paid tickets are marked
`refund_due`; step 5 issues the refunds). If the host cancels a live paid event late, they pay a fee per
ticket already paid for: 50% of the price at 48–72 h before the start, 75% at 24–48 h, 100% under 24 h
(`events/cancellation.py`). No automatic ban: the 2nd cancellation in 90 days shows a warning, the 3rd
opens a **host flag** for an admin to review. An admin cancelling an event doesn't charge or flag the host.
`GET /events/<id>/cancel-preview` returns the fee and warning so the UI can show them before confirming.

**Emails** are queued after the commit and sent by the worker (Mailpit catches them locally): confirmed,
waitlisted, promoted, promoted-with-deadline, hold expired, event cancelled (with refund note).

| Method | Path | Who |
|---|---|---|
| POST | `/events/<id>/join` | any logged-in user (not the host) |
| POST | `/events/<id>/leave` (reason) | the ticket holder, before the start |
| GET | `/events/<id>/availability` | anyone — seats left, waitlist size, and your own ticket |
| GET | `/events/<id>/participants?status=` | the host / admin — guest list |
| GET | `/me/tickets?when=upcoming\|past\|all` | any logged-in user |
| POST | `/tickets/<id>/pay` | ticket holder, dev only (`FAKE_PAYMENTS`) |
| GET | `/events/<id>/cancel-preview` | the host / admin |
| POST | `/events/<id>/cancel` (reason) | the host / admin — returns the event and the fee / warning |
| GET | `/admin/host-flags?status=open\|resolved\|all` | admin |
| POST | `/admin/host-flags/<id>/resolve` (note) | admin |

`GET /events/<id>` now also opens private and cancelled events by id for guests (the id is only shared via
the code or a ticket), and includes `status` so the page knows whether joining is open.

## Tickets at the door, notifications, reminders (step 4b)

**QR tickets.** A confirmed ticket's QR code holds the ticket id signed with the backend's `SECRET_KEY`
(`itsdangerous`, salt `evenza-ticket-qr`) — it can't be made up or edited, and it never expires on its own:
what matters is the ticket's status when it's scanned. Only your own confirmed tickets include `qr_token`.

**Check-in** (`POST /events/<id>/check-in` with `{token}` from the scanner or `{ticket_id}` from the guest
list): host / admin only, open from `CHECK_IN_OPENS_HOURS` (3) before the start until the end (or 12 h after the
start). The ticket row is locked (`FOR UPDATE`), so the same QR scanned on two phones at once checks in once;
the other gets `already_checked_in` with the time (200, not an error — the person at the door needs the name and
time). Wrong event, cancelled / waitlisted / unpaid tickets and forged codes are refused with a clear message.
`GET /events/<id>/door` gives checked-in vs confirmed, the last 10 arrivals, and no-shows once the event is completed.

The scanner page (`/host/events/:id/check-in`) uses `qr-scanner` (BarcodeDetector where the browser has it, a
worker otherwise) and ignores the same code for 4 s so one ticket isn't sent twice. Phones only give the camera
to `https` or `localhost` pages.

**Notifications** (`app/modules/notifications`): written in the **same transaction** as the change they describe
(ticket confirmed, waitlisted, promoted, hold expired, event cancelled, reminders; event approved / rejected for
hosts), so they can't go missing or describe something that was rolled back. Emails are still queued after the
commit. The bell polls `/me/notifications/unread-count` every 30 s until realtime arrives in step 6.

| Method | Path | Who |
|---|---|---|
| GET | `/me/notifications?unread=true` (+ `unread` count) | logged-in user |
| GET | `/me/notifications/unread-count` | logged-in user |
| POST | `/me/notifications/<id>/read`, `/me/notifications/read-all` | logged-in user |
| POST | `/events/<id>/check-in` | host / admin |
| GET | `/events/<id>/door` | host / admin |
| GET | `/events/<id>/calendar.ics` | anyone who can see the event |

**Reminders**: a beat job every 5 minutes sends a reminder 24 h before and 1 h before to confirmed guests. The
sent time is stored on the ticket (`reminded_24h_at`, `reminded_1h_at`), so each goes once; someone who joins
3 hours before only gets the 1 h one. Times in emails and notifications are written in `APP_TIMEZONE`
(Asia/Kolkata).

**Calendar**: `calendar.ics` is a standard iCalendar file (escaped, folded at 75 bytes, a 1 h alarm, 2 h long when
there's no end time); the "Add to calendar" menu also builds a Google Calendar link in the browser.

## Profiles, reviews, community, appeals

**Profiles** (`app/modules/profiles`): Evenza keeps a bio and city per user; name and email stay in auth-service
(the name is copied from the token whenever the person opens their profile). `GET /users/<id>/profile` is the public
host page: bio, events hosted, rating, upcoming and past public events. It works for hosts who never opened their
profile (the name falls back to their latest event).

**Reviews** (`app/modules/reviews`): 1–5 stars + optional comment, one per person per event (unique constraint — two
tabs submitting at once get a clean 409). Who can review: a confirmed ticket, after the event ended, **checked in at the
door** — or, if the host never used check-in for that event, any confirmed guest. The response says why someone can't
review, so the page can show it. The host's average across all their events is on their profile, and feeds the
`rating` auto-approval check once they have **3 or more** reviews (one bad night shouldn't decide it). Authors edit and
delete their own; admins can delete any.

**Community** (`app/modules/community`): posts (500 chars, optionally about a public event), likes and comments
(250 chars). The feed is one query with like / comment counts and "liked by me" as correlated subqueries — no N+1.
Likes are safe to repeat (`PUT` / `DELETE`, the primary key is post + user). Deleting hides (`deleted_at`). Comment
delete: the commenter, the post's author, or an admin. Text only for now — images wait for storage.

**Ban appeals** live in **auth-service** (bans live there, and every project using auth-service gets them). A banned
user can't log in, so `POST /appeals` takes email + password + message. One open appeal at a time, 7 days after a
rejection. Admins: `GET /appeals`, `POST /appeals/<id>/accept` (unbans, emails) or `/reject`. In Evenza the login page
shows an **Appeal** button on the "banned" error, and admins get an **Appeals** inbox.

| Method | Path | Who |
|---|---|---|
| GET / PATCH | `/me/profile` | logged-in user |
| GET | `/users/<id>/profile` | anyone |
| GET / POST | `/events/<id>/reviews` | anyone / eligible attendee |
| PATCH / DELETE | `/reviews/<id>` | author (delete: admin too) |
| GET / POST | `/posts?event_id=&user_id=` | anyone / logged in |
| PATCH / DELETE | `/posts/<id>` | author (delete: admin too) |
| PUT / DELETE | `/posts/<id>/like` | logged in |
| GET / POST | `/posts/<id>/comments` | anyone / logged in |
| DELETE | `/comments/<id>` | commenter, post author, admin |
| POST | `/api/auth/appeals`, `/api/auth/appeals/status` | banned user (email + password) |
| GET, POST | `/api/auth/appeals`, `/api/auth/appeals/<id>/accept\|reject` | admin |
