from flask import Response, current_app, g, request

from app.modules.events.calendar import event_ics
from app.modules.events.schemas import (
    cancel_schema,
    cancel_terms_schema,
    event_detail_schema,
    event_filters_schema,
    event_input_schema,
    owner_event_schema,
    owner_events_schema,
    public_event_schema,
    public_events_schema,
)
from app.modules.events.service import event_service
from app.shared.pagination import page_meta, parse_list_args
from app.shared.response import api_response
from app.shared.validation import load


def list_params(default_sort, default_order="asc"):
    params = parse_list_args(request.args, default_sort=default_sort)
    if "order" not in request.args:
        params["order"] = default_order
    filters = load(event_filters_schema, request.args.to_dict())
    filters["from"] = filters.pop("from_", None)
    if params["search"]:
        filters["q"] = params["search"]
    return params, filters


class EventController:
    def __init__(self, service=event_service):
        self.service = service

    def list_public(self):
        params, filters = list_params("starts_at")
        page = self.service.list_public(filters, params["sort"], params["order"], params["page"], params["per_page"])
        return api_response("success", "Events fetched", {
            "events": public_events_schema.dump(page.items), "pagination": page_meta(page)})

    def get(self, event_id):
        # a private event's id is only handed out via its code, so knowing the id is enough to see it
        event, manages = self.service.get_visible(event_id, g.user, allow_private=True)
        schema = owner_event_schema if manages else event_detail_schema
        return api_response("success", "Event fetched", schema.dump(event))

    def get_by_code(self, code):
        event = self.service.get_by_code(code)
        return api_response("success", "Event found", public_event_schema.dump(event))

    def create(self):
        data = load(event_input_schema, request.get_json(silent=True))
        event = self.service.create(g.user, data)
        return api_response("success", "Draft saved", owner_event_schema.dump(event), 201)

    def update(self, event_id):
        data = load(event_input_schema, request.get_json(silent=True), partial=True)
        event = self.service.update(g.user, event_id, data)
        return api_response("success", "Event updated", owner_event_schema.dump(event))

    def delete(self, event_id):
        self.service.delete(g.user, event_id)
        return api_response("success", "Draft deleted")

    def submit(self, event_id):
        event = self.service.submit(g.user, event_id)
        message = "Event approved and live" if event.status == "approved" else "Sent for review"
        return api_response("success", message, owner_event_schema.dump(event))

    def calendar(self, event_id):
        event, _ = self.service.get_visible(event_id, g.user, allow_private=True)
        body = event_ics(event, current_app.config["APP_URL"])
        slug = "".join(c if c.isalnum() else "-" for c in event.title.lower()).strip("-")[:40] or "event"
        return Response(body, mimetype="text/calendar",
                        headers={"Content-Disposition": f'attachment; filename="{slug}.ics"'})

    def cancel_preview(self, event_id):
        terms = self.service.cancel_preview(g.user, event_id)
        return api_response("success", "Cancellation terms", cancel_terms_schema.dump(terms))

    def cancel(self, event_id):
        data = load(cancel_schema, request.get_json(silent=True))
        event, terms = self.service.cancel(g.user, event_id, data.get("reason"))
        return api_response("success", "Event cancelled", {
            "event": owner_event_schema.dump(event), "cancellation": cancel_terms_schema.dump(terms)})

    def list_mine(self):
        params, filters = list_params("starts_at", default_order="desc")
        page = self.service.list_mine(
            g.user, filters, params["sort"], params["order"], params["page"], params["per_page"])
        return api_response("success", "Your events", {
            "events": owner_events_schema.dump(page.items), "pagination": page_meta(page)})

    def my_summary(self):
        return api_response("success", "Event counts", self.service.my_summary(g.user))



event_controller = EventController()
