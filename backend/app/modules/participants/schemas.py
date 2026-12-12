from marshmallow import EXCLUDE, Schema, fields, validate

from app.modules.events.schemas import CommaList, PublicEventSchema
from app.modules.participants.models import TicketStatus


class LeaveSchema(Schema):
    class Meta:
        unknown = EXCLUDE

    reason = fields.String(load_default=None, allow_none=True, validate=validate.Length(max=300))


class TicketFiltersSchema(Schema):
    class Meta:
        unknown = EXCLUDE

    status = CommaList(TicketStatus.ALL, load_default=None)
    when = fields.String(load_default="all", validate=validate.OneOf(["upcoming", "past", "all"]))


class TicketSchema(Schema):
    """A person's own ticket."""

    id = fields.UUID()
    event_id = fields.UUID()
    status = fields.String()
    waitlist_position = fields.Method("rank")
    held_until = fields.DateTime(allow_none=True)
    promoted_at = fields.DateTime(allow_none=True)
    confirmed_at = fields.DateTime(allow_none=True)
    cancelled_at = fields.DateTime(allow_none=True)
    cancel_reason = fields.String(allow_none=True)
    refund_due = fields.Boolean()
    checked_in_at = fields.DateTime(allow_none=True)
    # signed QR payload — only on your own confirmed tickets (the controller sets it)
    qr_token = fields.Function(lambda t: getattr(t, "qr_token", None))
    created_at = fields.DateTime()

    def rank(self, ticket):
        # the controller sets queue_rank (place in the queue right now); waitlist_position is only the order key
        return getattr(ticket, "queue_rank", None)


class TicketWithEventSchema(TicketSchema):
    event = fields.Nested(PublicEventSchema)


class GuestSchema(Schema):
    """A row in the host's guest list."""

    id = fields.UUID()
    user_id = fields.UUID()
    user_name = fields.String()
    user_email = fields.String(allow_none=True)
    status = fields.String()
    waitlist_position = fields.Integer(allow_none=True)
    held_until = fields.DateTime(allow_none=True)
    promoted_at = fields.DateTime(allow_none=True)
    confirmed_at = fields.DateTime(allow_none=True)
    cancelled_at = fields.DateTime(allow_none=True)
    cancel_reason = fields.String(allow_none=True)
    refund_due = fields.Boolean()
    checked_in_at = fields.DateTime(allow_none=True)
    created_at = fields.DateTime()


class CheckInSchema(Schema):
    class Meta:
        unknown = EXCLUDE

    token = fields.String(load_default=None, validate=validate.Length(min=10, max=300))
    ticket_id = fields.UUID(load_default=None)


class ScanGuestSchema(Schema):
    id = fields.UUID()
    user_name = fields.String()
    status = fields.String()
    checked_in_at = fields.DateTime(allow_none=True)


leave_schema = LeaveSchema()
ticket_filters_schema = TicketFiltersSchema()
guests_schema = GuestSchema(many=True)
ticket_schema = TicketSchema()
tickets_with_event_schema = TicketWithEventSchema(many=True)
check_in_schema = CheckInSchema()
scan_guest_schema = ScanGuestSchema()
scan_guests_schema = ScanGuestSchema(many=True)
