from datetime import UTC

from marshmallow import (
    EXCLUDE,
    Schema,
    ValidationError,
    fields,
    pre_load,
    validate,
    validates_schema,
)

from app.modules.events.models import EVENT_TYPES, EventStatus


class EventInputSchema(Schema):
    """Create / edit an event. On edit it's loaded with partial=True."""

    class Meta:
        unknown = EXCLUDE

    title = fields.String(required=True, validate=validate.Length(min=3, max=150))
    description = fields.String(load_default="", validate=validate.Length(max=5000))
    type = fields.String(load_default="other", validate=validate.OneOf(EVENT_TYPES))
    starts_at = fields.AwareDateTime(required=True, default_timezone=UTC)
    ends_at = fields.AwareDateTime(load_default=None, allow_none=True, default_timezone=UTC)
    venue = fields.String(required=True, validate=validate.Length(min=2, max=200))
    city = fields.String(required=True, validate=validate.Length(min=2, max=80))
    capacity = fields.Integer(required=True, strict=False, validate=validate.Range(min=1, max=100_000))
    is_paid = fields.Boolean(load_default=False)
    price = fields.Decimal(places=2, load_default=None, allow_none=True, validate=validate.Range(min=0, max=1_000_000))
    visibility = fields.String(load_default="public", validate=validate.OneOf(["public", "private"]))

    @pre_load
    def strip_strings(self, data, **kwargs):
        if not isinstance(data, dict):
            return data
        return {k: v.strip() if isinstance(v, str) else v for k, v in data.items()}

    @validates_schema
    def check_combination(self, data, **kwargs):
        starts, ends = data.get("starts_at"), data.get("ends_at")
        if starts and ends and ends <= starts:
            raise ValidationError("End time must be after the start time.", "ends_at")
        if data.get("is_paid") is True and not data.get("price"):
            raise ValidationError("Set a price for a paid event.", "price")


class CommaList(fields.String):
    """?status=pending,approved -> ["pending", "approved"], each value checked against `choices`."""

    def __init__(self, choices, **kwargs):
        super().__init__(**kwargs)
        self.choices = choices

    def _deserialize(self, value, attr, data, **kwargs):
        items = [v.strip() for v in super()._deserialize(value, attr, data, **kwargs).split(",") if v.strip()]
        bad = [v for v in items if v not in self.choices]
        if bad:
            raise ValidationError(f"Unknown value(s): {', '.join(bad)}")
        return items


class EventFiltersSchema(Schema):
    class Meta:
        unknown = EXCLUDE

    q = fields.String(load_default=None)
    type = fields.String(load_default=None, validate=validate.OneOf(EVENT_TYPES))
    city = fields.String(load_default=None)
    is_paid = fields.Boolean(load_default=None, allow_none=True)
    from_ = fields.AwareDateTime(data_key="from", load_default=None, default_timezone=UTC)
    to = fields.AwareDateTime(load_default=None, default_timezone=UTC)
    status = CommaList(EventStatus.ALL, load_default=None)


class RejectSchema(Schema):
    reason = fields.String(required=True, validate=validate.Length(min=3, max=500))


class RuleUpdateSchema(Schema):
    enabled = fields.Boolean()
    threshold = fields.Dict(keys=fields.String())


class CancelSchema(Schema):
    class Meta:
        unknown = EXCLUDE

    reason = fields.String(load_default=None, allow_none=True, validate=validate.Length(max=500))


class CancelTermsSchema(Schema):
    hours_left = fields.Float()
    fee_percent = fields.Integer()
    fee = fields.Decimal(as_string=True)
    currency = fields.String()
    ticket_price = fields.Decimal(as_string=True, allow_none=True)
    paid_seats = fields.Integer()
    attendees = fields.Integer()
    cancellations = fields.Integer()
    warning = fields.String(allow_none=True)
    flagged = fields.Boolean()
    attendees_notified = fields.Integer()


class AutoApprovalSchema(Schema):
    enabled = fields.Boolean(required=True)


# --- output ---

class CheckSchema(Schema):
    rule_code = fields.String()
    passed = fields.Boolean()
    message = fields.String()
    actual = fields.String(allow_none=True)
    expected = fields.String(allow_none=True)
    run_at = fields.DateTime()


class PublicEventSchema(Schema):
    id = fields.UUID()
    title = fields.String()
    description = fields.String()
    type = fields.String()
    starts_at = fields.DateTime()
    ends_at = fields.DateTime(allow_none=True)
    venue = fields.String()
    city = fields.String()
    capacity = fields.Integer()
    is_paid = fields.Boolean()
    price = fields.Decimal(as_string=True, allow_none=True)
    currency = fields.String()
    visibility = fields.String()
    creator_id = fields.UUID()
    creator_name = fields.String()


class EventDetailSchema(PublicEventSchema):
    """One event's page for a guest: also says whether it's live, finished or cancelled."""

    status = fields.String()
    cancel_reason = fields.String(allow_none=True)


class OwnerEventSchema(PublicEventSchema):
    """What the host sees: status, private code, why it was rejected, and the check results."""

    status = fields.String()
    code = fields.String(allow_none=True)
    submitted_at = fields.DateTime(allow_none=True)
    decided_at = fields.DateTime(allow_none=True)
    decided_by = fields.Method("decided_by_label")
    rejection_reason = fields.String(allow_none=True)
    cancelled_at = fields.DateTime(allow_none=True)
    cancel_reason = fields.String(allow_none=True)
    cancellation_fee = fields.Decimal(as_string=True, allow_none=True)
    completed_at = fields.DateTime(allow_none=True)
    created_at = fields.DateTime()
    updated_at = fields.DateTime()
    checks = fields.List(fields.Nested(CheckSchema))
    checks_passed = fields.Method("count_passed")
    checks_total = fields.Method("count_total")

    def decided_by_label(self, event):
        if not event.decided_by:
            return None
        return "auto" if event.decided_by == "auto" else "admin"

    def count_passed(self, event):
        return sum(1 for c in event.checks if c.passed)

    def count_total(self, event):
        return len(event.checks)


class AdminEventSchema(OwnerEventSchema):
    decided_by = fields.String(allow_none=True)
    creator_joined_at = fields.DateTime(allow_none=True)


event_input_schema = EventInputSchema()
event_filters_schema = EventFiltersSchema()
reject_schema = RejectSchema()
rule_update_schema = RuleUpdateSchema()
auto_approval_schema = AutoApprovalSchema()
public_event_schema = PublicEventSchema()
public_events_schema = PublicEventSchema(many=True)
event_detail_schema = EventDetailSchema()
owner_event_schema = OwnerEventSchema()
owner_events_schema = OwnerEventSchema(many=True)
admin_event_schema = AdminEventSchema()
admin_events_schema = AdminEventSchema(many=True)
cancel_schema = CancelSchema()
cancel_terms_schema = CancelTermsSchema()
