from flask import Blueprint

from app.modules.approvals.controller import approval_controller
from app.shared.auth import ADMIN, require_auth

approvals_bp = Blueprint("approvals", __name__)


@approvals_bp.get("/events")
@require_auth(ADMIN)
def list_events():
    return approval_controller.list_events()


@approvals_bp.get("/events/<event_id>")
@require_auth(ADMIN)
def get_event(event_id):
    return approval_controller.get_event(event_id)


@approvals_bp.post("/events/<event_id>/approve")
@require_auth(ADMIN)
def approve(event_id):
    return approval_controller.approve(event_id)


@approvals_bp.post("/events/<event_id>/reject")
@require_auth(ADMIN)
def reject(event_id):
    return approval_controller.reject(event_id)


@approvals_bp.post("/events/<event_id>/recheck")
@require_auth(ADMIN)
def recheck(event_id):
    return approval_controller.recheck(event_id)


@approvals_bp.get("/approval-rules")
@require_auth(ADMIN)
def list_rules():
    return approval_controller.list_rules()


@approvals_bp.patch("/approval-rules/<code>")
@require_auth(ADMIN)
def update_rule(code):
    return approval_controller.update_rule(code)


@approvals_bp.put("/settings/auto-approval")
@require_auth(ADMIN)
def set_auto_approval():
    return approval_controller.set_auto_approval()


@approvals_bp.get("/host-flags")
@require_auth(ADMIN)
def list_flags():
    return approval_controller.list_flags()


@approvals_bp.post("/host-flags/<int:flag_id>/resolve")
@require_auth(ADMIN)
def resolve_flag(flag_id):
    return approval_controller.resolve_flag(flag_id)
