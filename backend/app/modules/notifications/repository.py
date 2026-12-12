from sqlalchemy import func

from app.extensions import db
from app.modules.notifications.models import Notification


class NotificationRepository:
    def add(self, **fields):
        note = Notification(**fields)
        db.session.add(note)
        return note

    def for_user(self, user_id, unread_only, page, per_page):
        query = db.session.query(Notification).filter(Notification.user_id == user_id)
        if unread_only:
            query = query.filter(Notification.read_at.is_(None))
        query = query.order_by(Notification.created_at.desc(), Notification.id.desc())
        return query.paginate(page=page, per_page=per_page, error_out=False)

    def unread_count(self, user_id):
        return (db.session.query(func.count(Notification.id))
                .filter(Notification.user_id == user_id, Notification.read_at.is_(None)).scalar())

    def get(self, note_id):
        return db.session.get(Notification, note_id)

    def mark_all_read(self, user_id, now):
        return (db.session.query(Notification)
                .filter(Notification.user_id == user_id, Notification.read_at.is_(None))
                .update({Notification.read_at: now}, synchronize_session=False))


notification_repository = NotificationRepository()
