from app.extensions import db
from app.shared.models import TimestampMixin


class Profile(TimestampMixin, db.Model):
    """What Evenza keeps about a person. Identity (email, name, roles, bans) lives in auth-service;
    the name here is a copy from the token, refreshed whenever the person uses their profile."""

    __tablename__ = "profiles"

    user_id = db.Column(db.Uuid, primary_key=True)
    display_name = db.Column(db.String(150), nullable=False)
    bio = db.Column(db.String(300))
    city = db.Column(db.String(80))
    member_since = db.Column(db.DateTime(timezone=True))  # joined_at from the token
