from marshmallow import EXCLUDE, Schema, fields, validate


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


post_in_schema = PostInSchema()
post_edit_schema = PostInSchema(only=("body",))
comment_in_schema = CommentInSchema()
feed_filters_schema = FeedFiltersSchema()
comment_schema = CommentSchema()
comments_schema = CommentSchema(many=True)
