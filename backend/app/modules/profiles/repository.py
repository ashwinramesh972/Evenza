from sqlalchemy import func

from app.extensions import db
from app.modules.events.models import Event, EventStatus
from app.modules.profiles.models import Profile


class ProfileRepository:
    def get(self, user_id):
        return db.session.get(Profile, user_id)

    def add(self, **fields):
        profile = Profile(**fields)
        db.session.add(profile)
        return profile

    def hosted_counts(self, user_id):
        rows = (db.session.query(Event.status, func.count(Event.id))
                .filter(Event.creator_id == user_id, Event.deleted_at.is_(None),
                        Event.status.in_((EventStatus.APPROVED, EventStatus.COMPLETED)))
                .group_by(Event.status).all())
        return dict(rows)

    def public_events(self, user_id, upcoming, now, limit):
        query = db.session.query(Event).filter(Event.creator_id == user_id, Event.deleted_at.is_(None),
                                               Event.visibility == "public")
        if upcoming:
            query = query.filter(Event.status == EventStatus.APPROVED, Event.starts_at >= now).order_by(Event.starts_at)
        else:
            query = query.filter(Event.status == EventStatus.COMPLETED).order_by(Event.starts_at.desc())
        return query.limit(limit).all()

    def latest_creator_name(self, user_id):
        event = (db.session.query(Event).filter(Event.creator_id == user_id)
                 .order_by(Event.created_at.desc()).first())
        return event.creator_name if event else None


profile_repository = ProfileRepository()
