from datetime import UTC, timedelta

from app.extensions import db
from app.modules.notifications.models import Notification
from app.modules.participants.models import Participant
from app.modules.participants.service import participant_service
from app.shared.models import utcnow
from tests.conftest import Person


def bell(client, person, **params):
    return client.get("/me/notifications", query_string=params, headers=person.headers).json["data"]


def test_joining_rings_the_bell(client, make_event, joiner):
    event = make_event()
    client.post(f"/events/{event.id}/join", headers=joiner.headers)
    data = bell(client, joiner)
    assert data["unread"] == 1
    note = data["notifications"][0]
    assert (note["type"], note["title"], note["link"]) == (
        "ticket.confirmed", "You're going to Backwater Sunset Walk", f"/events/{event.id}")


def test_promotion_and_cancellation_notify_the_right_people(client, make_event, host):
    event = make_event(capacity=1)
    a, b = Person(("joiner",)), Person(("joiner",))
    client.post(f"/events/{event.id}/join", headers=a.headers)
    client.post(f"/events/{event.id}/join", headers=b.headers)
    client.post(f"/events/{event.id}/leave", headers=a.headers)
    assert bell(client, b)["notifications"][0]["type"] == "ticket.promoted"

    client.post(f"/events/{event.id}/cancel", headers=host.headers)
    latest = bell(client, b)["notifications"][0]
    assert latest["type"] == "ticket.event_cancelled" and latest["link"] == "/tickets"
    assert bell(client, a)["notifications"][0]["type"] == "ticket.confirmed"  # a had already left


def test_host_hears_about_approval_and_rejection(client, admin, host, make_event):
    pending = make_event(status="pending")
    client.post(f"/admin/events/{pending.id}/approve", headers=admin.headers)
    other = make_event(status="pending")
    client.post(f"/admin/events/{other.id}/reject", json={"reason": "Please add the venue address"},
                headers=admin.headers)
    notes = bell(client, host)["notifications"]
    assert [n["type"] for n in notes] == ["event.rejected", "event.approved"]
    assert notes[0]["body"] == "Please add the venue address"


def test_unread_count_mark_one_and_mark_all(client, make_event, joiner):
    for _ in range(3):
        client.post(f"/events/{make_event().id}/join", headers=joiner.headers)
    count = lambda: client.get("/me/notifications/unread-count", headers=joiner.headers).json["data"]["unread"]  # noqa: E731
    assert count() == 3

    first = bell(client, joiner)["notifications"][0]["id"]
    client.post(f"/me/notifications/{first}/read", headers=joiner.headers)
    assert count() == 2
    assert len(bell(client, joiner, unread="true")["notifications"]) == 2

    client.post("/me/notifications/read-all", headers=joiner.headers)
    assert count() == 0


def test_cant_read_someone_elses_notification(client, make_event, joiner):
    client.post(f"/events/{make_event().id}/join", headers=joiner.headers)
    note_id = Notification.query.one().id
    other = Person(("joiner",))
    assert client.post(f"/me/notifications/{note_id}/read", headers=other.headers).status_code == 404


def test_notifications_need_login(client):
    assert client.get("/me/notifications").status_code == 401


# --- reminders ---

def test_reminders_24h_then_1h_once_each(app, client, make_event, joiner):
    event = make_event(starts_in=timedelta(hours=20))
    client.post(f"/events/{event.id}/join", headers=joiner.headers)

    assert participant_service.send_reminders() == 1
    assert participant_service.send_reminders() == 0  # not twice
    assert app.extensions["outbox"][-1]["subject"] == "Tomorrow: Backwater Sunset Walk"

    event.starts_at = utcnow() + timedelta(minutes=50)
    db.session.commit()
    assert participant_service.send_reminders() == 1
    assert app.extensions["outbox"][-1]["subject"] == "Starting in an hour: Backwater Sunset Walk"
    assert participant_service.send_reminders() == 0
    assert bell(client, joiner)["notifications"][0]["type"] == "ticket.reminder_1h"


def test_late_joiner_only_gets_the_1h_reminder(client, make_event, joiner):
    event = make_event(starts_in=timedelta(minutes=40))
    client.post(f"/events/{event.id}/join", headers=joiner.headers)
    assert participant_service.send_reminders() == 1
    ticket = Participant.query.one()
    assert ticket.reminded_1h_at and ticket.reminded_24h_at  # 24 h one marked as skipped
    assert participant_service.send_reminders() == 0


def test_no_reminders_for_waitlist_or_far_away_events(client, make_event):
    full = make_event(capacity=1, starts_in=timedelta(hours=10))
    far = make_event(starts_in=timedelta(days=3))
    a, b = Person(("joiner",)), Person(("joiner",))
    client.post(f"/events/{full.id}/join", headers=a.headers)
    client.post(f"/events/{full.id}/join", headers=b.headers)  # waitlisted
    client.post(f"/events/{far.id}/join", headers=b.headers)
    assert participant_service.send_reminders() == 1  # only a's confirmed ticket


# --- calendar ---

def test_calendar_file(client, make_event):
    event = make_event(description="Bring water, a hat\nand good shoes; we walk 4 km")
    res = client.get(f"/events/{event.id}/calendar.ics")
    assert res.status_code == 200
    assert res.mimetype == "text/calendar"
    assert 'filename="backwater-sunset-walk.ics"' in res.headers["Content-Disposition"]
    body = res.get_data(as_text=True)
    assert body.startswith("BEGIN:VCALENDAR\r\n") and body.endswith("END:VCALENDAR\r\n")
    assert f"UID:{event.id}@evenza" in body
    assert "LOCATION:Marine Drive\\, Kochi" in body
    assert "Bring water\\, a hat\\nand good shoes\\; we walk 4 km" in body
    assert all(len(line.encode()) <= 75 for line in body.split("\r\n"))


def test_calendar_for_hidden_event_is_404(client, make_event):
    assert client.get(f"/events/{make_event(status='draft').id}/calendar.ics").status_code == 404


def test_times_in_messages_are_in_ist(app):
    from datetime import datetime

    from app.shared.notify import _fmt
    assert _fmt(datetime(2026, 12, 1, 13, 30, tzinfo=UTC)) == "Tue 1 Dec 2026, 7:00 PM IST"
