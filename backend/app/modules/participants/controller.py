from flask import g, request

from app.modules.participants.schemas import (
    check_in_schema,
    guests_schema,
    leave_schema,
    scan_guest_schema,
    scan_guests_schema,
    ticket_filters_schema,
    ticket_schema,
    tickets_with_event_schema,
)
from app.modules.participants.service import participant_service
from app.shared.errors import ApiError
from app.shared.pagination import page_meta, parse_list_args
from app.shared.response import api_response
from app.shared.validation import load

JOIN_MESSAGES = {
    "confirmed": "You're going",
    "pending_payment": "Seat held — pay to confirm it",
    "waitlisted": "The event is full — you're on the waitlist",
}


class ParticipantController:
    def __init__(self, service=participant_service):
        self.service = service

    def _decorate(self, ticket):
        ticket.queue_rank = self.service.waitlist_rank(ticket)
        if ticket.status == "confirmed":
            ticket.qr_token = self.service.qr_token(ticket)
        return ticket

    def _ticket(self, ticket):
        return ticket_schema.dump(self._decorate(ticket))

    def join(self, event_id):
        ticket = self.service.join(g.user, event_id)
        return api_response("success", JOIN_MESSAGES[ticket.status], self._ticket(ticket), 201)

    def leave(self, event_id):
        data = load(leave_schema, request.get_json(silent=True))
        ticket = self.service.leave(g.user, event_id, data.get("reason"))
        return api_response("success", "You've left the event", self._ticket(ticket))

    def availability(self, event_id):
        from app.modules.events.service import event_service

        event, _ = event_service.get_visible(event_id, g.user, allow_private=True)
        ticket = self.service.my_ticket(g.user, event)
        return api_response("success", "Availability", {
            "availability": self.service.availability(event),
            "my_ticket": self._ticket(ticket) if ticket else None,
        })

    def participants(self, event_id):
        params = parse_list_args(request.args)
        filters = load(ticket_filters_schema, request.args.to_dict())
        event, page = self.service.list_participants(g.user, event_id, filters["status"], params["page"],
                                                     params["per_page"])
        return api_response("success", "Guest list", {
            "guests": guests_schema.dump(page.items),
            "availability": self.service.availability(event),
            "pagination": page_meta(page),
        })

    def my_tickets(self):
        params = parse_list_args(request.args)
        filters = load(ticket_filters_schema, request.args.to_dict())
        upcoming = {"upcoming": True, "past": False}.get(filters["when"])
        page = self.service.my_tickets(g.user, upcoming, filters["status"], params["page"], params["per_page"])
        for ticket in page.items:
            self._decorate(ticket)
        return api_response("success", "Your tickets", {
            "tickets": tickets_with_event_schema.dump(page.items),
            "pagination": page_meta(page),
        })

    def check_in(self, event_id):
        data = load(check_in_schema, request.get_json(silent=True))
        if not data["token"] and not data["ticket_id"]:
            raise ApiError("Scan a ticket or pick a guest", 422)
        ticket, result = self.service.check_in(g.user, event_id, token=data["token"], ticket_id=data["ticket_id"])
        message = {"checked_in": f"Welcome, {ticket.user_name}",
                   "already_checked_in": f"{ticket.user_name} is already checked in"}[result]
        return api_response("success", message, {"result": result, "guest": scan_guest_schema.dump(ticket)})

    def door(self, event_id):
        event, summary, recent = self.service.door_summary(g.user, event_id)
        return api_response("success", "Check-in", {"summary": summary, "recent": scan_guests_schema.dump(recent)})

    def pay(self, ticket_id):
        ticket = self.service.fake_pay(g.user, ticket_id)
        return api_response("success", "Payment received — you're going", self._ticket(ticket))


participant_controller = ParticipantController()
