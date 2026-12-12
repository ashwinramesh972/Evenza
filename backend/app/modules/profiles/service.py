import uuid

from app.extensions import db
from app.modules.profiles.repository import profile_repository
from app.shared.errors import ApiError
from app.shared.models import utcnow


def _uuid(value):
    try:
        return uuid.UUID(str(value))
    except ValueError as err:
        raise ApiError("Profile not found", 404) from err


class ProfileService:
    def __init__(self, repo=profile_repository):
        self.repo = repo

    def mine(self, user):
        """Creates the row on first use and keeps the name in step with auth-service."""
        profile = self.repo.get(_uuid(user.id))
        name = user.name or user.email or "Evenza user"
        if not profile:
            profile = self.repo.add(user_id=_uuid(user.id), display_name=name, member_since=user.joined_at)
            db.session.commit()
        elif profile.display_name != name or (user.joined_at and not profile.member_since):
            profile.display_name = name
            profile.member_since = profile.member_since or user.joined_at
            db.session.commit()
        return profile

    def update(self, user, data):
        profile = self.mine(user)
        for field in ("bio", "city"):
            if field in data:
                value = (data[field] or "").strip()
                setattr(profile, field, value or None)
        db.session.commit()
        return profile

    def public(self, user_id):
        """A host's page. Works for people who never opened their profile, as long as they've hosted."""
        from app.modules.reviews.service import review_service

        uid = _uuid(user_id)
        profile = self.repo.get(uid)
        name = profile.display_name if profile else self.repo.latest_creator_name(uid)
        if not name:
            raise ApiError("Profile not found", 404)
        counts = self.repo.hosted_counts(uid)
        rating = review_service.host_rating(uid)
        now = utcnow()
        return {
            "user_id": uid,
            "display_name": name,
            "bio": profile.bio if profile else None,
            "city": profile.city if profile else None,
            "member_since": profile.member_since if profile else None,
            "events_hosted": sum(counts.values()),
            "rating": rating,
            "upcoming": self.repo.public_events(uid, True, now, 6),
            "past": self.repo.public_events(uid, False, now, 6),
        }


profile_service = ProfileService()
