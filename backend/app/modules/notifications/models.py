from app.extensions import db
from app.shared.models import utcnow


class Notification(db.Model):
    """In-app notification (the bell). Written in the same transaction as the change it's about."""

    __tablename__ = "notifications"

    id = db.Column(db.BigInteger().with_variant(db.Integer, "sqlite"), primary_key=True)
    user_id = db.Column(db.Uuid, nullable=False)
    type = db.Column(db.String(40), nullable=False)
    title = db.Column(db.String(200), nullable=False)
    body = db.Column(db.String(500))
    link = db.Column(db.String(300))  # path in the app, e.g. /events/<id>
    read_at = db.Column(db.DateTime(timezone=True))
    created_at = db.Column(db.DateTime(timezone=True), nullable=False, default=utcnow)

    __table_args__ = (db.Index("ix_notifications_user_created", "user_id", "created_at"),)
