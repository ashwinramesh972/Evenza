from flask import Blueprint

from app.modules.community.controller import community_controller
from app.shared.auth import optional_auth, require_auth

community_bp = Blueprint("community", __name__)


@community_bp.get("/posts")
@optional_auth
def feed():
    return community_controller.feed()


@community_bp.post("/posts")
@require_auth()
def create_post():
    return community_controller.create_post()


@community_bp.patch("/posts/<post_id>")
@require_auth()
def update_post(post_id):
    return community_controller.update_post(post_id)


@community_bp.delete("/posts/<post_id>")
@require_auth()
def delete_post(post_id):
    return community_controller.delete_post(post_id)


@community_bp.put("/posts/<post_id>/like")
@require_auth()
def like(post_id):
    """Safe to repeat — liking twice still counts once."""
    return community_controller.like(post_id, on=True)


@community_bp.delete("/posts/<post_id>/like")
@require_auth()
def unlike(post_id):
    return community_controller.like(post_id, on=False)


@community_bp.get("/posts/<post_id>/comments")
@optional_auth
def comments(post_id):
    return community_controller.comments(post_id)


@community_bp.post("/posts/<post_id>/comments")
@require_auth()
def add_comment(post_id):
    return community_controller.add_comment(post_id)


@community_bp.delete("/comments/<comment_id>")
@require_auth()
def delete_comment(comment_id):
    return community_controller.delete_comment(comment_id)
