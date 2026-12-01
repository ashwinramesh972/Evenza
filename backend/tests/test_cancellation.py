from datetime import timedelta
from decimal import Decimal

import pytest

from app.extensions import db
from app.modules.approvals.models import HostFlag
from app.modules.events import cancellation as policy
from app.modules.events.models import Event
from app.modules.events.service import event_service
from app.modules.participants.models import Participant
from app.modules.participants.service import participant_service
from app.shared.models import utcnow
from tests.conftest import Person


@pytest.fixture
def live_event(app, host):
    def _make(starts_in=timedelta(days=10), capacity=10, is_paid=True, price="500.00", creator=None, **fields):
        owner = creator or host
        event = Event(creator_id=owner.id, creator_name=owner.name, title="Kathakali Evening", venue="Kalamandalam",
                      city="Thrissur", capacity=capacity, is_paid=is_paid, price=Decimal(price) if is_paid else None,
                      starts_at=utcnow() + starts_in, status="approved", **fields)
        db.session.add(event)
        db.session.commit()
        return event

    return _make


def sell(event, n):
    """n paid, confirmed tickets."""
    for i in range(n):
        db.session.add(Participant(event_id=event.id, user_id=Person().id, user_name=f"Buyer {i}",
                                   user_email=f"buyer{i}@example.com", status="confirmed", payment_ref=f"pi_{i}"))
    db.session.commit()


def cancel(client, person, event, **body):
    return client.post(f"/events/{event.id}/cancel", json=body, headers=person.headers)


# --- the fee tiers ---

@pytest.mark.parametrize("hours,percent", [(100, 0), (72.5, 0), (71, 50), (48.5, 50), (47, 75), (24.5, 75),
                                           (23, 100), (1, 100)])
def test_fee_tiers(hours, percent):
    assert policy.fee_percent(hours) == percent


def test_fee_is_percent_of_price_per_paid_ticket():
    assert policy.cancellation_fee(Decimal("500.00"), 4, 30) == (75, Decimal("1500.00"))
    assert policy.cancellation_fee(Decimal("500.00"), 0, 10) == (100, Decimal("0.00"))
    assert policy.cancellation_fee(None, 4, 10) == (100, Decimal("0.00"))


# --- cancelling through the API ---

def test_preview_shows_fee_before_cancelling(client, host, live_event):
    event = live_event(starts_in=timedelta(hours=30))
    sell(event, 3)
    res = client.get(f"/events/{event.id}/cancel-preview", headers=host.headers)
    data = res.json["data"]
    assert (data["fee_percent"], data["fee"], data["paid_seats"], data["attendees"]) == (75, "1125.00", 3, 3)
    assert db.session.get(Event, event.id).status == "approved"  # nothing changed


def test_late_cancel_charges_fee_and_refunds_attendees(app, client, host, live_event):
    event = live_event(starts_in=timedelta(hours=10))
    sell(event, 2)
    db.session.add(Participant(event_id=event.id, user_id=Person().id, user_name="Waiting", user_email="w@x.com",
                               status="waitlisted", waitlist_position=1))
    db.session.commit()

    res = cancel(client, host, event, reason="Lead performer is unwell")
    assert res.status_code == 200
    terms = res.json["data"]["cancellation"]
    assert (terms["fee_percent"], terms["fee"], terms["attendees_notified"]) == (100, "1000.00", 3)

    saved = db.session.get(Event, event.id)
    assert saved.status == "cancelled" and saved.cancellation_fee == Decimal("1000.00")
    assert saved.cancel_reason == "Lead performer is unwell"
    tickets = Participant.query.all()
    assert {t.status for t in tickets} == {"cancelled"}
    assert sorted(t.refund_due for t in tickets) == [False, True, True]  # waitlisted had nothing to refund
    refund_mails = [m for m in app.extensions["outbox"] if "full refund" in m["body"]]
    assert len(refund_mails) == 2


def test_early_cancel_has_no_fee(client, host, live_event):
    event = live_event(starts_in=timedelta(days=5))
    sell(event, 5)
    terms = cancel(client, host, event).json["data"]["cancellation"]
    assert (terms["fee_percent"], terms["fee"]) == (0, "0.00")
    assert db.session.get(Event, event.id).cancellation_fee is None


def test_free_event_has_no_fee(client, host, live_event):
    event = live_event(starts_in=timedelta(hours=5), is_paid=False)
    assert cancel(client, host, event).json["data"]["cancellation"]["fee"] == "0.00"


def test_admin_cancelling_doesnt_charge_the_host(client, admin, live_event):
    event = live_event(starts_in=timedelta(hours=5))
    sell(event, 2)
    terms = cancel(client, admin, event).json["data"]["cancellation"]
    assert terms["fee"] == "0.00" and terms["warning"] is None


# --- warning, then flag (no automatic ban) ---

def test_second_cancellation_warns_third_flags(client, host, admin, live_event):
    first = cancel(client, host, live_event()).json["data"]["cancellation"]
    assert first["warning"] is None and not first["flagged"]

    second = cancel(client, host, live_event()).json["data"]["cancellation"]
    assert "2nd cancellation" in second["warning"] and not second["flagged"]

    third = cancel(client, host, live_event()).json["data"]["cancellation"]
    assert "flagged" in third["warning"] and third["flagged"]

    flags = client.get("/admin/host-flags", headers=admin.headers).json["data"]
    assert flags["open"] == 1
    assert flags["flags"][0]["cancellations"] == 3

    # a 4th updates the same open flag instead of piling up new ones
    cancel(client, host, live_event())
    assert HostFlag.query.count() == 1 and HostFlag.query.one().cancellations == 4


def test_old_cancellations_dont_count(client, host, live_event):
    for _ in range(2):
        old = live_event()
        old.status, old.cancelled_at = "cancelled", utcnow() - timedelta(days=120)
    db.session.commit()
    terms = cancel(client, host, live_event()).json["data"]["cancellation"]
    assert terms["cancellations"] == 1 and terms["warning"] is None


def test_admin_resolves_a_flag(client, host, admin, live_event):
    for _ in range(3):
        cancel(client, host, live_event())
    flag_id = HostFlag.query.one().id
    res = client.post(f"/admin/host-flags/{flag_id}/resolve", json={"note": "Talked to the host, venue issues"},
                      headers=admin.headers)
    assert res.status_code == 200 and res.json["data"]["resolved_at"]
    assert client.get("/admin/host-flags", headers=admin.headers).json["data"]["open"] == 0
    assert client.post(f"/admin/host-flags/{flag_id}/resolve", json={"note": "again"},
                       headers=admin.headers).status_code == 409


def test_host_flags_are_admin_only(client, host):
    assert client.get("/admin/host-flags", headers=host.headers).status_code == 403


# --- scheduled jobs ---

def test_past_events_get_completed(app, live_event):
    finished = live_event(starts_in=timedelta(hours=-5))
    running = live_event(starts_in=timedelta(hours=-2), ends_at=utcnow() + timedelta(hours=1))
    upcoming = live_event()
    assert event_service.complete_past() == 1
    assert db.session.get(Event, finished.id).status == "completed"
    assert db.session.get(Event, running.id).status == "approved"
    assert db.session.get(Event, upcoming.id).status == "approved"


def test_release_job_with_nothing_to_do(app):
    assert participant_service.release_all_expired() == 0
