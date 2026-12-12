from flask import Blueprint

from app.modules.events.controller import event_controller
from app.shared.auth import optional_auth, require_host

events_bp = Blueprint("events", __name__)
my_events_bp = Blueprint("my_events", __name__)


# --- public ---

@events_bp.get("")
def list_events():
    return event_controller.list_public()


@events_bp.get("/code/<code>")
def get_by_code(code):
    return event_controller.get_by_code(code)


@events_bp.get("/<event_id>")
@optional_auth
def get_event(event_id):
    return event_controller.get(event_id)


# --- hosts ---

@events_bp.post("")
@require_host
def create_event():
    return event_controller.create()


@events_bp.patch("/<event_id>")
@require_host
def update_event(event_id):
    return event_controller.update(event_id)


@events_bp.delete("/<event_id>")
@require_host
def delete_event(event_id):
    return event_controller.delete(event_id)


@events_bp.post("/<event_id>/submit")
@require_host
def submit_event(event_id):
    return event_controller.submit(event_id)


@events_bp.get("/<event_id>/calendar.ics")
@optional_auth
def calendar(event_id):
    return event_controller.calendar(event_id)


@events_bp.get("/<event_id>/cancel-preview")
@require_host
def cancel_preview(event_id):
    return event_controller.cancel_preview(event_id)


@events_bp.post("/<event_id>/cancel")
@require_host
def cancel_event(event_id):
    return event_controller.cancel(event_id)


@my_events_bp.get("/events")
@require_host
def my_events():
    return event_controller.list_mine()


@my_events_bp.get("/events/summary")
@require_host
def my_summary():
    return event_controller.my_summary()
