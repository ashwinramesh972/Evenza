"""Ticket emails. Always called *after* the database commit, and sent by a Celery worker,
so a slow mail server never slows down (or rolls back) a request."""

from zoneinfo import ZoneInfo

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
    "reminder_24h": (
        "Tomorrow: {title}",
        "Hi {name},\n\nA reminder that {title} is tomorrow.\n\n{when} · {venue}, {city}\n\n"
        "Your ticket (with the QR code for the door) is here: {ticket_url}",
    ),
    "reminder_1h": (
        "Starting in an hour: {title}",
        "Hi {name},\n\n{title} starts in about an hour at {venue}, {city}.\n\n"
        "Have your QR code ready at the door: {ticket_url}",
    ),
}

# the bell: (title, body) — short versions of the emails
IN_APP = {
    "confirmed": ("You're going to {title}", "{when} · {venue}"),
    "waitlisted": ("You're on the waitlist for {title}", "You're #{position} in line."),
    "promoted": ("A seat opened up at {title}", "It's yours — you're going."),
    "promoted_pay": ("A seat opened up at {title}", "Pay by {deadline} to keep it."),
    "hold_expired": ("Your held seat at {title} was released", "Payment didn't come through in time."),
    "event_cancelled": ("{title} was cancelled", "The host cancelled it.{refund}"),
    "reminder_24h": ("Tomorrow: {title}", "{when} · {venue}"),
    "reminder_1h": ("Starting in an hour: {title}", "Have your QR code ready at the door."),
}


def _fmt(dt):
    """Sat 12 Dec 2026, 11:12 AM IST — in the app's timezone (India first), not UTC."""
    if not dt:
        return ""
    local = as_utc(dt).astimezone(ZoneInfo(current_app.config["APP_TIMEZONE"]))
    hour = local.hour % 12 or 12
    return f"{local:%a} {local.day} {local:%b %Y}, {hour}:{local:%M %p %Z}"


def _context(participant, event, extra):
    return {
        "name": participant.user_name.split(" ")[0] or "there",
        "title": event.title,
        "when": _fmt(event.starts_at),
        "venue": event.venue,
        "city": event.city,
        "deadline": _fmt(participant.held_until),
        "refund": "",
        "ticket_url": f"{current_app.config['APP_URL']}/events/{event.id}",
        **extra,
    }


def ticket_email(kind, participant, event, **extra):
    """Queues the email — call after the commit."""
    if not participant.user_email:
        return
    subject, body = TEMPLATES[kind]
    ctx = _context(participant, event, extra)
    send_later(participant.user_email, subject.format(**ctx), body.format(**ctx))


def ticket_notice(kind, participant, event, **extra):
    """Adds the bell notification to the current transaction — call before the commit."""
    from app.modules.notifications.service import notification_service

    title, body = IN_APP[kind]
    ctx = _context(participant, event, extra)
    link = "/tickets" if kind == "event_cancelled" else f"/events/{event.id}"
    notification_service.add(participant.user_id, f"ticket.{kind}", title.format(**ctx),
                             body.format(**ctx).strip(), link)


def send_later(to, subject, body):
    from app.jobs.tasks import send_email

    try:
        send_email.delay(to, subject, body)
    except Exception:  # broker down: don't fail the request over an email
        current_app.logger.exception("couldn't queue email to %s", to)
