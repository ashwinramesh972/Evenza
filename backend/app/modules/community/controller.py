from flask import g, request

from app.modules.community.schemas import (
    comment_in_schema,
    comment_schema,
    comments_schema,
    feed_filters_schema,
    post_edit_schema,
    post_in_schema,
    post_out,
)
from app.modules.community.service import community_service
from app.shared.pagination import page_meta, parse_list_args
from app.shared.response import api_response
from app.shared.validation import load


class CommunityController:
    def __init__(self, service=community_service):
        self.service = service

    def feed(self):
        params = parse_list_args(request.args)
        filters = load(feed_filters_schema, request.args.to_dict())
        page = self.service.feed(g.user, filters["event_id"], filters["user_id"], params["page"], params["per_page"])
        return api_response("success", "Community", {
            "posts": [post_out(*row) for row in page.items], "pagination": page_meta(page)})

    def create_post(self):
        data = load(post_in_schema, request.get_json(silent=True))
        post = self.service.create_post(g.user, data)
        return api_response("success", "Posted", post_out(*self.service.with_counts(post, g.user)), 201)

    def update_post(self, post_id):
        data = load(post_edit_schema, request.get_json(silent=True))
        post = self.service.update_post(g.user, post_id, data)
        return api_response("success", "Post updated", post_out(*self.service.with_counts(post, g.user)))

    def delete_post(self, post_id):
        self.service.delete_post(g.user, post_id)
        return api_response("success", "Post deleted")

    def like(self, post_id, on):
        likes, _, liked = (self.service.like if on else self.service.unlike)(g.user, post_id)
        return api_response("success", "Liked" if on else "Like removed", {"likes": likes, "liked": liked})

    def comments(self, post_id):
        params = parse_list_args(request.args)
        page = self.service.comments(post_id, params["page"], params["per_page"])
        return api_response("success", "Comments", {
            "comments": comments_schema.dump(page.items), "pagination": page_meta(page)})

    def add_comment(self, post_id):
        data = load(comment_in_schema, request.get_json(silent=True))
        comment = self.service.add_comment(g.user, post_id, data)
        return api_response("success", "Comment added", comment_schema.dump(comment), 201)

    def delete_comment(self, comment_id):
        self.service.delete_comment(g.user, comment_id)
        return api_response("success", "Comment deleted")


community_controller = CommunityController()
