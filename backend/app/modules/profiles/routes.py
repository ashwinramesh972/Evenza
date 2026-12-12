from flask import Blueprint, g, request
from marshmallow import EXCLUDE, Schema, fields, validate

from app.modules.events.schemas import PublicEventSchema
from app.modules.profiles.service import profile_service
from app.shared.auth import optional_auth, require_auth
from app.shared.response import api_response
from app.shared.validation import load

profiles_bp = Blueprint("profiles", __name__)


class ProfileUpdateSchema(Schema):
    class Meta:
        unknown = EXCLUDE

    bio = fields.String(allow_none=True, validate=validate.Length(max=300))
    city = fields.String(allow_none=True, validate=validate.Length(max=80))


class MyProfileSchema(Schema):
    user_id = fields.UUID()
    display_name = fields.String()
    bio = fields.String(allow_none=True)
    city = fields.String(allow_none=True)
    member_since = fields.DateTime(allow_none=True)


class RatingSchema(Schema):
    average = fields.Float(allow_none=True)
    count = fields.Integer()


class PublicProfileSchema(MyProfileSchema):
    events_hosted = fields.Integer()
    rating = fields.Nested(RatingSchema)
    upcoming = fields.Nested(PublicEventSchema, many=True)
    past = fields.Nested(PublicEventSchema, many=True)


# thin enough that the controller lives with the routes
@profiles_bp.get("/me/profile")
@require_auth()
def my_profile():
    return api_response("success", "Your profile", MyProfileSchema().dump(profile_service.mine(g.user)))


@profiles_bp.patch("/me/profile")
@require_auth()
def update_profile():
    data = load(ProfileUpdateSchema(), request.get_json(silent=True))
    profile = profile_service.update(g.user, data)
    return api_response("success", "Profile saved", MyProfileSchema().dump(profile))


@profiles_bp.get("/users/<user_id>/profile")
@optional_auth
def public_profile(user_id):
    return api_response("success", "Profile", PublicProfileSchema().dump(profile_service.public(user_id)))
