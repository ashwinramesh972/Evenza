from flask import g, request
from marshmallow import EXCLUDE, Schema, fields

from app.modules.notifications.service import notification_service
from app.shared.pagination import page_meta, parse_list_args
from app.shared.response import api_response
from app.shared.validation import load


class NotificationSchema(Schema):
    id = fields.Integer()
    type = fields.String()
    title = fields.String()
    body = fields.String(allow_none=True)
    link = fields.String(allow_none=True)
    read_at = fields.DateTime(allow_none=True)
    created_at = fields.DateTime()


class NotificationFiltersSchema(Schema):
    class Meta:
        unknown = EXCLUDE

    unread = fields.Boolean(load_default=False)


notifications_schema = NotificationSchema(many=True)
notification_schema = NotificationSchema()


class NotificationController:
    def __init__(self, service=notification_service):
        self.service = service

    def list(self):
        params = parse_list_args(request.args)
        unread = load(NotificationFiltersSchema(), request.args.to_dict())["unread"]
        page = self.service.list(g.user, unread, params["page"], params["per_page"])
        return api_response("success", "Notifications", {
            "notifications": notifications_schema.dump(page.items),
            "unread": self.service.unread_count(g.user),
            "pagination": page_meta(page),
        })

    def unread_count(self):
        return api_response("success", "Unread notifications", {"unread": self.service.unread_count(g.user)})

    def mark_read(self, note_id):
        note = self.service.mark_read(g.user, note_id)
        return api_response("success", "Marked as read", notification_schema.dump(note))

    def mark_all_read(self):
        count = self.service.mark_all_read(g.user)
        return api_response("success", "All caught up", {"marked": count})


notification_controller = NotificationController()
