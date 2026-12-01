"""The last-seat race. Needs Postgres (SQLite has no row locks):

    TEST_DATABASE_URL=postgresql+psycopg://evenza:evenza@localhost:5432/core_test pytest -q
"""

import threading
from datetime import timedelta

import pytest

from app.extensions import db
from app.modules.events.models import Event
from app.modules.participants.models import Participant
from app.shared.models import utcnow
from tests.conftest import Person

PEOPLE = 20


@pytest.fixture
def needs_postgres(app):
    if db.engine.dialect.name != "postgresql":
        pytest.skip("row locks need Postgres — set TEST_DATABASE_URL")


def run_at_once(app, people, path):
    barrier = threading.Barrier(len(people))
    codes = []

    def attempt(person):
        client = app.test_client()
        barrier.wait()  # everyone fires at the same moment
        codes.append(client.post(path, headers=person.headers).status_code)

    threads = [threading.Thread(target=attempt, args=(p,)) for p in people]
    for t in threads:
        t.start()
    for t in threads:
        t.join()
    return codes


@pytest.mark.parametrize("is_paid", [False, True])
def test_only_one_person_gets_the_last_seat(app, host, needs_postgres, is_paid):
    event = Event(creator_id=host.id, creator_name=host.name, title="Last seat", venue="Hall", city="Kochi",
                  capacity=1, is_paid=is_paid, price=100 if is_paid else None,
                  starts_at=utcnow() + timedelta(days=3), status="approved")
    db.session.add(event)
    db.session.commit()

    people = [Person(("joiner",), name=f"P{i}") for i in range(PEOPLE)]
    codes = run_at_once(app, people, f"/events/{event.id}/join")

    db.session.expire_all()
    statuses = [p.status for p in Participant.query.filter_by(event_id=event.id)]
    assert codes == [201] * PEOPLE
    assert len([s for s in statuses if s in ("confirmed", "pending_payment")]) == 1
    assert statuses.count("waitlisted") == PEOPLE - 1
    positions = sorted(p.waitlist_position for p in Participant.query.filter_by(status="waitlisted"))
    assert positions == list(range(1, PEOPLE))  # no two people share a place in the queue


def test_same_person_double_clicking_gets_one_ticket(app, host, needs_postgres):
    event = Event(creator_id=host.id, creator_name=host.name, title="Double click", venue="Hall", city="Kochi",
                  capacity=10, starts_at=utcnow() + timedelta(days=3), status="approved")
    db.session.add(event)
    db.session.commit()

    me = Person(("joiner",))
    codes = run_at_once(app, [me] * 5, f"/events/{event.id}/join")
    assert sorted(codes) == [201, 409, 409, 409, 409]
    assert Participant.query.filter_by(event_id=event.id).count() == 1
