from flask import Blueprint

from app.modules.participants.controller import participant_controller
from app.shared.auth import optional_auth, require_auth

tickets_bp = Blueprint("tickets", __name__)


@tickets_bp.post("/events/<event_id>/join")
@require_auth()
def join(event_id):
    return participant_controller.join(event_id)


@tickets_bp.post("/events/<event_id>/leave")
@require_auth()
def leave(event_id):
    return participant_controller.leave(event_id)


@tickets_bp.get("/events/<event_id>/availability")
@optional_auth
def availability(event_id):
    return participant_controller.availability(event_id)


@tickets_bp.get("/events/<event_id>/participants")
@require_auth()
def participants(event_id):
    return participant_controller.participants(event_id)


@tickets_bp.post("/events/<event_id>/check-in")
@require_auth()
def check_in(event_id):
    """Host / admin at the door: {"token": <from the QR>} or {"ticket_id": <from the guest list>}."""
    return participant_controller.check_in(event_id)


@tickets_bp.get("/events/<event_id>/door")
@require_auth()
def door(event_id):
    return participant_controller.door(event_id)


@tickets_bp.get("/me/tickets")
@require_auth()
def my_tickets():
    return participant_controller.my_tickets()


@tickets_bp.post("/tickets/<ticket_id>/pay")
@require_auth()
def pay(ticket_id):
    """Dev only (FAKE_PAYMENTS) until payment-service checkout is connected in step 5."""
    return participant_controller.pay(ticket_id)
