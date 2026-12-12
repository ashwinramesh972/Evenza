import uuid

from app.extensions import db
from app.shared.models import TimestampMixin


class TicketStatus:
    CONFIRMED = "confirmed"              # has a seat
    PENDING_PAYMENT = "pending_payment"  # seat held until held_until, waiting for payment
    WAITLISTED = "waitlisted"            # event was full, in the queue
    CANCELLED = "cancelled"              # left, or the event was cancelled
    EXPIRED = "expired"                  # didn't pay in time, seat went to the next person

    HOLDS_SEAT = (CONFIRMED, PENDING_PAYMENT)
    ACTIVE = (CONFIRMED, PENDING_PAYMENT, WAITLISTED)
    ALL = (CONFIRMED, PENDING_PAYMENT, WAITLISTED, CANCELLED, EXPIRED)


class Participant(TimestampMixin, db.Model):
    """One person's place at one event: a seat, a held seat or a waitlist spot.

    A person can only have one *active* row per event (checked in the service under the
    event's row lock). Leaving and joining again creates a new row, so the history stays.
    """

    __tablename__ = "participants"

    id = db.Column(db.Uuid, primary_key=True, default=uuid.uuid4)
    event_id = db.Column(db.Uuid, db.ForeignKey("events.id", ondelete="CASCADE"), nullable=False, index=True)
    user_id = db.Column(db.Uuid, nullable=False, index=True)  # auth-service user id
    # copied from the token so the host's guest list and emails don't need auth-service
    user_name = db.Column(db.String(150), nullable=False)
    user_email = db.Column(db.String(255))

    status = db.Column(db.String(16), nullable=False, index=True)
    waitlist_position = db.Column(db.Integer)  # queue order; lower goes first
    held_until = db.Column(db.DateTime(timezone=True))  # for pending_payment
    promoted_at = db.Column(db.DateTime(timezone=True))
    confirmed_at = db.Column(db.DateTime(timezone=True))
    payment_ref = db.Column(db.String(120))
    refund_due = db.Column(db.Boolean, nullable=False, default=False)  # paid, then the host cancelled

    cancelled_at = db.Column(db.DateTime(timezone=True))
    cancel_reason = db.Column(db.String(300))

    checked_in_at = db.Column(db.DateTime(timezone=True))  # scanned at the door
    checked_in_by = db.Column(db.String(64))  # who scanned it (host / admin user id)
    reminded_24h_at = db.Column(db.DateTime(timezone=True))
    reminded_1h_at = db.Column(db.DateTime(timezone=True))

    event = db.relationship("Event")
