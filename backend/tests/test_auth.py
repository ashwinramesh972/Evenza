from tests.conftest import auth, event_body, make_token


def test_creating_an_event_needs_a_token(client):
    assert client.post("/events", json=event_body()).status_code == 401


def test_attendees_cannot_create_events(client, joiner):
    res = client.post("/events", json=event_body(), headers=joiner.headers)
    assert res.status_code == 403


def test_expired_token_rejected(client):
    from datetime import timedelta

    from app.shared.models import utcnow

    token = make_token(exp=utcnow() - timedelta(minutes=1), iat=utcnow() - timedelta(minutes=16))
    res = client.post("/events", json=event_body(), headers=auth(token))
    assert res.status_code == 401
    assert res.json["message"] == "Token has expired"


def test_token_for_another_app_rejected(client):
    res = client.post("/events", json=event_body(), headers=auth(make_token(aud="some-other-app")))
    assert res.status_code == 401


def test_refresh_style_token_rejected(client):
    res = client.post("/events", json=event_body(), headers=auth(make_token(type="refresh")))
    assert res.status_code == 401
