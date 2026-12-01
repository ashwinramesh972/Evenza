from datetime import timedelta

from app.shared.models import utcnow
from tests.conftest import event_body


def draft(client, person, **overrides):
    res = client.post("/events", json=event_body(**overrides), headers=person.headers)
    assert res.status_code == 201, res.json
    return res.json["data"]["id"]


def submit(client, person, event_id):
    res = client.post(f"/events/{event_id}/submit", headers=person.headers)
    assert res.status_code == 200, res.json
    return res.json["data"]


def failed(data):
    return {c["rule_code"]: c["message"] for c in data["checks"] if not c["passed"]}


def test_trusted_host_is_approved_automatically(client, host, make_history):
    make_history(host, approved=2)
    data = submit(client, host, draft(client, host))
    assert data["status"] == "approved"
    assert data["decided_by"] == "auto"
    assert data["checks_passed"] == data["checks_total"] == 10


def test_new_host_goes_to_the_queue_with_reasons(client, new_host):
    data = submit(client, new_host, draft(client, new_host))
    assert data["status"] == "pending"
    reasons = failed(data)
    assert reasons["account_age"] == "Account is 2 days old (needs 7)"
    assert reasons["track_record"] == "0 approved events (needs 2)"
    # everything else still ran and passed
    assert data["checks_total"] == 10


def test_never_auto_rejects(client, new_host):
    data = submit(client, new_host, draft(client, new_host, price="99999.00", capacity=5000))
    assert data["status"] == "pending"  # lots of failures, but still only "pending"


def test_content_check_spots_phone_numbers_and_links(client, host, make_history):
    make_history(host, approved=2)
    data = submit(client, host, draft(client, host, description="Call +91 98470 12345 to book"))
    assert failed(data) == {"content": "Description contains a phone number"}

    later = (utcnow() + timedelta(days=40)).isoformat()  # a different day, so it doesn't overlap the first
    data = submit(client, host, draft(client, host, description="Tickets at www.cheap-tix.xyz", starts_at=later))
    assert failed(data) == {"content": "Description contains a link"}


def test_lead_time_price_and_capacity_limits(client, host, make_history):
    make_history(host, approved=2)
    soon = (utcnow() + timedelta(hours=6)).isoformat()
    data = submit(client, host, draft(client, host, starts_at=soon, price="12000.00", capacity=2000))
    reasons = failed(data)
    assert reasons["lead_time"].startswith("Starts in 5 h") or reasons["lead_time"].startswith("Starts in 6 h")
    assert reasons["price_limit"] == "Price ₹12,000 is above ₹5,000"
    assert reasons["capacity_limit"] == "Capacity 2,000 is above 500"


def test_recent_cancellation_blocks_auto_approval(client, host, make_history):
    make_history(host, approved=2, cancelled_days_ago=10)
    data = submit(client, host, draft(client, host))
    assert "reliability" in failed(data)
    assert failed(data)["reliability"].startswith("Cancelled 'Cancelled meetup' on")


def test_rejected_history_blocks_auto_approval(client, host, make_history):
    make_history(host, approved=3, rejected=1)
    data = submit(client, host, draft(client, host))
    assert failed(data) == {"track_record": "Has 1 rejected event"}


def test_overlapping_event_is_flagged(client, host, make_history):
    make_history(host, approved=2)
    start = utcnow() + timedelta(days=10)
    first = submit(client, host, draft(client, host, title="Yoga basics", starts_at=start.isoformat()))
    assert first["status"] == "approved"
    second = submit(client, host, draft(client, host, title="Jazz", starts_at=(start + timedelta(hours=1)).isoformat()))
    assert failed(second)["duplicate"].startswith("Overlaps 'Yoga basics' on")


def test_master_switch_off_sends_everything_to_admins(client, host, admin, make_history):
    make_history(host, approved=2)
    res = client.put("/admin/settings/auto-approval", json={"enabled": False}, headers=admin.headers)
    assert res.status_code == 200
    data = submit(client, host, draft(client, host))
    assert data["status"] == "pending"
    assert failed(data) == {}  # all passed, but auto-approval is off


def test_disabled_rule_is_skipped(client, new_host, admin):
    client.patch("/admin/approval-rules/account_age", json={"enabled": False}, headers=admin.headers)
    data = submit(client, new_host, draft(client, new_host))
    codes = {c["rule_code"] for c in data["checks"]}
    assert "account_age" not in codes and len(codes) == 9


def test_admin_changes_a_threshold(client, new_host, admin):
    res = client.patch("/admin/approval-rules/account_age", json={"threshold": {"days": 1}}, headers=admin.headers)
    assert res.status_code == 200 and res.json["data"]["threshold"] == {"days": 1}
    data = submit(client, new_host, draft(client, new_host))
    assert "account_age" not in failed(data)


def test_unknown_threshold_field_rejected(client, admin):
    res = client.patch("/admin/approval-rules/account_age", json={"threshold": {"weeks": 1}}, headers=admin.headers)
    assert res.status_code == 422


def test_rules_list_seeds_defaults(client, admin):
    res = client.get("/admin/approval-rules", headers=admin.headers)
    rules = res.json["data"]["rules"]
    assert len(rules) == 10 and rules[0]["code"] == "account_age"
    assert res.json["data"]["auto_approval_enabled"] is True


def test_admin_queue_approve_and_reject(client, new_host, admin):
    a = submit(client, new_host, draft(client, new_host, title="First"))
    b = submit(client, new_host, draft(client, new_host, title="Second",
                                       starts_at=(utcnow() + timedelta(days=20)).isoformat()))

    queue = client.get("/admin/events", headers=admin.headers).json["data"]
    assert {e["title"] for e in queue["events"]} == {"First", "Second"}
    assert queue["counts"]["pending"] == 2

    approved = client.post(f"/admin/events/{a['id']}/approve", headers=admin.headers).json["data"]
    assert approved["status"] == "approved" and approved["decided_by"] == str(admin.id)

    res = client.post(f"/admin/events/{b['id']}/reject", json={"reason": "Add the venue address"},
                      headers=admin.headers)
    assert res.json["data"]["status"] == "rejected"

    # host sees why, can edit and resubmit
    mine = client.get(f"/events/{b['id']}", headers=new_host.headers).json["data"]
    assert mine["rejection_reason"] == "Add the venue address"
    assert client.patch(f"/events/{b['id']}", json={"venue": "Kashi Art Cafe, Burgher St"},
                        headers=new_host.headers).status_code == 200
    assert submit(client, new_host, b["id"])["status"] == "pending"


def test_cannot_decide_twice(client, new_host, admin):
    e = submit(client, new_host, draft(client, new_host))
    client.post(f"/admin/events/{e['id']}/approve", headers=admin.headers)
    assert client.post(f"/admin/events/{e['id']}/approve", headers=admin.headers).status_code == 409


def test_reject_needs_a_reason(client, new_host, admin):
    e = submit(client, new_host, draft(client, new_host))
    assert client.post(f"/admin/events/{e['id']}/reject", json={}, headers=admin.headers).status_code == 422


def test_recheck_after_rules_change_can_approve(client, new_host, admin):
    e = submit(client, new_host, draft(client, new_host))
    for code in ("account_age", "track_record"):
        client.patch(f"/admin/approval-rules/{code}", json={"enabled": False}, headers=admin.headers)
    res = client.post(f"/admin/events/{e['id']}/recheck", headers=admin.headers)
    assert res.json["data"]["status"] == "approved"
    assert res.json["data"]["decided_by"] == "auto"


def test_non_admins_cannot_use_admin_routes(client, host):
    assert client.get("/admin/events", headers=host.headers).status_code == 403
    assert client.get("/admin/approval-rules", headers=host.headers).status_code == 403


def test_cannot_edit_after_submitting(client, new_host):
    e = submit(client, new_host, draft(client, new_host))
    assert client.patch(f"/events/{e['id']}", json={"title": "Changed"}, headers=new_host.headers).status_code == 409


def test_cancel_counts_against_reliability_later(client, host, make_history):
    make_history(host, approved=2)
    live = submit(client, host, draft(client, host, title="Will cancel"))
    res = client.post(f"/events/{live['id']}/cancel", headers=host.headers)
    assert res.json["data"]["event"]["status"] == "cancelled"
    nxt = submit(client, host, draft(client, host, title="Next one",
                                     starts_at=(utcnow() + timedelta(days=30)).isoformat()))
    assert failed(nxt)["reliability"].startswith("Cancelled 'Will cancel'")
