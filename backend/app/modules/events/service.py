import secrets
import uuid
from datetime import timedelta
from decimal import Decimal

from flask import current_app

from app.extensions import db
from app.modules.approvals.service import approval_service
from app.modules.events import cancellation as policy
from app.modules.events.models import EventStatus
from app.modules.events.repository import event_repository
from app.modules.events.schemas import EventInputSchema
from app.shared.errors import ApiError
from app.shared.models import as_utc, utcnow
from app.shared.validation import load

CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"  # no 0/O, 1/I — easy to read out loud


def _uuid(value, what="Event"):
    try:
        return uuid.UUID(str(value))
    except ValueError as err:
        raise ApiError(f"{what} not found", 404) from err


class EventService:
    def __init__(self, repo=event_repository, approvals=approval_service):
        self.repo = repo
        self.approvals = approvals

    # --- reading ---

    def list_public(self, filters, sort, order, page, per_page):
        return self.repo.list_public(filters, sort, order, page, per_page, now=utcnow())

    def list_mine(self, user, filters, sort, order, page, per_page):
        return self.repo.list_by_creator(_uuid(user.id, "User"), filters, sort, order, page, per_page)

    def my_summary(self, user):
        counts = self.repo.count_by_status(_uuid(user.id, "User"))
        return {status: counts.get(status, 0) for status in EventStatus.ALL}

    def get_visible(self, event_id, user=None, allow_private=False):
        """Live public events are visible to everyone; anything else only to its host and admins.
        allow_private: when opened by id, private events are visible too (the id is only handed out via the code),
        and so are cancelled ones, so ticket holders can see what happened."""
        event = self.repo.get(_uuid(event_id))
        if not event:
            raise ApiError("Event not found", 404)
        if self._can_manage(event, user):
            return event, True
        if allow_private and event.status in (EventStatus.APPROVED, EventStatus.COMPLETED, EventStatus.CANCELLED):
            return event, False
        if event.status in (EventStatus.APPROVED, EventStatus.COMPLETED) and not event.is_private:
            return event, False
        raise ApiError("Event not found", 404)

    def get_by_code(self, code):
        event = self.repo.get_by_code(code.strip())
        if not event or event.status not in (EventStatus.APPROVED, EventStatus.COMPLETED):
            raise ApiError("No event with that code", 404)
        return event

    # --- writing ---

    def create(self, user, data):
        fields = {**data}
        self._check_future(fields["starts_at"])
        self._normalise_price(fields)
        try:
            event = self.repo.create(
                creator_id=_uuid(user.id, "User"),
                creator_name=user.name or user.email or "Host",
                creator_joined_at=user.joined_at,
                currency=current_app.config["DEFAULT_CURRENCY"],
                status=EventStatus.DRAFT,
                code=self._new_code() if fields.get("visibility") == "private" else None,
                **fields,
            )
            db.session.commit()
        except Exception:
            db.session.rollback()
            raise
        return event

    def update(self, user, event_id, data):
        event = self._owned(user, event_id, lock=True)
        if event.status not in EventStatus.EDITABLE:
            raise ApiError(f"You can only edit drafts or rejected events (this one is {event.status})", 409)

        # validate the merged result, so e.g. a new end time is checked against the old start time
        current = {k: getattr(event, k) for k in EventInputSchema().fields}
        merged = {**current, **data}
        load(EventInputSchema(), {k: _jsonable(v) for k, v in merged.items()})
        if "starts_at" in data:
            self._check_future(data["starts_at"])

        for key, value in data.items():
            setattr(event, key, value)
        self._normalise_price(event)
        if event.visibility == "private" and not event.code:
            event.code = self._new_code()
        if event.visibility == "public":
            event.code = None
        db.session.commit()
        return event

    def delete(self, user, event_id):
        event = self._owned(user, event_id, lock=True)
        if event.status != EventStatus.DRAFT:
            raise ApiError("Only drafts can be deleted — cancel the event instead", 409)
        event.deleted_at = utcnow()
        db.session.commit()

    def submit(self, user, event_id):
        """Send for review. All checks run; everything passing = approved straight away."""
        event = self._owned(user, event_id, lock=True)
        if event.status not in EventStatus.EDITABLE:
            raise ApiError(f"This event is already {event.status}", 409)
        self._check_future(event.starts_at)
        if user.joined_at and not event.creator_joined_at:
            event.creator_joined_at = user.joined_at
        self.approvals.seed_rules()
        event.submitted_at = utcnow()
        event.rejection_reason = None
        self.approvals.review(event)
        db.session.commit()
        return event

    def cancel_preview(self, user, event_id):
        """What cancelling would mean right now — shown in the confirm dialog."""
        event = self._owned(user, event_id)
        self._check_cancellable(event)
        return self._cancel_terms(user, event, utcnow(), counting_this=True)

    def cancel(self, user, event_id, reason=None):
        from app.modules.participants.service import participant_service

        now = utcnow()
        event = self._owned(user, event_id, lock=True)
        self._check_cancellable(event)
        terms = self._cancel_terms(user, event, now, counting_this=True)

        emails = participant_service.cancel_all(event, now)
        event.status = EventStatus.CANCELLED
        event.cancelled_at = now
        event.cancel_reason = reason or None
        event.cancellation_fee = terms["fee"] if terms["fee"] else None
        if terms["flagged"]:
            self.approvals.flag_host(event, terms["cancellations"])
        participant_service._record(event, emails)
        db.session.commit()

        participant_service._send(event, emails)
        terms["attendees_notified"] = len(emails)
        return event, terms

    def complete_past(self):
        """Celery beat: approved events that have ended become completed."""
        now = utcnow()
        done = 0
        for event in self.repo.live_started_before(now - timedelta(hours=1)):
            end = as_utc(event.ends_at) if event.ends_at else as_utc(event.starts_at) + timedelta(hours=3)
            if end <= now:
                event.status = EventStatus.COMPLETED
                event.completed_at = now
                done += 1
        db.session.commit()
        return done

    def _check_cancellable(self, event):
        if event.status not in (EventStatus.PENDING, EventStatus.APPROVED):
            raise ApiError(f"A {event.status} event can't be cancelled", 409)
        if as_utc(event.starts_at) <= utcnow():
            raise ApiError("This event has already started", 409)

    def _cancel_terms(self, user, event, now, counting_this):
        """Fee and strikes apply when the host cancels their own live event — not when an admin
        cancels it, and not for an event that was never approved (nobody could join it)."""
        from app.modules.participants.service import participant_service

        hours_left = (as_utc(event.starts_at) - now).total_seconds() / 3600
        by_host = str(event.creator_id) == str(user.id)
        counts = by_host and event.status == EventStatus.APPROVED
        paid_seats = participant_service.paid_seat_count(event) if event.is_paid else 0
        percent, fee = policy.cancellation_fee(event.price, paid_seats, hours_left) if counts else (0, Decimal("0.00"))

        since = now - timedelta(days=policy.STRIKE_WINDOW_DAYS)
        previous = len(self.repo.recent_cancellations(event.creator_id, since))
        total = previous + (1 if counts and counting_this else 0)
        notice = policy.strike_notice(total) if counts else None
        attendees = participant_service.availability(event)
        return {
            "hours_left": round(hours_left, 1),
            "fee_percent": percent,
            "fee": fee,
            "currency": event.currency,
            "ticket_price": event.price,
            "paid_seats": paid_seats,
            "attendees": attendees["taken"] + attendees["waitlist"],
            "cancellations": total,
            "warning": notice,
            "flagged": bool(counts and total >= policy.FLAG_AT),
        }

    # --- helpers ---

    def _can_manage(self, event, user):
        return bool(user) and (user.is_admin or str(event.creator_id) == str(user.id))

    def _owned(self, user, event_id, lock=False):
        event_uuid = _uuid(event_id)
        event = self.repo.get_for_update(event_uuid) if lock else self.repo.get(event_uuid)
        if not event or not self._can_manage(event, user):
            raise ApiError("Event not found", 404)
        return event

    @staticmethod
    def _check_future(starts_at):
        if as_utc(starts_at) <= utcnow():
            raise ApiError("Validation failed", 422, {"starts_at": ["Pick a time in the future."]})

    @staticmethod
    def _normalise_price(target):
        get = target.get if isinstance(target, dict) else lambda k: getattr(target, k)
        if not get("is_paid"):
            if isinstance(target, dict):
                target["price"] = None
            else:
                target.price = None

    def _new_code(self):
        for _ in range(20):
            code = "".join(secrets.choice(CODE_ALPHABET) for _ in range(6))
            if not self.repo.code_exists(code):
                return code
        raise ApiError("Couldn't create an event code, try again", 500)


def _jsonable(value):
    if hasattr(value, "isoformat"):
        return as_utc(value).isoformat()
    if value is not None and type(value).__name__ == "Decimal":
        return str(value)
    return value


event_service = EventService()
