"""QR tickets and check-in at the door."""

from datetime import timedelta

from app.extensions import db
from app.modules.participants.models import Participant
from tests.conftest import Person


def ticket_for(client, person, event):
    return client.post(f"/events/{event.id}/join", headers=person.headers).json["data"]


def scan(client, who, event, **body):
    return client.post(f"/events/{event.id}/check-in", json=body, headers=who.headers)


def test_confirmed_ticket_has_a_qr_token(client, make_event, joiner):
    ticket = ticket_for(client, joiner, make_event())
    assert ticket["status"] == "confirmed" and len(ticket["qr_token"]) > 20


def test_waitlisted_and_held_tickets_have_no_qr(client, make_event, joiner):
    held = ticket_for(client, joiner, make_event(is_paid=True, price="300.00"))
    assert held["status"] == "pending_payment" and held["qr_token"] is None


def test_scan_checks_the_guest_in_and_a_second_scan_says_so(client, make_event, host, joiner):
    event = make_event(starts_in=timedelta(hours=1))
    token = ticket_for(client, joiner, event)["qr_token"]

    first = scan(client, host, event, token=token)
    assert first.status_code == 200
    assert first.json["data"]["result"] == "checked_in"
    assert first.json["message"] == f"Welcome, {joiner.name}"

    second = scan(client, host, event, token=token)
    assert second.status_code == 200
    assert second.json["data"]["result"] == "already_checked_in"
    assert second.json["data"]["guest"]["checked_in_at"] == first.json["data"]["guest"]["checked_in_at"]


def test_forged_or_edited_tokens_are_rejected(client, make_event, host, joiner):
    event = make_event(starts_in=timedelta(hours=1))
    token = ticket_for(client, joiner, event)["qr_token"]
    res = scan(client, host, event, token=token[:-3] + "abc")
    assert res.status_code == 400 and res.json["message"] == "That isn't an Evenza ticket"


def test_ticket_for_another_event_is_rejected(client, make_event, host, joiner):
    tonight = make_event(starts_in=timedelta(hours=1))
    other = make_event(starts_in=timedelta(hours=1))
    token = ticket_for(client, joiner, other)["qr_token"]
    assert scan(client, host, tonight, token=token).status_code == 409


def test_cancelled_ticket_cant_check_in(client, make_event, host, joiner):
    event = make_event(starts_in=timedelta(hours=2))
    ticket = ticket_for(client, joiner, event)
    client.post(f"/events/{event.id}/leave", headers=joiner.headers)
    res = scan(client, host, event, token=ticket["qr_token"])
    assert res.status_code == 409 and "cancelled" in res.json["message"]


def test_check_in_only_opens_3_hours_before(client, make_event, host, joiner):
    event = make_event(starts_in=timedelta(hours=5))
    token = ticket_for(client, joiner, event)["qr_token"]
    res = scan(client, host, event, token=token)
    assert res.status_code == 409 and "3 hours before" in res.json["message"]


def test_only_the_host_can_scan(client, make_event, joiner):
    event = make_event(starts_in=timedelta(hours=1))
    token = ticket_for(client, joiner, event)["qr_token"]
    assert scan(client, Person(("joiner",)), event, token=token).status_code == 404


def test_manual_check_in_from_the_guest_list(client, make_event, host, joiner):
    event = make_event(starts_in=timedelta(hours=1))
    ticket = ticket_for(client, joiner, event)
    res = scan(client, host, event, ticket_id=ticket["id"])
    assert res.json["data"]["result"] == "checked_in"
    guests = client.get(f"/events/{event.id}/participants", headers=host.headers).json["data"]["guests"]
    assert guests[0]["checked_in_at"]


def test_check_in_needs_a_token_or_ticket(client, make_event, host):
    assert scan(client, host, make_event(starts_in=timedelta(hours=1))).status_code == 422


def test_door_summary_and_no_shows(client, make_event, host):
    event = make_event(capacity=3, starts_in=timedelta(hours=1))
    people = [Person(("joiner",), name=f"Guest {i}") for i in range(3)]
    tickets = [ticket_for(client, p, event) for p in people]
    scan(client, host, event, token=tickets[0]["qr_token"])

    door = client.get(f"/events/{event.id}/door", headers=host.headers).json["data"]
    assert door["summary"] == {"confirmed": 3, "checked_in": 1, "not_arrived": 2, "no_shows": None, "started": False}
    assert [g["user_name"] for g in door["recent"]] == ["Guest 0"]

    event.status = "completed"
    db.session.commit()
    assert client.get(f"/events/{event.id}/door", headers=host.headers).json["data"]["summary"]["no_shows"] == 2


def test_parallel_scans_check_in_once(app, make_event, host, joiner):
    """Same QR scanned on two phones at once: one wins, the other is told it's already in."""
    import threading

    if db.engine.dialect.name != "postgresql":
        import pytest
        pytest.skip("row locks need Postgres")
    event = make_event(starts_in=timedelta(hours=1))
    token = ticket_for(app.test_client(), joiner, event)["qr_token"]
    barrier, results = threading.Barrier(4), []

    def go():
        client = app.test_client()
        barrier.wait()
        results.append(scan(client, host, event, token=token).json["data"]["result"])

    threads = [threading.Thread(target=go) for _ in range(4)]
    [t.start() for t in threads]
    [t.join() for t in threads]
    assert sorted(results) == ["already_checked_in"] * 3 + ["checked_in"]
    db.session.expire_all()
    assert Participant.query.one().checked_in_at
