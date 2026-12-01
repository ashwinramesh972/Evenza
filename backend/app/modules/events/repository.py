from datetime import timedelta

from sqlalchemy import asc, desc, func, or_

from app.extensions import db
from app.modules.events.models import Event, EventStatus
from app.shared.models import as_utc


class EventRepository:
    SORT_FIELDS = {
        "starts_at": Event.starts_at,
        "created_at": Event.created_at,
        "title": Event.title,
        "city": Event.city,
        "capacity": Event.capacity,
        "price": Event.price,
        "status": Event.status,
        "submitted_at": Event.submitted_at,
    }

    def _base(self):
        return db.session.query(Event).filter(Event.deleted_at.is_(None))

    def get(self, event_id):
        return self._base().filter(Event.id == event_id).first()

    def get_for_update(self, event_id):
        """Row lock so two admins (or admin + host) can't change the same event at once."""
        return self._base().filter(Event.id == event_id).with_for_update().first()

    def get_by_code(self, code):
        return self._base().filter(Event.code == code.upper()).first()

    def code_exists(self, code):
        return db.session.query(Event.id).filter(Event.code == code).first() is not None

    def create(self, **fields):
        event = Event(**fields)
        db.session.add(event)
        db.session.flush()
        return event

    def _apply_filters(self, query, f):
        if f.get("q"):
            like = f"%{f['q']}%"
            query = query.filter(or_(Event.title.ilike(like), Event.description.ilike(like), Event.venue.ilike(like)))
        if f.get("type"):
            query = query.filter(Event.type == f["type"])
        if f.get("city"):
            query = query.filter(func.lower(Event.city) == f["city"].lower())
        if f.get("is_paid") is not None:
            query = query.filter(Event.is_paid.is_(f["is_paid"]))
        if f.get("from"):
            query = query.filter(Event.starts_at >= f["from"])
        if f.get("to"):
            query = query.filter(Event.starts_at <= f["to"])
        if f.get("status"):
            query = query.filter(Event.status.in_(f["status"]))
        return query

    def _paginate(self, query, sort, order, page, per_page, default_sort):
        column = self.SORT_FIELDS.get(sort, self.SORT_FIELDS[default_sort])
        query = query.order_by(desc(column) if order == "desc" else asc(column), Event.id)
        return query.paginate(page=page, per_page=per_page, error_out=False)

    def list_public(self, filters, sort, order, page, per_page, now):
        query = self._base().filter(Event.status == EventStatus.APPROVED, Event.visibility == "public",
                                    Event.starts_at >= now)
        return self._paginate(self._apply_filters(query, filters), sort, order, page, per_page, "starts_at")

    def list_by_creator(self, creator_id, filters, sort, order, page, per_page):
        query = self._base().filter(Event.creator_id == creator_id)
        return self._paginate(self._apply_filters(query, filters), sort, order, page, per_page, "starts_at")

    def list_all(self, filters, sort, order, page, per_page):
        return self._paginate(self._apply_filters(self._base(), filters), sort, order, page, per_page, "submitted_at")

    def count_by_status(self, creator_id=None):
        query = db.session.query(Event.status, func.count(Event.id)).filter(Event.deleted_at.is_(None))
        if creator_id:
            query = query.filter(Event.creator_id == creator_id)
        return dict(query.group_by(Event.status).all())

    def live_started_before(self, moment):
        return self._base().filter(Event.status == EventStatus.APPROVED, Event.starts_at < moment).all()

    # --- for the approval checks ---

    def creator_history(self, creator_id, exclude_id):
        rows = (db.session.query(Event.status, func.count(Event.id))
                .filter(Event.creator_id == creator_id, Event.id != exclude_id, Event.deleted_at.is_(None),
                        or_(Event.decided_by.isnot(None), Event.status == EventStatus.CANCELLED))
                .group_by(Event.status).all())
        counts = dict(rows)
        approved = counts.get(EventStatus.APPROVED, 0) + counts.get(EventStatus.COMPLETED, 0)
        return approved, counts.get(EventStatus.REJECTED, 0)

    def recent_cancellations(self, creator_id, since):
        rows = (self._base().filter(Event.creator_id == creator_id, Event.status == EventStatus.CANCELLED,
                                    Event.cancelled_at >= since)
                .order_by(desc(Event.cancelled_at)).all())
        return [(e.title, e.cancelled_at) for e in rows]

    def overlapping(self, event, start, end, default_hours=2):
        """Other live or pending events by the same host whose time overlaps [start, end]."""
        candidates = (self._base()
                      .filter(Event.creator_id == event.creator_id, Event.id != event.id,
                              Event.status.in_([EventStatus.PENDING, EventStatus.APPROVED]),
                              Event.starts_at < end,
                              Event.starts_at > start - timedelta(hours=24))
                      .all())
        hits = []
        for other in candidates:
            o_start = other.starts_at
            o_end = other.ends_at or (o_start + timedelta(hours=default_hours))
            if as_utc(o_start) < end and as_utc(o_end) > start:
                hits.append((other.title, other.starts_at))
        return hits



event_repository = EventRepository()
