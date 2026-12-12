"""Joining, leaving, the waitlist and held seats.

Every change that can move a seat runs inside a row lock on the event
(`SELECT ... FOR UPDATE`), so two people can't take the last seat at the same time and a
promotion from the waitlist always happens in the same transaction as the leave that freed it.
Emails are queued only after the commit.
"""

import uuid
from datetime import timedelta

from flask import current_app
from itsdangerous import BadSignature, URLSafeSerializer

from app.extensions import db
from app.modules.events.models import EventStatus
from app.modules.events.repository import event_repository
from app.modules.participants.models import TicketStatus
from app.modules.participants.repository import participant_repository
from app.shared import notify
from app.shared.errors import ApiError
from app.shared.models import as_utc, utcnow


def _uuid(value, what):
    try:
        return uuid.UUID(str(value))
    except ValueError as err:
        raise ApiError(f"{what} not found", 404) from err


class ParticipantService:
    def __init__(self, repo=participant_repository, events=event_repository):
        self.repo = repo
        self.events = events

    # --- joining and leaving ---

    def join(self, user, event_id):
        now = utcnow()
        event = self.events.get_for_update(_uuid(event_id, "Event"))
        if not event or event.status != EventStatus.APPROVED:
            raise ApiError("Event not found", 404)
        if as_utc(event.starts_at) <= now:
            raise ApiError("This event has already started", 409)
        if str(event.creator_id) == str(user.id):
            raise ApiError("You're hosting this event", 409)
        if self.repo.active_for(event.id, _uuid(user.id, "User")):
            raise ApiError("You've already joined this event", 409)

        emails = self._release_expired(event, now)

        fields = {"event_id": event.id, "user_id": _uuid(user.id, "User"),
                  "user_name": user.name or user.email or "Guest", "user_email": user.email}
        if self.repo.seats_taken(event.id) < event.capacity:
            if event.is_paid:
                hold = now + timedelta(minutes=current_app.config["CHECKOUT_HOLD_MINUTES"])
                ticket = self.repo.add(status=TicketStatus.PENDING_PAYMENT, held_until=hold, **fields)
            else:
                ticket = self.repo.add(status=TicketStatus.CONFIRMED, confirmed_at=now, **fields)
                emails.append(("confirmed", ticket, {}))
        else:
            position = self.repo.last_waitlist_position(event.id) + 1
            ticket = self.repo.add(status=TicketStatus.WAITLISTED, waitlist_position=position, **fields)
            emails.append(("waitlisted", ticket, {"position": self.repo.waitlist_rank(ticket)}))

        self._record(event, emails)
        db.session.commit()
        self._send(event, emails)
        return ticket

    def leave(self, user, event_id, reason=None):
        now = utcnow()
        event = self.events.get_for_update(_uuid(event_id, "Event"))
        ticket = event and self.repo.active_for(event.id, _uuid(user.id, "User"))
        if not ticket:
            raise ApiError("You haven't joined this event", 404)
        if as_utc(event.starts_at) <= now:
            raise ApiError("This event has already started", 409)

        frees_seat = ticket.status in TicketStatus.HOLDS_SEAT
        ticket.status = TicketStatus.CANCELLED
        ticket.cancelled_at = now
        ticket.cancel_reason = reason or None
        db.session.flush()
        emails = self._promote_next(event, now) if frees_seat else []

        self._record(event, emails)
        db.session.commit()
        self._send(event, emails)
        return ticket

    # --- payment (step 5 calls mark_paid from the payment.succeeded stream event) ---

    def mark_paid(self, ticket_id, payment_ref):
        ticket = self.repo.get(_uuid(ticket_id, "Ticket"))
        if not ticket:
            raise ApiError("Ticket not found", 404)
        self.events.get_for_update(ticket.event_id)  # same lock as join/leave
        db.session.refresh(ticket)
        if ticket.status == TicketStatus.CONFIRMED and ticket.payment_ref == payment_ref:
            return ticket  # already processed (stream events can arrive twice)
        if ticket.status != TicketStatus.PENDING_PAYMENT:
            raise ApiError(f"This ticket is {ticket.status.replace('_', ' ')}", 409)
        ticket.status = TicketStatus.CONFIRMED
        ticket.confirmed_at = utcnow()
        ticket.held_until = None
        ticket.payment_ref = payment_ref
        emails = [("confirmed", ticket, {})]
        self._record(ticket.event, emails)
        db.session.commit()
        self._send(ticket.event, emails)
        return ticket

    def fake_pay(self, user, ticket_id):
        """Dev stand-in for checkout until payment-service is connected (FAKE_PAYMENTS=true)."""
        if not current_app.config["FAKE_PAYMENTS"]:
            raise ApiError("Not found", 404)
        ticket = self.repo.get(_uuid(ticket_id, "Ticket"))
        if not ticket or str(ticket.user_id) != str(user.id):
            raise ApiError("Ticket not found", 404)
        return self.mark_paid(ticket.id, f"fake_{uuid.uuid4().hex[:12]}")

    # --- held seats that ran out ---

    def release_all_expired(self):
        """Run by the Celery beat job every minute."""
        released = 0
        for event_id in self.repo.events_with_expired_holds(utcnow()):
            event = self.events.get_for_update(event_id)
            emails = self._release_expired(event, utcnow())
            released += sum(1 for kind, _, _ in emails if kind == "hold_expired")
            self._record(event, emails)
            db.session.commit()
            self._send(event, emails)
        return released

    # --- the door: QR codes and check-in ---

    @staticmethod
    def _signer():
        return URLSafeSerializer(current_app.config["SECRET_KEY"], salt="evenza-ticket-qr")

    def qr_token(self, ticket):
        """What the QR code holds: the ticket id, signed so it can't be made up or edited."""
        return self._signer().dumps(str(ticket.id))

    def check_in(self, user, event_id, token=None, ticket_id=None):
        """Scan (token) or manual from the guest list (ticket_id). A second scan doesn't fail loudly —
        it returns already_checked_in with the time, so the person at the door knows what happened."""
        event = self.events.get(_uuid(event_id, "Event"))
        if not event or not (user.is_admin or str(event.creator_id) == str(user.id)):
            raise ApiError("Event not found", 404)

        if token is not None:
            try:
                ticket_id = self._signer().loads(token)
            except BadSignature as err:
                raise ApiError("That isn't an Evenza ticket", 400) from err
        ticket = self.repo.get_for_update(_uuid(ticket_id, "Ticket"))
        if not ticket or ticket.event_id != event.id:
            raise ApiError("This ticket is for a different event", 409)

        now = utcnow()
        opens = as_utc(event.starts_at) - timedelta(hours=current_app.config["CHECK_IN_OPENS_HOURS"])
        ends = as_utc(event.ends_at) if event.ends_at else as_utc(event.starts_at) + timedelta(hours=12)
        if event.status not in (EventStatus.APPROVED, EventStatus.COMPLETED) or now < opens or now > ends:
            raise ApiError(f"Check-in is open from {current_app.config['CHECK_IN_OPENS_HOURS']} hours before "
                           "the start until the event ends", 409)
        if ticket.checked_in_at:
            return ticket, "already_checked_in"
        if ticket.status != TicketStatus.CONFIRMED:
            raise ApiError(f"{ticket.user_name}'s ticket is {ticket.status.replace('_', ' ')}, not confirmed", 409,
                           {"guest": ticket.user_name, "status": ticket.status})

        ticket.checked_in_at = now
        ticket.checked_in_by = str(user.id)
        db.session.commit()
        return ticket, "checked_in"

    def door_summary(self, user, event_id):
        event = self.events.get(_uuid(event_id, "Event"))
        if not event or not (user.is_admin or str(event.creator_id) == str(user.id)):
            raise ApiError("Event not found", 404)
        counts = self.repo.counts(event.id)
        confirmed = counts.get(TicketStatus.CONFIRMED, 0)
        checked_in = self.repo.checked_in_count(event.id)
        started = as_utc(event.starts_at) <= utcnow()
        return event, {
            "confirmed": confirmed,
            "checked_in": checked_in,
            "not_arrived": max(confirmed - checked_in, 0),
            # only meaningful once the event has finished
            "no_shows": max(confirmed - checked_in, 0) if event.status == EventStatus.COMPLETED else None,
            "started": started,
        }, self.repo.recent_check_ins(event.id, 10)

    # --- reminders (Celery beat, every 5 minutes) ---

    def send_reminders(self):
        """24 h and 1 h before the start. Someone who joins 3 hours before only gets the 1 h one."""
        from app.modules.participants.models import Participant

        now = utcnow()
        sent = []
        for ticket in self.repo.due_reminders(now, timedelta(0), timedelta(hours=1), Participant.reminded_1h_at):
            ticket.reminded_1h_at = now
            ticket.reminded_24h_at = ticket.reminded_24h_at or now  # too late for the 24 h one
            sent.append(("reminder_1h", ticket, {}))
        for ticket in self.repo.due_reminders(now, timedelta(hours=1), timedelta(hours=24),
                                              Participant.reminded_24h_at):
            ticket.reminded_24h_at = now
            sent.append(("reminder_24h", ticket, {}))
        for kind, ticket, extra in sent:
            notify.ticket_notice(kind, ticket, ticket.event, **extra)
        db.session.commit()
        for kind, ticket, extra in sent:
            notify.ticket_email(kind, ticket, ticket.event, **extra)
        return len(sent)

    # --- host cancels the whole event (called by EventService.cancel inside its lock) ---

    def cancel_all(self, event, now):
        """Cancels every active ticket. Paid, confirmed tickets are marked for refund."""
        emails = []
        for ticket in self.repo.active(event.id):
            paid = ticket.status == TicketStatus.CONFIRMED and bool(ticket.payment_ref)
            ticket.status = TicketStatus.CANCELLED
            ticket.cancelled_at = now
            ticket.cancel_reason = "Event cancelled by the host"
            ticket.held_until = None
            ticket.refund_due = paid
            refund = " You'll get a full refund to your original payment method." if paid else ""
            emails.append(("event_cancelled", ticket, {"refund": refund}))
        return emails

    def paid_seat_count(self, event):
        return sum(1 for t in self.repo.active(event.id)
                   if t.status == TicketStatus.CONFIRMED and t.payment_ref)

    # --- reading ---

    def availability(self, event):
        counts = self.repo.counts(event.id)
        taken = sum(counts.get(s, 0) for s in TicketStatus.HOLDS_SEAT)
        return {"capacity": event.capacity, "taken": taken, "left": max(event.capacity - taken, 0),
                "waitlist": counts.get(TicketStatus.WAITLISTED, 0)}

    def my_ticket(self, user, event):
        if not user:
            return None
        return self.repo.active_for(event.id, _uuid(user.id, "User"))

    def waitlist_rank(self, ticket):
        return self.repo.waitlist_rank(ticket) if ticket.status == TicketStatus.WAITLISTED else None

    def list_participants(self, user, event_id, statuses, page, per_page):
        event = self.events.get(_uuid(event_id, "Event"))
        if not event or not (user.is_admin or str(event.creator_id) == str(user.id)):
            raise ApiError("Event not found", 404)
        return event, self.repo.list_for_event(event.id, statuses, page, per_page)

    def my_tickets(self, user, upcoming, statuses, page, per_page):
        return self.repo.list_for_user(_uuid(user.id, "User"), upcoming, statuses, utcnow(), page, per_page)

    # --- internals (caller holds the event lock) ---

    def _release_expired(self, event, now):
        emails = []
        for ticket in self.repo.expired_holds(event.id, now):
            ticket.status = TicketStatus.EXPIRED
            ticket.cancelled_at = now
            ticket.cancel_reason = "Payment window ran out"
            emails.append(("hold_expired", ticket, {}))
        if emails:
            db.session.flush()
            emails += self._promote_next(event, now)
        return emails

    def _promote_next(self, event, now):
        """Fills free seats from the front of the waitlist."""
        if event.status != EventStatus.APPROVED or as_utc(event.starts_at) <= now:
            return []
        emails = []
        while self.repo.seats_taken(event.id) < event.capacity:
            ticket = self.repo.next_waitlisted(event.id)
            if not ticket:
                break
            ticket.promoted_at = now
            if event.is_paid:
                hours = current_app.config["PROMOTION_HOLD_HOURS"]
                ticket.status = TicketStatus.PENDING_PAYMENT
                ticket.held_until = min(now + timedelta(hours=hours), as_utc(event.starts_at))
                emails.append(("promoted_pay", ticket, {}))
            else:
                ticket.status = TicketStatus.CONFIRMED
                ticket.confirmed_at = now
                emails.append(("promoted", ticket, {}))
            db.session.flush()
        return emails

    @staticmethod
    def _record(event, emails):
        """Bell notifications — same transaction as the change."""
        for kind, ticket, extra in emails:
            notify.ticket_notice(kind, ticket, event, **extra)

    @staticmethod
    def _send(event, emails):
        """Emails — queued after the commit."""
        for kind, ticket, extra in emails:
            notify.ticket_email(kind, ticket, event, **extra)


participant_service = ParticipantService()
