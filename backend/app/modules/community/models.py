import uuid

from app.extensions import db
from app.shared.models import TimestampMixin, utcnow


class Post(TimestampMixin, db.Model):
    """A post in the community feed, optionally about an event. Deleting hides it (deleted_at)."""

    __tablename__ = "posts"

    id = db.Column(db.Uuid, primary_key=True, default=uuid.uuid4)
    user_id = db.Column(db.Uuid, nullable=False, index=True)
    user_name = db.Column(db.String(150), nullable=False)
    body = db.Column(db.String(500), nullable=False)
    event_id = db.Column(db.Uuid, db.ForeignKey("events.id", ondelete="SET NULL"), index=True)
    edited_at = db.Column(db.DateTime(timezone=True))
    deleted_at = db.Column(db.DateTime(timezone=True))

    event = db.relationship("Event")


class PostLike(db.Model):
    __tablename__ = "post_likes"

    post_id = db.Column(db.Uuid, db.ForeignKey("posts.id", ondelete="CASCADE"), primary_key=True)
    user_id = db.Column(db.Uuid, primary_key=True)
    created_at = db.Column(db.DateTime(timezone=True), nullable=False, default=utcnow)


class Comment(db.Model):
    __tablename__ = "comments"

    id = db.Column(db.Uuid, primary_key=True, default=uuid.uuid4)
    post_id = db.Column(db.Uuid, db.ForeignKey("posts.id", ondelete="CASCADE"), nullable=False, index=True)
    user_id = db.Column(db.Uuid, nullable=False)
    user_name = db.Column(db.String(150), nullable=False)
    body = db.Column(db.String(250), nullable=False)
    created_at = db.Column(db.DateTime(timezone=True), nullable=False, default=utcnow)
    deleted_at = db.Column(db.DateTime(timezone=True))
