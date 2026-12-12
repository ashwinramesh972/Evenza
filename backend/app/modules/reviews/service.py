"""Reviews. Who can review: someone with a confirmed ticket, after the event has ended, who was checked in at
the door — or, if the host never used check-in for that event, anyone with a confirmed ticket."""

import uuid
from datetime import timedelta

from sqlalchemy.exc import IntegrityError

from app.extensions import db
from app.modules.events.models import EventStatus
from app.modules.events.repository import event_repository
from app.modules.reviews.repository import review_repository
from app.shared.errors import ApiError
from app.shared.models import as_utc, utcnow

MIN_REVIEWS_FOR_HOST_RATING = 3  # fewer than this and one bad night would decide auto-approval


def _uuid(value, what):
    try:
        return uuid.UUID(str(value))
    except ValueError as err:
        raise ApiError(f"{what} not found", 404) from err


class ReviewService:
    def __init__(self, repo=review_repository, events=event_repository):
        self.repo = repo
        self.events = events

    def _event(self, event_id):
        event = self.events.get(_uuid(event_id, "Event"))
        if not event or event.status not in (EventStatus.APPROVED, EventStatus.COMPLETED):
            raise ApiError("Event not found", 404)
        return event

    @staticmethod
    def _ended(event):
        end = as_utc(event.ends_at) if event.ends_at else as_utc(event.starts_at) + timedelta(hours=3)
        return event.status == EventStatus.COMPLETED or end <= utcnow()

    def why_not(self, user, event):
        """None if this person may review the event, otherwise the reason (shown in the UI)."""
        if not user:
            return "Log in to leave a review"
        if not self._ended(event):
            return "Reviews open after the event"
        ticket = self.repo.confirmed_ticket(event.id, _uuid(user.id, "User"))
        if not ticket:
            return "Only people who went can review"
        if not ticket.checked_in_at and self.repo.any_check_ins(event.id):
            return "Only people who were checked in at the door can review"
        return None

    def list(self, user, event_id, page, per_page):
        event = self._event(event_id)
        dist = self.repo.distribution(event.id)
        count = sum(dist.values())
        mine = self.repo.mine(event.id, _uuid(user.id, "User")) if user else None
        return {
            "summary": {
                "average": round(sum(r * n for r, n in dist.items()) / count, 2) if count else None,
                "count": count,
                "distribution": {str(r): dist.get(r, 0) for r in range(1, 6)},
            },
            "page": self.repo.for_event(event.id, page, per_page),
            "mine": mine,
            "cannot_review": None if mine else self.why_not(user, event),
        }

    def create(self, user, event_id, data):
        event = self._event(event_id)
        reason = self.why_not(user, event)
        if reason:
            raise ApiError(reason, 403)
        try:
            review = self.repo.add(event_id=event.id, host_id=event.creator_id, user_id=_uuid(user.id, "User"),
                                   user_name=user.name or "Guest", rating=data["rating"],
                                   comment=(data.get("comment") or "").strip() or None)
            db.session.commit()
        except IntegrityError as err:  # two tabs submitting at once: the unique constraint decides
            db.session.rollback()
            raise ApiError("You've already reviewed this event", 409) from err
        return review

    def update(self, user, review_id, data):
        review = self._own(user, review_id)
        if "rating" in data:
            review.rating = data["rating"]
        if "comment" in data:
            review.comment = (data["comment"] or "").strip() or None
        db.session.commit()
        return review

    def delete(self, user, review_id):
        review = self.repo.get(_uuid(review_id, "Review"))
        if not review or not (user.is_admin or str(review.user_id) == str(user.id)):
            raise ApiError("Review not found", 404)
        db.session.delete(review)
        db.session.commit()

    def _own(self, user, review_id):
        review = self.repo.get(_uuid(review_id, "Review"))
        if not review or str(review.user_id) != str(user.id):
            raise ApiError("Review not found", 404)
        return review

    def host_rating(self, host_id):
        avg, count = self.repo.host_average(host_id)
        return {"average": round(avg, 2) if avg is not None else None, "count": count}

    def host_rating_for_approval(self, host_id):
        avg, count = self.repo.host_average(host_id)
        return avg if count >= MIN_REVIEWS_FOR_HOST_RATING else None


review_service = ReviewService()
