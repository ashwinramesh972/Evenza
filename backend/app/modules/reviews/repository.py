from sqlalchemy import func

from app.extensions import db
from app.modules.participants.models import Participant, TicketStatus
from app.modules.reviews.models import Review


class ReviewRepository:
    def add(self, **fields):
        review = Review(**fields)
        db.session.add(review)
        db.session.flush()
        return review

    def get(self, review_id):
        return db.session.get(Review, review_id)

    def mine(self, event_id, user_id):
        return db.session.query(Review).filter_by(event_id=event_id, user_id=user_id).first()

    def for_event(self, event_id, page, per_page):
        return (db.session.query(Review).filter(Review.event_id == event_id)
                .order_by(Review.created_at.desc()).paginate(page=page, per_page=per_page, error_out=False))

    def distribution(self, event_id):
        rows = (db.session.query(Review.rating, func.count(Review.id))
                .filter(Review.event_id == event_id).group_by(Review.rating).all())
        return dict(rows)

    def host_average(self, host_id):
        avg, count = (db.session.query(func.avg(Review.rating), func.count(Review.id))
                      .filter(Review.host_id == host_id).one())
        return (float(avg) if avg is not None else None), count

    def confirmed_ticket(self, event_id, user_id):
        return (db.session.query(Participant)
                .filter(Participant.event_id == event_id, Participant.user_id == user_id,
                        Participant.status == TicketStatus.CONFIRMED).first())

    def any_check_ins(self, event_id):
        return db.session.query(Participant.id).filter(
            Participant.event_id == event_id, Participant.checked_in_at.isnot(None)).first() is not None


review_repository = ReviewRepository()
