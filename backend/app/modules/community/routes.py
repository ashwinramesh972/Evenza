from flask import Blueprint, g, request
from marshmallow import EXCLUDE, Schema, fields, validate

from app.modules.community.service import community_service
from app.shared.auth import optional_auth, require_auth
from app.shared.pagination import page_meta, parse_list_args
from app.shared.response import api_response
from app.shared.validation import load

community_bp = Blueprint("community", __name__)


def not_blank(value):
    if not value or not value.strip():
        raise validate.ValidationError("Write something first.")


class PostInSchema(Schema):
    class Meta:
        unknown = EXCLUDE

    body = fields.String(required=True, validate=[not_blank, validate.Length(max=500)])
    event_id = fields.UUID(load_default=None, allow_none=True)


class CommentInSchema(Schema):
    class Meta:
        unknown = EXCLUDE

    body = fields.String(required=True, validate=[not_blank, validate.Length(max=250)])


class FeedFiltersSchema(Schema):
    class Meta:
        unknown = EXCLUDE

    event_id = fields.UUID(load_default=None)
    user_id = fields.UUID(load_default=None)


class TaggedEventSchema(Schema):
    id = fields.UUID()
    title = fields.String()
    starts_at = fields.DateTime()


def post_out(post, likes, comments, liked):
    return {
        "id": str(post.id),
        "user_id": str(post.user_id),
        "user_name": post.user_name,
        "body": post.body,
        "event": TaggedEventSchema().dump(post.event) if post.event else None,
        "created_at": post.created_at.isoformat(),
        "edited_at": post.edited_at.isoformat() if post.edited_at else None,
        "likes": likes,
        "comments": comments,
        "liked": bool(liked),
    }


class CommentSchema(Schema):
    id = fields.UUID()
    post_id = fields.UUID()
    user_id = fields.UUID()
    user_name = fields.String()
    body = fields.String()
    created_at = fields.DateTime()


@community_bp.get("/posts")
@optional_auth
def feed():
    params = parse_list_args(request.args)
    filters = load(FeedFiltersSchema(), request.args.to_dict())
    page = community_service.feed(g.user, filters["event_id"], filters["user_id"], params["page"], params["per_page"])
    return api_response("success", "Community", {
        "posts": [post_out(*row) for row in page.items], "pagination": page_meta(page)})


@community_bp.post("/posts")
@require_auth()
def create_post():
    data = load(PostInSchema(), request.get_json(silent=True))
    post = community_service.create_post(g.user, data)
    return api_response("success", "Posted", post_out(*community_service.with_counts(post, g.user)), 201)


@community_bp.patch("/posts/<post_id>")
@require_auth()
def update_post(post_id):
    data = load(PostInSchema(only=("body",)), request.get_json(silent=True))
    post = community_service.update_post(g.user, post_id, data)
    return api_response("success", "Post updated", post_out(*community_service.with_counts(post, g.user)))


@community_bp.delete("/posts/<post_id>")
@require_auth()
def delete_post(post_id):
    community_service.delete_post(g.user, post_id)
    return api_response("success", "Post deleted")


@community_bp.put("/posts/<post_id>/like")
@require_auth()
def like(post_id):
    likes, _, liked = community_service.like(g.user, post_id)
    return api_response("success", "Liked", {"likes": likes, "liked": liked})


@community_bp.delete("/posts/<post_id>/like")
@require_auth()
def unlike(post_id):
    likes, _, liked = community_service.unlike(g.user, post_id)
    return api_response("success", "Like removed", {"likes": likes, "liked": liked})


@community_bp.get("/posts/<post_id>/comments")
@optional_auth
def comments(post_id):
    params = parse_list_args(request.args)
    page = community_service.comments(post_id, params["page"], params["per_page"])
    return api_response("success", "Comments", {
        "comments": CommentSchema(many=True).dump(page.items), "pagination": page_meta(page)})


@community_bp.post("/posts/<post_id>/comments")
@require_auth()
def add_comment(post_id):
    data = load(CommentInSchema(), request.get_json(silent=True))
    return api_response("success", "Comment added", CommentSchema().dump(
        community_service.add_comment(g.user, post_id, data)), 201)


@community_bp.delete("/comments/<comment_id>")
@require_auth()
def delete_comment(comment_id):
    community_service.delete_comment(g.user, comment_id)
    return api_response("success", "Comment deleted")
