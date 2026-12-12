from flask import Blueprint

from app.modules.notifications.controller import notification_controller
from app.shared.auth import require_auth

notifications_bp = Blueprint("notifications", __name__)


@notifications_bp.get("")
@require_auth()
def list_notifications():
    return notification_controller.list()


@notifications_bp.get("/unread-count")
@require_auth()
def unread_count():
    return notification_controller.unread_count()


@notifications_bp.post("/<int:note_id>/read")
@require_auth()
def mark_read(note_id):
    return notification_controller.mark_read(note_id)


@notifications_bp.post("/read-all")
@require_auth()
def mark_all_read():
    return notification_controller.mark_all_read()
