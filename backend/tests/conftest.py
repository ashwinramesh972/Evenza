import uuid
from datetime import timedelta
from decimal import Decimal

import jwt
import pytest
from cryptography.hazmat.primitives.asymmetric import rsa

from app import create_app
from app.extensions import db
from app.modules.events.models import Event
from app.shared.auth import StaticKeyVerifier
from app.shared.models import utcnow

PRIVATE_KEY = rsa.generate_private_key(public_exponent=65537, key_size=2048)


@pytest.fixture
def app():
    app = create_app("testing", extensions={"token_verifier": StaticKeyVerifier(PRIVATE_KEY.public_key())})
    with app.app_context():
        db.create_all()
        yield app
        db.session.remove()
        db.drop_all()


@pytest.fixture
def client(app):
    return app.test_client()


def make_token(roles=("creator",), user_id=None, name="Maya Nair", joined_days_ago=30, **overrides):
    now = utcnow()
    claims = {
        "sub": str(user_id or uuid.uuid4()),
        "email": "maya@example.com",
        "name": name,
        "roles": list(roles),
        "type": "access",
        "iss": "auth-service",
        "aud": "evenza",
        "iat": now,
        "exp": now + timedelta(minutes=15),
        "jti": uuid.uuid4().hex,
        "joined_at": int((now - timedelta(days=joined_days_ago)).timestamp()) if joined_days_ago is not None else None,
        **overrides,
    }
    return jwt.encode(claims, PRIVATE_KEY, algorithm="RS256")


def auth(token):
    return {"Authorization": f"Bearer {token}"}


class Person:
    """A user with a fixed id, so several requests act as the same person."""

    def __init__(self, roles=("creator",), joined_days_ago=30, name="Maya Nair"):
        self.id = uuid.uuid4()
        self.roles = roles
        self.joined_days_ago = joined_days_ago
        self.name = name

    @property
    def headers(self):
        return auth(make_token(self.roles, self.id, self.name, self.joined_days_ago))


@pytest.fixture
def host():
    return Person(("creator",), joined_days_ago=30)


@pytest.fixture
def new_host():
    return Person(("creator",), joined_days_ago=2, name="New Host")


@pytest.fixture
def admin():
    return Person(("admin",), name="Admin")


@pytest.fixture
def joiner():
    return Person(("joiner",), name="Fathima")


def event_body(**overrides):
    body = {
        "title": "Fort Kochi Jazz Night",
        "description": "Live jazz by the sea. Bring friends.",
        "type": "concert",
        "starts_at": (utcnow() + timedelta(days=10)).isoformat(),
        "venue": "Kashi Art Cafe",
        "city": "Kochi",
        "capacity": 80,
        "is_paid": True,
        "price": "499.00",
        "visibility": "public",
    }
    body.update(overrides)
    return body


@pytest.fixture
def make_history(app):
    """Adds past decided events for a host (for track record / reliability checks)."""

    def _make(person, approved=0, rejected=0, cancelled_days_ago=None):
        rows = []
        for status, n in (("approved", approved), ("rejected", rejected)):
            for i in range(n):
                rows.append(Event(creator_id=person.id, creator_name=person.name, title=f"Past {status} {i}",
                                  starts_at=utcnow() - timedelta(days=60 + i), venue="Hall", city="Kochi",
                                  capacity=20, status=status, decided_by="admin-id"))
        if cancelled_days_ago is not None:
            rows.append(Event(creator_id=person.id, creator_name=person.name, title="Cancelled meetup",
                              starts_at=utcnow() + timedelta(days=5), venue="Hall", city="Kochi", capacity=20,
                              status="cancelled", cancelled_at=utcnow() - timedelta(days=cancelled_days_ago)))
        db.session.add_all(rows)
        db.session.commit()

    return _make


# an event straight in the database (skips create/submit/approve)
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
