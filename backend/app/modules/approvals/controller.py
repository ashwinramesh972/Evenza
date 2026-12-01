from flask import g, request
from marshmallow import EXCLUDE, Schema, fields, validate

from app.modules.approvals.service import approval_service
from app.modules.events.controller import list_params
from app.modules.events.schemas import (
    admin_event_schema,
    admin_events_schema,
    auto_approval_schema,
    reject_schema,
    rule_update_schema,
)
from app.modules.events.service import _uuid
from app.shared.pagination import page_meta, parse_list_args
from app.shared.response import api_response
from app.shared.validation import load


class RuleSchema(Schema):
    code = fields.String()
    enabled = fields.Boolean()
    threshold = fields.Dict()
    description = fields.String()
    updated_at = fields.DateTime()


class HostFlagSchema(Schema):
    id = fields.Integer()
    creator_id = fields.UUID()
    creator_name = fields.String()
    reason = fields.String()
    cancellations = fields.Integer()
    created_at = fields.DateTime()
    resolved_at = fields.DateTime(allow_none=True)
    resolution_note = fields.String(allow_none=True)


class FlagFiltersSchema(Schema):
    class Meta:
        unknown = EXCLUDE

    status = fields.String(load_default="open", validate=validate.OneOf(["open", "resolved", "all"]))


class ResolveFlagSchema(Schema):
    note = fields.String(required=True, validate=validate.Length(min=3, max=500))


flags_schema = HostFlagSchema(many=True)
flag_schema = HostFlagSchema()
rules_schema = RuleSchema(many=True)
rule_schema = RuleSchema()


class ApprovalController:
    def __init__(self, service=approval_service):
        self.service = service

    def list_events(self):
        params, filters = list_params("submitted_at")
        if not filters.get("status") and "status" not in request.args:
            filters["status"] = ["pending"]  # the approval queue by default
        page = self.service.list_events(filters, params["sort"], params["order"], params["page"], params["per_page"])
        return api_response("success", "Events fetched", {
            "events": admin_events_schema.dump(page.items),
            "pagination": page_meta(page),
            "counts": self.service.status_counts(),
        })

    def get_event(self, event_id):
        event = self.service.get_event(_uuid(event_id))
        return api_response("success", "Event fetched", admin_event_schema.dump(event))

    def approve(self, event_id):
        event = self.service.approve(_uuid(event_id), g.user.id)
        return api_response("success", "Event approved", admin_event_schema.dump(event))

    def reject(self, event_id):
        data = load(reject_schema, request.get_json(silent=True))
        event = self.service.reject(_uuid(event_id), g.user.id, data["reason"])
        return api_response("success", "Event rejected", admin_event_schema.dump(event))

    def recheck(self, event_id):
        event = self.service.recheck(_uuid(event_id))
        message = "All checks passed — event approved" if event.status == "approved" else "Checks ran again"
        return api_response("success", message, admin_event_schema.dump(event))

    def list_rules(self):
        return api_response("success", "Approval rules", {
            "rules": rules_schema.dump(self.service.list_rules()),
            "auto_approval_enabled": self.service.auto_approval_enabled(),
        })

    def update_rule(self, code):
        data = load(rule_update_schema, request.get_json(silent=True))
        return api_response("success", "Rule updated", rule_schema.dump(self.service.update_rule(code, data)))

    def set_auto_approval(self):
        data = load(auto_approval_schema, request.get_json(silent=True))
        enabled = self.service.set_auto_approval(data["enabled"])
        return api_response("success", "Auto-approval on" if enabled else "Auto-approval off",
                            {"auto_approval_enabled": enabled})

    def list_flags(self):
        params = parse_list_args(request.args)
        status = load(FlagFiltersSchema(), request.args.to_dict())["status"]
        page, open_count = self.service.list_flags(status, params["page"], params["per_page"])
        return api_response("success", "Flagged hosts", {
            "flags": flags_schema.dump(page.items), "open": open_count, "pagination": page_meta(page)})

    def resolve_flag(self, flag_id):
        data = load(ResolveFlagSchema(), request.get_json(silent=True))
        flag = self.service.resolve_flag(g.user, flag_id, data["note"])
        return api_response("success", "Flag resolved", flag_schema.dump(flag))


approval_controller = ApprovalController()
