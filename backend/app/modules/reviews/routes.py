from flask import Blueprint, g, request
from marshmallow import EXCLUDE, Schema, fields, validate

from app.modules.reviews.service import review_service
from app.shared.auth import optional_auth, require_auth
from app.shared.pagination import page_meta, parse_list_args
from app.shared.response import api_response
from app.shared.validation import load

reviews_bp = Blueprint("reviews", __name__)


class ReviewInSchema(Schema):
    class Meta:
        unknown = EXCLUDE

    rating = fields.Integer(required=True, validate=validate.Range(min=1, max=5))
    comment = fields.String(allow_none=True, validate=validate.Length(max=1000))


class ReviewSchema(Schema):
    id = fields.UUID()
    event_id = fields.UUID()
    user_id = fields.UUID()
    user_name = fields.String()
    rating = fields.Integer()
    comment = fields.String(allow_none=True)
    created_at = fields.DateTime()
    updated_at = fields.DateTime()


review_schema = ReviewSchema()


@reviews_bp.get("/events/<event_id>/reviews")
@optional_auth
def list_reviews(event_id):
    params = parse_list_args(request.args)
    data = review_service.list(g.user, event_id, params["page"], params["per_page"])
    return api_response("success", "Reviews", {
        "summary": data["summary"],
        "reviews": ReviewSchema(many=True).dump(data["page"].items),
        "my_review": review_schema.dump(data["mine"]) if data["mine"] else None,
        "cannot_review": data["cannot_review"],
        "pagination": page_meta(data["page"]),
    })


@reviews_bp.post("/events/<event_id>/reviews")
@require_auth()
def create_review(event_id):
    data = load(ReviewInSchema(), request.get_json(silent=True))
    return api_response("success", "Thanks for the review", review_schema.dump(
        review_service.create(g.user, event_id, data)), 201)


@reviews_bp.patch("/reviews/<review_id>")
@require_auth()
def update_review(review_id):
    data = load(ReviewInSchema(partial=True), request.get_json(silent=True))
    return api_response("success", "Review updated", review_schema.dump(review_service.update(g.user, review_id, data)))


@reviews_bp.delete("/reviews/<review_id>")
@require_auth()
def delete_review(review_id):
    review_service.delete(g.user, review_id)
    return api_response("success", "Review deleted")
