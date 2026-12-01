from flask import g, request

from app.modules.participants.schemas import (
    guests_schema,
    leave_schema,
    ticket_filters_schema,
    ticket_schema,
    tickets_with_event_schema,
)
from app.modules.participants.service import participant_service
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

    def _ticket(self, ticket):
        ticket.queue_rank = self.service.waitlist_rank(ticket)
        return ticket_schema.dump(ticket)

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
            ticket.queue_rank = self.service.waitlist_rank(ticket)
        return api_response("success", "Your tickets", {
            "tickets": tickets_with_event_schema.dump(page.items),
            "pagination": page_meta(page),
        })

    def pay(self, ticket_id):
        ticket = self.service.fake_pay(g.user, ticket_id)
        return api_response("success", "Payment received — you're going", self._ticket(ticket))


participant_controller = ParticipantController()
