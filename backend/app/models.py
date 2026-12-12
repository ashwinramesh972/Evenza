"""Imports every model so Alembic sees them all when autogenerating migrations."""

from app.modules.approvals.models import ApprovalRule, EventReviewCheck, HostFlag, Setting  # noqa: F401
from app.modules.community.models import Comment, Post, PostLike  # noqa: F401
from app.modules.events.models import Event  # noqa: F401
from app.modules.notifications.models import Notification  # noqa: F401
from app.modules.participants.models import Participant  # noqa: F401
from app.modules.profiles.models import Profile  # noqa: F401
from app.modules.reviews.models import Review  # noqa: F401
