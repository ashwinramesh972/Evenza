from flask import Blueprint

from app.modules.reviews.controller import review_controller
from app.shared.auth import optional_auth, require_auth

reviews_bp = Blueprint("reviews", __name__)


@reviews_bp.get("/events/<event_id>/reviews")
@optional_auth
def list_reviews(event_id):
    return review_controller.list(event_id)


@reviews_bp.post("/events/<event_id>/reviews")
@require_auth()
def create_review(event_id):
    return review_controller.create(event_id)


@reviews_bp.patch("/reviews/<review_id>")
@require_auth()
def update_review(review_id):
    return review_controller.update(review_id)


@reviews_bp.delete("/reviews/<review_id>")
@require_auth()
def delete_review(review_id):
    """The author, or an admin (moderation)."""
    return review_controller.delete(review_id)
