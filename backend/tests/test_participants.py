from datetime import timedelta
from decimal import Decimal

import pytest

from app.extensions import db
from app.modules.events.models import Event
from app.modules.participants.models import Participant
from app.modules.participants.service import participant_service
from app.shared.models import utcnow
from tests.conftest import Person


@pytest.fixture
def make_event(app, host):
    def _make(capacity=2, is_paid=False, price=None, starts_in=timedelta(days=5), status="approved", **fields):
        event = Event(creator_id=host.id, creator_name=host.name, title="Backwater Sunset Walk", venue="Marine Drive",
                      city="Kochi", capacity=capacity, is_paid=is_paid, price=Decimal(price) if price else None,
                      starts_at=utcnow() + starts_in, status=status, **fields)
        db.session.add(event)
        db.session.commit()
        return event

    return _make


def guests(n):
    return [Person(("joiner",), name=f"Guest {i}") for i in range(n)]


def join(client, person, event):
    return client.post(f"/events/{event.id}/join", headers=person.headers)


def outbox(app):
    return app.extensions.get("outbox", [])


# --- joining ---

def test_join_free_event_confirms_and_emails(app, client, make_event, joiner):
    event = make_event()
    res = join(client, joiner, event)
    assert res.status_code == 201
    assert res.json["data"]["status"] == "confirmed"
    assert res.json["message"] == "You're going"
    assert outbox(app)[-1]["subject"] == "You're going to Backwater Sunset Walk"


def test_full_event_puts_people_on_the_waitlist_in_order(client, make_event):
    event = make_event(capacity=1)
    a, b, c = guests(3)
    assert join(client, a, event).json["data"]["status"] == "confirmed"
    second = join(client, b, event).json["data"]
    third = join(client, c, event).json["data"]
    assert (second["status"], second["waitlist_position"]) == ("waitlisted", 1)
    assert (third["status"], third["waitlist_position"]) == ("waitlisted", 2)


def test_cant_join_twice(client, make_event, joiner):
    event = make_event()
    join(client, joiner, event)
    res = join(client, joiner, event)
    assert res.status_code == 409


def test_host_cant_join_own_event(client, make_event, host):
    assert join(client, host, make_event()).status_code == 409


def test_cant_join_unapproved_or_started_events(client, make_event, joiner):
    assert join(client, joiner, make_event(status="pending")).status_code == 404
    started = make_event(starts_in=timedelta(hours=-1))
    assert join(client, joiner, started).status_code == 409


def test_join_needs_login(client, make_event):
    assert client.post(f"/events/{make_event().id}/join").status_code == 401


def test_private_event_can_be_joined_by_id(client, make_event, joiner):
    event = make_event(visibility="private", code="KOCHI7")
    assert join(client, joiner, event).status_code == 201


# --- leaving and promotion ---

def test_leaving_promotes_the_first_waitlisted_free(app, client, make_event):
    event = make_event(capacity=1)
    a, b, c = guests(3)
    join(client, a, event)
    join(client, b, event)
    join(client, c, event)

    res = client.post(f"/events/{event.id}/leave", json={"reason": "Can't make it"}, headers=a.headers)
    assert res.status_code == 200

    statuses = {p.user_name: p.status for p in Participant.query.all()}
    assert statuses == {"Guest 0": "cancelled", "Guest 1": "confirmed", "Guest 2": "waitlisted"}
    assert outbox(app)[-1]["subject"] == "A seat opened up at Backwater Sunset Walk"
    # c moved up the queue
    mine = client.get(f"/events/{event.id}/availability", headers=c.headers).json["data"]["my_ticket"]
    assert mine["waitlist_position"] == 1


def test_leaving_the_waitlist_doesnt_promote_anyone(client, make_event):
    event = make_event(capacity=1)
    a, b, c = guests(3)
    for p in (a, b, c):
        join(client, p, event)
    client.post(f"/events/{event.id}/leave", headers=b.headers)
    statuses = {p.user_name: p.status for p in Participant.query.all()}
    assert statuses == {"Guest 0": "confirmed", "Guest 1": "cancelled", "Guest 2": "waitlisted"}


def test_can_rejoin_after_leaving(client, make_event, joiner):
    event = make_event()
    join(client, joiner, event)
    client.post(f"/events/{event.id}/leave", headers=joiner.headers)
    assert join(client, joiner, event).status_code == 201


def test_leave_when_not_joined(client, make_event, joiner):
    assert client.post(f"/events/{make_event().id}/leave", headers=joiner.headers).status_code == 404


# --- paid events: held seats ---

def test_paid_event_holds_a_seat_for_checkout(app, client, make_event, joiner):
    event = make_event(is_paid=True, price="499.00")
    data = join(client, joiner, event).json["data"]
    assert data["status"] == "pending_payment"
    assert data["held_until"]
    assert outbox(app) == []  # no email until paid

    paid = client.post(f"/tickets/{data['id']}/pay", headers=joiner.headers)
    assert paid.json["data"]["status"] == "confirmed"
    assert outbox(app)[-1]["subject"] == "You're going to Backwater Sunset Walk"


def test_held_seats_count_towards_capacity(client, make_event):
    event = make_event(capacity=1, is_paid=True, price="200.00")
    a, b = guests(2)
    join(client, a, event)
    assert join(client, b, event).json["data"]["status"] == "waitlisted"


def test_promoted_guest_gets_24h_to_pay(app, client, make_event):
    event = make_event(capacity=1, is_paid=True, price="200.00")
    a, b = guests(2)
    ticket = join(client, a, event).json["data"]
    client.post(f"/tickets/{ticket['id']}/pay", headers=a.headers)
    join(client, b, event)

    client.post(f"/events/{event.id}/leave", headers=a.headers)
    promoted = Participant.query.filter_by(user_name="Guest 1").one()
    assert promoted.status == "pending_payment"
    hold = promoted.held_until.replace(tzinfo=None) - utcnow().replace(tzinfo=None)
    assert timedelta(hours=23, minutes=59) < hold <= timedelta(hours=24)
    assert "pay by" in outbox(app)[-1]["subject"]


def test_promotion_hold_never_runs_past_the_start(client, make_event):
    event = make_event(capacity=1, is_paid=True, price="200.00", starts_in=timedelta(hours=5))
    a, b = guests(2)
    ticket = join(client, a, event).json["data"]
    client.post(f"/tickets/{ticket['id']}/pay", headers=a.headers)
    join(client, b, event)
    client.post(f"/events/{event.id}/leave", headers=a.headers)
    promoted = Participant.query.filter_by(user_name="Guest 1").one()
    assert promoted.held_until.replace(tzinfo=None) == event.starts_at.replace(tzinfo=None)


def test_expired_hold_goes_to_the_next_person(app, client, make_event):
    event = make_event(capacity=1, is_paid=True, price="200.00")
    a, b = guests(2)
    join(client, a, event)
    join(client, b, event)
    held = Participant.query.filter_by(user_name="Guest 0").one()
    held.held_until = utcnow() - timedelta(minutes=1)
    db.session.commit()

    assert participant_service.release_all_expired() == 1
    statuses = {p.user_name: p.status for p in Participant.query.all()}
    assert statuses == {"Guest 0": "expired", "Guest 1": "pending_payment"}
    subjects = [m["subject"] for m in outbox(app)]
    assert "Your held seat at Backwater Sunset Walk was released" in subjects


def test_paying_after_the_hold_expired_is_refused(client, make_event, joiner):
    event = make_event(is_paid=True, price="200.00")
    ticket = join(client, joiner, event).json["data"]
    held = db.session.get(Participant, __import__("uuid").UUID(ticket["id"]))
    held.held_until = utcnow() - timedelta(minutes=1)
    db.session.commit()
    participant_service.release_all_expired()
    assert client.post(f"/tickets/{ticket['id']}/pay", headers=joiner.headers).status_code == 409


def test_mark_paid_is_idempotent(client, make_event, joiner):
    event = make_event(is_paid=True, price="200.00")
    ticket_id = join(client, joiner, event).json["data"]["id"]
    first = participant_service.mark_paid(ticket_id, "pi_123")
    again = participant_service.mark_paid(ticket_id, "pi_123")
    assert first.status == again.status == "confirmed"


def test_cant_pay_someone_elses_ticket(client, make_event, joiner):
    event = make_event(is_paid=True, price="200.00")
    ticket_id = join(client, joiner, event).json["data"]["id"]
    other = Person(("joiner",))
    assert client.post(f"/tickets/{ticket_id}/pay", headers=other.headers).status_code == 404


def test_fake_pay_is_off_unless_enabled(app, client, make_event, joiner):
    event = make_event(is_paid=True, price="200.00")
    ticket_id = join(client, joiner, event).json["data"]["id"]
    app.config["FAKE_PAYMENTS"] = False
    assert client.post(f"/tickets/{ticket_id}/pay", headers=joiner.headers).status_code == 404


# --- reading ---

def test_availability_and_my_ticket(client, make_event, joiner):
    event = make_event(capacity=3)
    res = client.get(f"/events/{event.id}/availability")
    assert res.json["data"] == {"availability": {"capacity": 3, "taken": 0, "left": 3, "waitlist": 0},
                                "my_ticket": None}
    join(client, joiner, event)
    data = client.get(f"/events/{event.id}/availability", headers=joiner.headers).json["data"]
    assert data["availability"]["left"] == 2
    assert data["my_ticket"]["status"] == "confirmed"


def test_host_sees_the_guest_list(client, make_event, host, joiner):
    event = make_event(capacity=1)
    join(client, joiner, event)
    join(client, Person(("joiner",), name="Arjun"), event)
    res = client.get(f"/events/{event.id}/participants", headers=host.headers)
    assert res.status_code == 200
    assert [g["status"] for g in res.json["data"]["guests"]] == ["confirmed", "waitlisted"]
    only_waitlist = client.get(f"/events/{event.id}/participants?status=waitlisted", headers=host.headers)
    assert [g["user_name"] for g in only_waitlist.json["data"]["guests"]] == ["Arjun"]


def test_guest_list_is_only_for_the_host(client, make_event, joiner):
    event = make_event()
    assert client.get(f"/events/{event.id}/participants", headers=joiner.headers).status_code == 404


def test_my_tickets(client, make_event, joiner):
    soon = make_event(starts_in=timedelta(days=1))
    later = make_event(starts_in=timedelta(days=9))
    join(client, joiner, later)
    join(client, joiner, soon)
    res = client.get("/me/tickets?when=upcoming", headers=joiner.headers)
    starts = [t["event"]["starts_at"] for t in res.json["data"]["tickets"]]
    assert starts == sorted(starts) and len(starts) == 2
    assert client.get("/me/tickets?when=past", headers=joiner.headers).json["data"]["tickets"] == []


def test_guest_event_page_says_whether_its_live(client, make_event, joiner):
    live = make_event(visibility="private", code="ABC234")
    data = client.get(f"/events/{live.id}", headers=joiner.headers).json["data"]
    assert data["status"] == "approved"
    assert "code" not in data  # only the host sees the code


def test_ticket_holders_can_open_a_cancelled_event(client, make_event, host, joiner):
    event = make_event()
    join(client, joiner, event)
    client.post(f"/events/{event.id}/cancel", json={"reason": "Rain"}, headers=host.headers)
    data = client.get(f"/events/{event.id}", headers=joiner.headers).json["data"]
    assert (data["status"], data["cancel_reason"]) == ("cancelled", "Rain")


def test_drafts_stay_hidden_from_guests(client, make_event, joiner):
    draft = make_event(status="draft")
    assert client.get(f"/events/{draft.id}", headers=joiner.headers).status_code == 404
