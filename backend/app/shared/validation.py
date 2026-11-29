from marshmallow import ValidationError

from app.shared.errors import ApiError


def load(schema, data, partial=False):
    """Validate a request body with a marshmallow schema, or raise a 422 with field errors.
    partial=True skips "required" (for PATCH)."""
    try:
        return schema.load(data or {}, partial=partial)
    except ValidationError as err:
        raise ApiError("Validation failed", 422, err.messages) from err
