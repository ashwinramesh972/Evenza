from datetime import timedelta

import pytest

from app.extensions import db
from app.modules.approvals.service import approval_service
from app.modules.participants.models import Participant
from app.shared.models import utcnow
from tests.conftest import Person

# --- profiles ---

def test_my_profile_is_created_on_first_visit_and_editable(client, joiner):
    res = client.get("/me/profile", headers=joiner.headers)
    assert res.status_code == 200
    assert res.json["data"]["display_name"] == joiner.name and res.json["data"]["bio"] is None

    res = client.patch("/me/profile", json={"bio": "  Jazz and sea food.  ", "city": "Kochi"}, headers=joiner.headers)
    assert (res.json["data"]["bio"], res.json["data"]["city"]) == ("Jazz and sea food.", "Kochi")
    cleared = client.patch("/me/profile", json={"bio": ""}, headers=joiner.headers).json["data"]
    assert cleared["bio"] is None and cleared["city"] == "Kochi"


def test_profile_validation(client, joiner):
    assert client.patch("/me/profile", json={"bio": "x" * 301}, headers=joiner.headers).status_code == 422


def test_public_host_page(client, host, make_event):
    client.patch("/me/profile", json={"bio": "I run jazz nights", "city": "Kochi"}, headers=host.headers)
    make_event(starts_in=timedelta(days=3))
    make_event(starts_in=timedelta(days=-3), status="completed")
    make_event(status="draft")  # not counted, not shown
    make_event(visibility="private", code="PRIV23")  # counted, not shown

    data = client.get(f"/users/{host.id}/profile").json["data"]
    assert (data["display_name"], data["bio"], data["events_hosted"]) == (host.name, "I run jazz nights", 3)
    assert len(data["upcoming"]) == 1 and len(data["past"]) == 1
    assert data["rating"] == {"average": None, "count": 0}


def test_host_page_works_without_a_profile_row(client, host, make_event):
    make_event()
    assert client.get(f"/users/{host.id}/profile").json["data"]["display_name"] == host.name


def test_unknown_profile_is_404(client):
    assert client.get(f"/users/{Person().id}/profile").status_code == 404


# --- reviews ---

@pytest.fixture
def finished(make_event):
    """A completed event with tickets for the given people (checked in or not)."""
    def _make(*people, checked_in=True, status="completed"):
        event = make_event(starts_in=timedelta(days=-2), status=status)
        for p in people:
            db.session.add(Participant(event_id=event.id, user_id=p.id, user_name=p.name, status="confirmed",
                                       checked_in_at=utcnow() - timedelta(days=2) if checked_in else None))
        db.session.commit()
        return event
    return _make


def review(client, person, event, rating=5, comment="Great night"):
    return client.post(f"/events/{event.id}/reviews", json={"rating": rating, "comment": comment},
                       headers=person.headers)


def test_attendee_reviews_once_and_summary_updates(client, joiner, finished):
    event = finished(joiner)
    assert review(client, joiner, event).status_code == 201
    again = review(client, joiner, event)
    assert again.status_code == 409 and again.json["message"] == "You've already reviewed this event"

    data = client.get(f"/events/{event.id}/reviews", headers=joiner.headers).json["data"]
    assert data["summary"] == {"average": 5.0, "count": 1, "distribution": {"1": 0, "2": 0, "3": 0, "4": 0, "5": 1}}
    assert data["my_review"]["comment"] == "Great night" and data["cannot_review"] is None


def test_who_cant_review(client, joiner, make_event, finished):
    outsider = Person(("joiner",))
    event = finished(joiner)
    assert review(client, outsider, event).json["message"] == "Only people who went can review"

    upcoming = make_event()
    res = review(client, joiner, upcoming)
    assert res.status_code == 403 and res.json["message"] == "Reviews open after the event"


def test_check_in_is_required_when_the_host_used_it(client, finished):
    went, skipped = Person(("joiner",)), Person(("joiner",))
    event = finished(went)
    db.session.add(Participant(event_id=event.id, user_id=skipped.id, user_name="No show", status="confirmed"))
    db.session.commit()
    assert review(client, went, event).status_code == 201
    assert "checked in" in review(client, skipped, event).json["message"]


def test_without_check_ins_any_confirmed_guest_can_review(client, joiner, finished):
    event = finished(joiner, checked_in=False)
    assert review(client, joiner, event).status_code == 201


def test_rating_validation(client, joiner, finished):
    event = finished(joiner)
    assert review(client, joiner, event, rating=6).status_code == 422
    assert review(client, joiner, event, rating=0).status_code == 422


def test_edit_and_delete_own_review_admin_can_delete_any(client, joiner, admin, finished):
    event = finished(joiner)
    rid = review(client, joiner, event, rating=3).json["data"]["id"]
    other = Person(("joiner",))
    assert client.patch(f"/reviews/{rid}", json={"rating": 1}, headers=other.headers).status_code == 404
    assert client.patch(f"/reviews/{rid}", json={"rating": 4}, headers=joiner.headers).json["data"]["rating"] == 4
    assert client.delete(f"/reviews/{rid}", headers=admin.headers).status_code == 200
    assert client.get(f"/events/{event.id}/reviews").json["data"]["summary"]["count"] == 0


def test_host_rating_on_profile_and_in_auto_approval(client, host, finished, make_event):
    people = [Person(("joiner",)) for _ in range(3)]
    event = finished(*people)
    for p, stars in zip(people, (5, 4, 3), strict=True):
        review(client, p, event, rating=stars)

    assert client.get(f"/users/{host.id}/profile").json["data"]["rating"] == {"average": 4.0, "count": 3}
    new_event = make_event(status="draft")
    assert approval_service.build_context(new_event).average_rating == 4.0


def test_host_rating_ignored_below_3_reviews(client, finished, make_event, joiner):
    review(client, joiner, finished(joiner), rating=1)
    assert approval_service.build_context(make_event(status="draft")).average_rating is None
