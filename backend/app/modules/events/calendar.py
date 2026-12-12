"""An .ics file for one event (RFC 5545) — works in Google Calendar, Outlook and Apple Calendar."""

from datetime import timedelta

from app.shared.models import as_utc, utcnow

DEFAULT_LENGTH = timedelta(hours=2)  # when the host didn't set an end time


def _stamp(dt):
    return as_utc(dt).strftime("%Y%m%dT%H%M%SZ")


def _escape(text):
    return (text or "").replace("\\", "\\\\").replace(";", "\\;").replace(",", "\\,").replace("\n", "\\n")


def _fold(line):
    """Lines longer than 75 octets are folded: CRLF + one space."""
    raw = line.encode("utf-8")
    if len(raw) <= 75:
        return line
    parts, start = [], 0
    while start < len(raw):
        size = 75 if start == 0 else 74
        chunk = raw[start:start + size]
        while True:  # don't cut a multi-byte character in half
            try:
                parts.append(chunk.decode("utf-8"))
                break
            except UnicodeDecodeError:
                chunk = chunk[:-1]
        start += len(chunk)
    return "\r\n ".join(parts)


def event_ics(event, app_url):
    ends = event.ends_at or (as_utc(event.starts_at) + DEFAULT_LENGTH)
    status = "CANCELLED" if event.status == "cancelled" else "CONFIRMED"
    lines = [
        "BEGIN:VCALENDAR",
        "VERSION:2.0",
        "PRODID:-//Evenza//Events//EN",
        "CALSCALE:GREGORIAN",
        "METHOD:PUBLISH",
        "BEGIN:VEVENT",
        f"UID:{event.id}@evenza",
        f"DTSTAMP:{_stamp(utcnow())}",
        f"DTSTART:{_stamp(event.starts_at)}",
        f"DTEND:{_stamp(ends)}",
        f"SUMMARY:{_escape(event.title)}",
        f"LOCATION:{_escape(f'{event.venue}, {event.city}')}",
        f"DESCRIPTION:{_escape((event.description or '')[:1000])}",
        f"URL:{app_url}/events/{event.id}",
        f"STATUS:{status}",
        "BEGIN:VALARM",
        "TRIGGER:-PT1H",
        "ACTION:DISPLAY",
        f"DESCRIPTION:{_escape(event.title)}",
        "END:VALARM",
        "END:VEVENT",
        "END:VCALENDAR",
    ]
    return "\r\n".join(_fold(line) for line in lines) + "\r\n"
