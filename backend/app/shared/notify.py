"""Ticket emails. Always called *after* the database commit, and sent by a Celery worker,
so a slow mail server never slows down (or rolls back) a request."""

from flask import current_app

from app.shared.models import as_utc

TEMPLATES = {
    "confirmed": (
        "You're going to {title}",
        "Hi {name},\n\nYour place at {title} is confirmed.\n\n{when} · {venue}, {city}\n\nSee you there!",
    ),
    "waitlisted": (
        "You're on the waitlist for {title}",
        "Hi {name},\n\n{title} is full, so you're #{position} on the waitlist. If a seat opens up "
        "we'll move you in and email you.\n\n{when} · {venue}, {city}",
    ),
    "promoted": (
        "A seat opened up at {title}",
        "Hi {name},\n\nGood news — a seat opened up at {title} and it's yours.\n\n{when} · {venue}, {city}",
    ),
    "promoted_pay": (
        "A seat opened up at {title} — pay by {deadline}",
        "Hi {name},\n\nA seat opened up at {title}. We're holding it for you until {deadline}. "
        "Pay before then to confirm it, otherwise it goes to the next person on the waitlist.\n\n"
        "{when} · {venue}, {city}",
    ),
    "hold_expired": (
        "Your held seat at {title} was released",
        "Hi {name},\n\nWe held a seat at {title} for you, but payment didn't come through in time, "
        "so it went to the next person. You can join again if seats are still open.",
    ),
    "event_cancelled": (
        "{title} has been cancelled",
        "Hi {name},\n\nSorry — the host cancelled {title} ({when}).{refund}",
    ),
}


def _fmt(dt):
    return as_utc(dt).strftime("%a %d %b %Y, %H:%M UTC") if dt else ""


def ticket_email(kind, participant, event, **extra):
    if not participant.user_email:
        return
    subject, body = TEMPLATES[kind]
    ctx = {
        "name": participant.user_name.split(" ")[0] or "there",
        "title": event.title,
        "when": _fmt(event.starts_at),
        "venue": event.venue,
        "city": event.city,
        "deadline": _fmt(participant.held_until),
        "refund": "",
        **extra,
    }
    send_later(participant.user_email, subject.format(**ctx), body.format(**ctx))


def send_later(to, subject, body):
    from app.jobs.tasks import send_email

    try:
        send_email.delay(to, subject, body)
    except Exception:  # broker down: don't fail the request over an email
        current_app.logger.exception("couldn't queue email to %s", to)
