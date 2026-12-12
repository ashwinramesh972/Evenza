from marshmallow import EXCLUDE, Schema, fields, validate

from app.modules.events.schemas import PublicEventSchema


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


profile_update_schema = ProfileUpdateSchema()
my_profile_schema = MyProfileSchema()
public_profile_schema = PublicProfileSchema()
