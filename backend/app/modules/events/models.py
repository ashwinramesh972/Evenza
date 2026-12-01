import uuid

from app.extensions import db
from app.shared.models import TimestampMixin

EVENT_TYPES = ("meetup", "class", "workshop", "concert", "party", "sports", "movie", "conference", "other")


class EventStatus:
    DRAFT = "draft"          # being written, only the host sees it
    PENDING = "pending"      # submitted, waiting for an admin (some auto-check failed)
    APPROVED = "approved"    # live
    REJECTED = "rejected"    # admin said no — host can edit and resubmit
    CANCELLED = "cancelled"  # host cancelled
    COMPLETED = "completed"  # date has passed

    EDITABLE = (DRAFT, REJECTED)
    ALL = (DRAFT, PENDING, APPROVED, REJECTED, CANCELLED, COMPLETED)


class Event(TimestampMixin, db.Model):
    __tablename__ = "events"

    id = db.Column(db.Uuid, primary_key=True, default=uuid.uuid4)
    creator_id = db.Column(db.Uuid, nullable=False, index=True)  # auth-service user id
    creator_name = db.Column(db.String(150), nullable=False)  # copied from the token at creation
    # from the token's joined_at, used by the account-age check
    creator_joined_at = db.Column(db.DateTime(timezone=True))

    title = db.Column(db.String(150), nullable=False)
    description = db.Column(db.Text, nullable=False, default="")
    type = db.Column(db.String(20), nullable=False, default="other", index=True)
    starts_at = db.Column(db.DateTime(timezone=True), nullable=False, index=True)
    ends_at = db.Column(db.DateTime(timezone=True))
    venue = db.Column(db.String(200), nullable=False)
    city = db.Column(db.String(80), nullable=False, index=True)

    capacity = db.Column(db.Integer, nullable=False)
    is_paid = db.Column(db.Boolean, nullable=False, default=False)
    price = db.Column(db.Numeric(10, 2))
    currency = db.Column(db.String(3), nullable=False, default="INR")

    visibility = db.Column(db.String(10), nullable=False, default="public")  # public | private
    code = db.Column(db.String(8), unique=True, index=True)  # set for private events

    status = db.Column(db.String(12), nullable=False, default=EventStatus.DRAFT, index=True)
    submitted_at = db.Column(db.DateTime(timezone=True))
    decided_at = db.Column(db.DateTime(timezone=True))
    decided_by = db.Column(db.String(64))  # "auto" or the admin's user id
    rejection_reason = db.Column(db.String(500))
    cancelled_at = db.Column(db.DateTime(timezone=True))
    cancel_reason = db.Column(db.String(500))
    # what the host owes for a late cancellation of a paid event (charged in step 5)
    cancellation_fee = db.Column(db.Numeric(10, 2))
    completed_at = db.Column(db.DateTime(timezone=True))
    deleted_at = db.Column(db.DateTime(timezone=True))

    checks = db.relationship("EventReviewCheck", back_populates="event", cascade="all, delete-orphan",
                             order_by="EventReviewCheck.position")

    @property
    def is_private(self):
        return self.visibility == "private"
