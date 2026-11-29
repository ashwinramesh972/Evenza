from datetime import timedelta

from app.extensions import db
from app.modules.events.models import Event
from app.shared.models import utcnow
from tests.conftest import Person, event_body


def create(client, person, **overrides):
    res = client.post("/events", json=event_body(**overrides), headers=person.headers)
    assert res.status_code == 201, res.json
    return res.json["data"]


def test_host_creates_a_draft(client, host):
    data = create(client, host)
    assert data["status"] == "draft"
    assert data["price"] == "499.00"
    assert data["currency"] == "INR"
    assert data["creator_name"] == "Maya Nair"
    assert data["code"] is None


def test_private_event_gets_a_readable_code(client, host):
    data = create(client, host, visibility="private")
    code = data["code"]
    assert len(code) == 6 and code.isupper()
    assert not set(code) & set("01IO")


def test_free_event_drops_any_price(client, host):
    data = create(client, host, is_paid=False, price="100.00")
    assert data["price"] is None


def test_validation_errors(client, host):
    res = client.post("/events", json=event_body(title="", capacity=0, type="rave"), headers=host.headers)
    assert res.status_code == 422
    assert {"title", "capacity", "type"} <= res.json["data"].keys()


def test_paid_event_needs_a_price(client, host):
    res = client.post("/events", json=event_body(is_paid=True, price=None), headers=host.headers)
    assert res.status_code == 422
    assert "price" in res.json["data"]


def test_end_must_be_after_start(client, host):
    start = utcnow() + timedelta(days=3)
    res = client.post("/events", json=event_body(starts_at=start.isoformat(),
                                                  ends_at=(start - timedelta(hours=1)).isoformat()),
                      headers=host.headers)
    assert res.status_code == 422
    assert "ends_at" in res.json["data"]


def test_start_must_be_in_the_future(client, host):
    res = client.post("/events", json=event_body(starts_at=(utcnow() - timedelta(hours=1)).isoformat()),
                      headers=host.headers)
    assert res.status_code == 422
    assert "starts_at" in res.json["data"]


def test_edit_draft_and_merged_validation(client, host):
    data = create(client, host)
    res = client.patch(f"/events/{data['id']}", json={"title": "Jazz by the sea"}, headers=host.headers)
    assert res.status_code == 200
    assert res.json["data"]["title"] == "Jazz by the sea"

    # end time checked against the stored start time
    bad = (utcnow() + timedelta(days=1)).isoformat()
    res = client.patch(f"/events/{data['id']}", json={"ends_at": bad}, headers=host.headers)
    assert res.status_code == 422


def test_switching_to_private_adds_a_code_and_back_removes_it(client, host):
    data = create(client, host)
    res = client.patch(f"/events/{data['id']}", json={"visibility": "private"}, headers=host.headers)
    assert res.json["data"]["code"]
    res = client.patch(f"/events/{data['id']}", json={"visibility": "public"}, headers=host.headers)
    assert res.json["data"]["code"] is None


def test_other_hosts_cannot_touch_my_event(client, host):
    data = create(client, host)
    other = Person(("creator",))
    assert client.patch(f"/events/{data['id']}", json={"title": "Mine now"}, headers=other.headers).status_code == 404
    assert client.get(f"/events/{data['id']}", headers=other.headers).status_code == 404


def test_delete_only_drafts(client, host, make_history):
    data = create(client, host)
    assert client.delete(f"/events/{data['id']}", headers=host.headers).status_code == 200
    assert client.get(f"/events/{data['id']}", headers=host.headers).status_code == 404


def test_public_listing_shows_only_live_public_upcoming(client, host, app):
    live = create(client, host, title="Live public")
    create(client, host, title="Still a draft")
    private = create(client, host, title="Live private", visibility="private")
    for eid in (live["id"], private["id"]):
        db.session.get(Event, __import__("uuid").UUID(eid)).status = "approved"
    db.session.commit()

    res = client.get("/events")
    titles = [e["title"] for e in res.json["data"]["events"]]
    assert titles == ["Live public"]
    assert "code" not in res.json["data"]["events"][0]
    assert "status" not in res.json["data"]["events"][0]


def test_listing_filters(client, host):
    import uuid as _uuid

    a = create(client, host, title="Yoga basics", type="class", city="Kochi", is_paid=False)
    b = create(client, host, title="Rock night", type="concert", city="Trivandrum")
    for eid in (a["id"], b["id"]):
        db.session.get(Event, _uuid.UUID(eid)).status = "approved"
    db.session.commit()

    assert [e["title"] for e in client.get("/events?type=class").json["data"]["events"]] == ["Yoga basics"]
    assert [e["title"] for e in client.get("/events?city=trivandrum").json["data"]["events"]] == ["Rock night"]
    assert [e["title"] for e in client.get("/events?is_paid=false").json["data"]["events"]] == ["Yoga basics"]
    assert [e["title"] for e in client.get("/events?search=rock").json["data"]["events"]] == ["Rock night"]


def test_find_private_event_by_code(client, host):
    import uuid as _uuid

    data = create(client, host, visibility="private")
    assert client.get(f"/events/code/{data['code']}").status_code == 404  # not live yet
    db.session.get(Event, _uuid.UUID(data["id"])).status = "approved"
    db.session.commit()
    res = client.get(f"/events/code/{data['code'].lower()}")
    assert res.status_code == 200
    assert res.json["data"]["title"] == "Fort Kochi Jazz Night"


def test_my_events_and_summary(client, host):
    create(client, host, title="One")
    create(client, host, title="Two")
    create(client, Person(("creator",)), title="Someone else's")

    res = client.get("/me/events", headers=host.headers)
    assert sorted(e["title"] for e in res.json["data"]["events"]) == ["One", "Two"]
    assert res.json["data"]["pagination"]["total_records"] == 2

    summary = client.get("/me/events/summary", headers=host.headers).json["data"]
    assert summary["draft"] == 2 and summary["approved"] == 0


def test_bad_event_id_is_404(client, host):
    assert client.get("/events/not-a-uuid").status_code == 404
