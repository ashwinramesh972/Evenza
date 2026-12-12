import uuid

from app.extensions import db
from app.modules.notifications.repository import notification_repository
from app.shared.errors import ApiError
from app.shared.models import utcnow


class NotificationService:
    def __init__(self, repo=notification_repository):
        self.repo = repo

    def add(self, user_id, type, title, body=None, link=None):
        """Adds a notification to the current transaction — the caller commits."""
        return self.repo.add(user_id=uuid.UUID(str(user_id)), type=type, title=title[:200],
                             body=body[:500] if body else None, link=link)

    def list(self, user, unread_only, page, per_page):
        return self.repo.for_user(uuid.UUID(str(user.id)), unread_only, page, per_page)

    def unread_count(self, user):
        return self.repo.unread_count(uuid.UUID(str(user.id)))

    def mark_read(self, user, note_id):
        note = self.repo.get(note_id)
        if not note or str(note.user_id) != str(user.id):
            raise ApiError("Notification not found", 404)
        if not note.read_at:
            note.read_at = utcnow()
            db.session.commit()
        return note

    def mark_all_read(self, user):
        count = self.repo.mark_all_read(uuid.UUID(str(user.id)), utcnow())
        db.session.commit()
        return count


notification_service = NotificationService()
