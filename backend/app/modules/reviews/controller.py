from flask import g, request

from app.modules.reviews.schemas import review_in_schema, review_patch_schema, review_schema, reviews_schema
from app.modules.reviews.service import review_service
from app.shared.pagination import page_meta, parse_list_args
from app.shared.response import api_response
from app.shared.validation import load


class ReviewController:
    def __init__(self, service=review_service):
        self.service = service

    def list(self, event_id):
        params = parse_list_args(request.args)
        data = self.service.list(g.user, event_id, params["page"], params["per_page"])
        return api_response("success", "Reviews", {
            "summary": data["summary"],
            "reviews": reviews_schema.dump(data["page"].items),
            "my_review": review_schema.dump(data["mine"]) if data["mine"] else None,
            "cannot_review": data["cannot_review"],
            "pagination": page_meta(data["page"]),
        })

    def create(self, event_id):
        data = load(review_in_schema, request.get_json(silent=True))
        review = self.service.create(g.user, event_id, data)
        return api_response("success", "Thanks for the review", review_schema.dump(review), 201)

    def update(self, review_id):
        data = load(review_patch_schema, request.get_json(silent=True))
        review = self.service.update(g.user, review_id, data)
        return api_response("success", "Review updated", review_schema.dump(review))

    def delete(self, review_id):
        self.service.delete(g.user, review_id)
        return api_response("success", "Review deleted")


review_controller = ReviewController()
