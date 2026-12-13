import uuid

from app import demo_seed
from app.extensions import db
from app.modules.events.models import Event, EventStatus
from app.modules.participants.models import Participant, TicketStatus
from app.modules.reviews.models import Review


def fake_auth(monkeypatch):
    """Stand-in for auth-service: one stable id per demo email."""
    ids, calls = {}, []

    def post(path, body, token=None, method="POST"):
        calls.append(path)
        uid = ids.setdefault(body["email"], str(uuid.uuid4()))
        name = body.get("full_name", body["email"])
        return 200, {"data": {"user": {"id": uid, "full_name": name, "created_at": None}}}

    monkeypatch.setattr(demo_seed, "_post", post)
    return calls


def test_seed_fills_every_kind_of_event_and_reset_removes_it(app, monkeypatch):
    calls = fake_auth(monkeypatch)
    with app.app_context():
        assert demo_seed.seed(lambda *_: None) is True
        statuses = {e.status for e in db.session.query(Event)}
        assert statuses >= {EventStatus.APPROVED, EventStatus.PENDING, EventStatus.DRAFT,
                            EventStatus.COMPLETED, EventStatus.CANCELLED}
        assert db.session.query(Participant).filter_by(status=TicketStatus.WAITLISTED).count() == 2
        assert db.session.query(Review).count() > 0

        assert not any("/ban" in c for c in calls)  # no admin account, so nobody is banned

        assert demo_seed.seed(lambda *_: None) is False  # second run doesn't duplicate

        demo_seed.reset(lambda *_: None)
        assert db.session.query(Event).count() == 0
        assert db.session.query(Participant).count() == 0
