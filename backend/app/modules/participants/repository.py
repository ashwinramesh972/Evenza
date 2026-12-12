from sqlalchemy import asc, desc, func

from app.extensions import db
from app.modules.events.models import Event
from app.modules.participants.models import Participant, TicketStatus


class ParticipantRepository:
    def add(self, **fields):
        participant = Participant(**fields)
        db.session.add(participant)
        db.session.flush()
        return participant

    def get(self, participant_id):
        return db.session.get(Participant, participant_id)

    def get_for_update(self, participant_id):
        return db.session.query(Participant).filter(Participant.id == participant_id).with_for_update().first()

    def checked_in_count(self, event_id):
        return (db.session.query(func.count(Participant.id))
                .filter(Participant.event_id == event_id, Participant.checked_in_at.isnot(None)).scalar())

    def recent_check_ins(self, event_id, limit):
        return (db.session.query(Participant)
                .filter(Participant.event_id == event_id, Participant.checked_in_at.isnot(None))
                .order_by(desc(Participant.checked_in_at)).limit(limit).all())

    def due_reminders(self, now, window_start, window_end, sent_column):
        """Confirmed tickets for live events starting in (window_start, window_end] that haven't had this reminder."""
        return (db.session.query(Participant).join(Event, Event.id == Participant.event_id)
                .filter(Participant.status == TicketStatus.CONFIRMED, sent_column.is_(None),
                        Event.status == "approved", Event.deleted_at.is_(None),
                        Event.starts_at > now + window_start, Event.starts_at <= now + window_end)
                .with_for_update(of=Participant).all())

    def active_for(self, event_id, user_id):
        return (db.session.query(Participant)
                .filter(Participant.event_id == event_id, Participant.user_id == user_id,
                        Participant.status.in_(TicketStatus.ACTIVE))
                .first())

    def active(self, event_id):
        return (db.session.query(Participant)
                .filter(Participant.event_id == event_id, Participant.status.in_(TicketStatus.ACTIVE))
                .all())

    def seats_taken(self, event_id):
        return (db.session.query(func.count(Participant.id))
                .filter(Participant.event_id == event_id, Participant.status.in_(TicketStatus.HOLDS_SEAT))
                .scalar())

    def counts(self, event_id):
        rows = (db.session.query(Participant.status, func.count(Participant.id))
                .filter(Participant.event_id == event_id).group_by(Participant.status).all())
        return dict(rows)

    def next_waitlisted(self, event_id):
        return (db.session.query(Participant)
                .filter(Participant.event_id == event_id, Participant.status == TicketStatus.WAITLISTED)
                .order_by(asc(Participant.waitlist_position), asc(Participant.created_at))
                .first())

    def last_waitlist_position(self, event_id):
        return (db.session.query(func.max(Participant.waitlist_position))
                .filter(Participant.event_id == event_id).scalar()) or 0

    def waitlist_rank(self, participant):
        """1-based place in the queue right now."""
        ahead = (db.session.query(func.count(Participant.id))
                 .filter(Participant.event_id == participant.event_id,
                         Participant.status == TicketStatus.WAITLISTED,
                         Participant.waitlist_position < participant.waitlist_position)
                 .scalar())
        return ahead + 1

    def expired_holds(self, event_id, now):
        return (db.session.query(Participant)
                .filter(Participant.event_id == event_id, Participant.status == TicketStatus.PENDING_PAYMENT,
                        Participant.held_until <= now)
                .all())

    def events_with_expired_holds(self, now):
        rows = (db.session.query(Participant.event_id)
                .filter(Participant.status == TicketStatus.PENDING_PAYMENT, Participant.held_until <= now)
                .distinct().all())
        return [r[0] for r in rows]

    def list_for_event(self, event_id, statuses, page, per_page):
        query = db.session.query(Participant).filter(Participant.event_id == event_id)
        if statuses:
            query = query.filter(Participant.status.in_(statuses))
        query = query.order_by(asc(Participant.status), asc(Participant.waitlist_position),
                               asc(Participant.created_at))
        return query.paginate(page=page, per_page=per_page, error_out=False)

    def list_for_user(self, user_id, upcoming, statuses, now, page, per_page):
        query = (db.session.query(Participant).join(Event, Event.id == Participant.event_id)
                 .filter(Participant.user_id == user_id, Event.deleted_at.is_(None)))
        if statuses:
            query = query.filter(Participant.status.in_(statuses))
        if upcoming is True:
            query = query.filter(Event.starts_at >= now).order_by(asc(Event.starts_at))
        elif upcoming is False:
            query = query.filter(Event.starts_at < now).order_by(desc(Event.starts_at))
        else:
            query = query.order_by(desc(Event.starts_at))
        return query.paginate(page=page, per_page=per_page, error_out=False)


participant_repository = ParticipantRepository()
