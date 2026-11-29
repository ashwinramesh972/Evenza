"""Imports every model so Alembic sees them all when autogenerating migrations."""

from app.modules.approvals.models import ApprovalRule, EventReviewCheck, Setting  # noqa: F401
from app.modules.events.models import Event  # noqa: F401
