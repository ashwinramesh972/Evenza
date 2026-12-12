from marshmallow import EXCLUDE, Schema, fields, validate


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


review_in_schema = ReviewInSchema()
review_patch_schema = ReviewInSchema(partial=True)
review_schema = ReviewSchema()
reviews_schema = ReviewSchema(many=True)
