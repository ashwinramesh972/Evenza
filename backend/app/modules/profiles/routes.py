from flask import Blueprint

from app.modules.profiles.controller import profile_controller
from app.shared.auth import optional_auth, require_auth

profiles_bp = Blueprint("profiles", __name__)


@profiles_bp.get("/me/profile")
@require_auth()
def my_profile():
    return profile_controller.mine()


@profiles_bp.patch("/me/profile")
@require_auth()
def update_profile():
    return profile_controller.update()


@profiles_bp.get("/users/<user_id>/profile")
@optional_auth
def public_profile(user_id):
    """A host's public page: bio, events and rating."""
    return profile_controller.public(user_id)
