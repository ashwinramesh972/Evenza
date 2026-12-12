from app.modules.community.models import PostLike
from tests.conftest import Person


def post(client, person, body="Anyone going to the jazz night?", **extra):
    return client.post("/posts", json={"body": body, **extra}, headers=person.headers)


def test_post_and_feed(client, joiner):
    res = post(client, joiner)
    assert res.status_code == 201
    assert res.json["data"] | {"id": None, "created_at": None, "user_id": None} == {
        "id": None, "user_id": None, "user_name": joiner.name, "body": "Anyone going to the jazz night?",
        "event": None, "created_at": None, "edited_at": None, "likes": 0, "comments": 0, "liked": False}
    feed = client.get("/posts").json["data"]["posts"]
    assert [p["body"] for p in feed] == ["Anyone going to the jazz night?"]


def test_post_validation(client, joiner):
    assert post(client, joiner, body="   ").status_code == 422
    assert post(client, joiner, body="x" * 501).status_code == 422
    assert client.post("/posts", json={"body": "hi"}).status_code == 401


def test_tagging_events(client, joiner, make_event):
    live = make_event()
    res = post(client, joiner, event_id=str(live.id))
    assert res.json["data"]["event"]["title"] == "Backwater Sunset Walk"
    assert [p["id"] for p in client.get(f"/posts?event_id={live.id}").json["data"]["posts"]] == [res.json["data"]["id"]]

    private = make_event(visibility="private", code="SECRT2")
    assert post(client, joiner, event_id=str(private.id)).status_code == 422
    assert post(client, joiner, event_id=str(make_event(status="draft").id)).status_code == 422


def test_edit_and_delete(client, joiner, admin):
    pid = post(client, joiner).json["data"]["id"]
    other = Person(("joiner",))
    assert client.patch(f"/posts/{pid}", json={"body": "hacked"}, headers=other.headers).status_code == 404
    edited = client.patch(f"/posts/{pid}", json={"body": "Who's going tonight?"}, headers=joiner.headers).json["data"]
    assert edited["body"] == "Who's going tonight?" and edited["edited_at"]

    assert client.delete(f"/posts/{pid}", headers=other.headers).status_code == 404
    assert client.delete(f"/posts/{pid}", headers=admin.headers).status_code == 200
    assert client.get("/posts").json["data"]["posts"] == []
    assert client.put(f"/posts/{pid}/like", headers=joiner.headers).status_code == 404


def test_likes_are_safe_to_repeat(client, joiner):
    pid = post(client, joiner).json["data"]["id"]
    fan = Person(("joiner",))
    for _ in range(3):
        res = client.put(f"/posts/{pid}/like", headers=fan.headers)
    assert res.json["data"] == {"likes": 1, "liked": True}
    client.put(f"/posts/{pid}/like", headers=joiner.headers)

    feed = client.get("/posts", headers=fan.headers).json["data"]["posts"][0]
    assert (feed["likes"], feed["liked"]) == (2, True)
    assert client.get("/posts").json["data"]["posts"][0]["liked"] is False  # logged out

    for _ in range(2):
        res = client.delete(f"/posts/{pid}/like", headers=fan.headers)
    assert res.json["data"] == {"likes": 1, "liked": False}
    assert PostLike.query.count() == 1


def test_comments(client, joiner):
    pid = post(client, joiner).json["data"]["id"]
    a, b = Person(("joiner",), name="Arjun"), Person(("joiner",), name="Sara")
    first = client.post(f"/posts/{pid}/comments", json={"body": "Me!"}, headers=a.headers).json["data"]
    client.post(f"/posts/{pid}/comments", json={"body": "Count me in"}, headers=b.headers)
    assert client.post(f"/posts/{pid}/comments", json={"body": "x" * 251}, headers=a.headers).status_code == 422

    listed = client.get(f"/posts/{pid}/comments").json["data"]["comments"]
    assert [c["user_name"] for c in listed] == ["Arjun", "Sara"]  # oldest first
    assert client.get("/posts").json["data"]["posts"][0]["comments"] == 2

    assert client.delete(f"/comments/{first['id']}", headers=b.headers).status_code == 404  # not hers
    assert client.delete(f"/comments/{first['id']}", headers=joiner.headers).status_code == 200  # post author can
    assert client.get("/posts").json["data"]["posts"][0]["comments"] == 1
