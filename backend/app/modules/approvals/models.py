from app.extensions import db
from app.shared.models import utcnow


class ApprovalRule(db.Model):
    """One auto-approval check. Admins can switch it off or change its threshold."""

    __tablename__ = "approval_rules"

    code = db.Column(db.String(40), primary_key=True)
    enabled = db.Column(db.Boolean, nullable=False, default=True)
    threshold = db.Column(db.JSON, nullable=False, default=dict)
    description = db.Column(db.String(255), nullable=False)
    position = db.Column(db.Integer, nullable=False, default=0)
    updated_at = db.Column(db.DateTime(timezone=True), nullable=False, default=utcnow, onupdate=utcnow)


class EventReviewCheck(db.Model):
    """Snapshot of one check's result for an event. Kept so a decision stays explainable
    even after the rules change."""

    __tablename__ = "event_review_checks"

    id = db.Column(db.Integer, primary_key=True)
    event_id = db.Column(db.Uuid, db.ForeignKey("events.id", ondelete="CASCADE"), nullable=False, index=True)
    rule_code = db.Column(db.String(40), nullable=False)
    passed = db.Column(db.Boolean, nullable=False)
    actual = db.Column(db.String(120))
    expected = db.Column(db.String(120))
    message = db.Column(db.String(255), nullable=False)
    position = db.Column(db.Integer, nullable=False, default=0)
    run_at = db.Column(db.DateTime(timezone=True), nullable=False, default=utcnow)

    event = db.relationship("Event", back_populates="checks")


class Setting(db.Model):
    """Small key/value settings, e.g. the auto-approval master switch."""

    __tablename__ = "settings"

    key = db.Column(db.String(60), primary_key=True)
    value = db.Column(db.JSON, nullable=False)
    updated_at = db.Column(db.DateTime(timezone=True), nullable=False, default=utcnow, onupdate=utcnow)


class HostFlag(db.Model):
    """A host who cancelled too many events recently, waiting for an admin to look at it.
    Nothing happens to the host automatically — the admin decides (ban in auth, or dismiss)."""

    __tablename__ = "host_flags"

    id = db.Column(db.Integer, primary_key=True)
    creator_id = db.Column(db.Uuid, nullable=False, index=True)
    creator_name = db.Column(db.String(150), nullable=False)
    reason = db.Column(db.String(255), nullable=False)
    cancellations = db.Column(db.Integer, nullable=False)
    created_at = db.Column(db.DateTime(timezone=True), nullable=False, default=utcnow)
    resolved_at = db.Column(db.DateTime(timezone=True))
    resolved_by = db.Column(db.String(64))
    resolution_note = db.Column(db.String(500))
