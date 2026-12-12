import uuid

from app.extensions import db
from app.shared.models import TimestampMixin


class Review(TimestampMixin, db.Model):
    """1–5 stars from someone who went to the event. One per person per event."""

    __tablename__ = "reviews"

    id = db.Column(db.Uuid, primary_key=True, default=uuid.uuid4)
    event_id = db.Column(db.Uuid, db.ForeignKey("events.id", ondelete="CASCADE"), nullable=False, index=True)
    host_id = db.Column(db.Uuid, nullable=False, index=True)  # copied from the event: fast host averages
    user_id = db.Column(db.Uuid, nullable=False)
    user_name = db.Column(db.String(150), nullable=False)
    rating = db.Column(db.SmallInteger, nullable=False)
    comment = db.Column(db.String(1000))

    __table_args__ = (
        db.UniqueConstraint("event_id", "user_id", name="uq_reviews_event_user"),
        db.CheckConstraint("rating BETWEEN 1 AND 5", name="ck_reviews_rating"),
    )
