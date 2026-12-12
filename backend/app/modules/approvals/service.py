from datetime import timedelta

from app.extensions import db
from app.modules.approvals.checks import (
    ALL_CHECKS,
    CHECKS_BY_CODE,
    ReviewContext,
    overlap_window,
    run_checks,
)
from app.modules.approvals.repository import AUTO_APPROVAL_KEY, approval_repository
from app.modules.events.models import EventStatus
from app.modules.events.repository import event_repository
from app.shared.errors import ApiError
from app.shared.models import utcnow


class ApprovalService:
    def __init__(self, repo=approval_repository, events=event_repository):
        self.repo = repo
        self.events = events

    # --- rules & settings ---

    def seed_rules(self):
        """Create any missing rule rows with their defaults (existing ones are left alone)."""
        for i, check in enumerate(ALL_CHECKS):
            self.repo.upsert_rule(check.code, enabled=True, threshold=dict(check.default_threshold),
                                  description=check.description, position=i)

    def list_rules(self):
        self.seed_rules()
        db.session.commit()
        return self.repo.rules()

    def update_rule(self, code, data):
        if code not in CHECKS_BY_CODE:
            raise ApiError("Unknown rule", 404)
        self.seed_rules()
        rule = self.repo.rule(code)
        if "enabled" in data:
            rule.enabled = data["enabled"]
        if "threshold" in data:
            allowed = CHECKS_BY_CODE[code].default_threshold.keys()
            unknown = set(data["threshold"]) - set(allowed)
            if unknown:
                raise ApiError(f"Unknown threshold field(s): {', '.join(sorted(unknown))}", 422,
                               {"allowed": sorted(allowed)})
            rule.threshold = {**rule.threshold, **data["threshold"]}
        db.session.commit()
        return rule

    def auto_approval_enabled(self):
        return bool(self.repo.get_setting(AUTO_APPROVAL_KEY, True))

    def set_auto_approval(self, enabled):
        self.repo.set_setting(AUTO_APPROVAL_KEY, bool(enabled))
        db.session.commit()
        return enabled

    # --- running checks ---

    def _rules_map(self):
        return {r.code: (r.enabled, r.threshold) for r in self.repo.rules()}

    def build_context(self, event, now=None):
        from app.modules.reviews.service import review_service

        now = now or utcnow()
        approved, rejected = self.events.creator_history(event.creator_id, exclude_id=event.id)
        rel = self.repo.rule("reliability")
        days = (rel.threshold if rel else {}).get("days", 90)
        start, end = overlap_window(event)
        return ReviewContext(
            now=now,
            creator_joined_at=event.creator_joined_at,
            approved_count=approved,
            rejected_count=rejected,
            recent_cancellations=self.events.recent_cancellations(event.creator_id, now - timedelta(days=days)),
            overlapping=self.events.overlapping(event, start, end),
            average_rating=review_service.host_rating_for_approval(event.creator_id),
        )

    def review(self, event, now=None):
        """Run every enabled check, store the snapshot, and auto-approve if all pass and auto-approval is on.
        Never rejects — failures go to the admin queue. Caller commits."""
        results = run_checks(event, self.build_context(event, now), self._rules_map())
        self.repo.replace_checks(event, results)
        if results and all(r.passed for r in results) and self.auto_approval_enabled():
            event.status = EventStatus.APPROVED
            event.decided_by = "auto"
            event.decided_at = utcnow()
        else:
            event.status = EventStatus.PENDING
            event.decided_by = None
            event.decided_at = None
        return results

    # --- admin reads ---

    def list_events(self, filters, sort, order, page, per_page):
        return self.events.list_all(filters, sort, order, page, per_page)

    def status_counts(self):
        return self.events.count_by_status()

    def get_event(self, event_id):
        event = self.events.get(event_id)
        if not event:
            raise ApiError("Event not found", 404)
        return event

    # --- admin decisions ---

    def _pending_event(self, event_id):
        event = self.events.get_for_update(event_id)
        if not event:
            raise ApiError("Event not found", 404)
        if event.status != EventStatus.PENDING:
            raise ApiError(f"Only pending events can be decided (this one is {event.status})", 409)
        return event

    def approve(self, event_id, admin_id):
        event = self._pending_event(event_id)
        event.status = EventStatus.APPROVED
        event.decided_by = str(admin_id)
        event.decided_at = utcnow()
        event.rejection_reason = None
        self._tell_host(event, "event.approved", f"{event.title} is live",
                        "An admin approved it — people can find and join it now.")
        db.session.commit()
        return event

    def reject(self, event_id, admin_id, reason):
        event = self._pending_event(event_id)
        event.status = EventStatus.REJECTED
        event.decided_by = str(admin_id)
        event.decided_at = utcnow()
        event.rejection_reason = reason
        self._tell_host(event, "event.rejected", f"{event.title} wasn't approved", reason)
        db.session.commit()
        return event

    @staticmethod
    def _tell_host(event, kind, title, body):
        from app.modules.notifications.service import notification_service

        notification_service.add(event.creator_id, kind, title, body, f"/host/events/{event.id}")

    def recheck(self, event_id):
        event = self._pending_event(event_id)
        self.seed_rules()
        self.review(event)
        db.session.commit()
        return event

    # --- hosts who cancel a lot ---

    def flag_host(self, event, cancellations):
        """One open flag per host; a later cancellation just updates the count on it."""
        reason = f"Cancelled {cancellations} events in 90 days (latest: '{event.title}')"
        flag = self.repo.open_flag(event.creator_id)
        if flag:
            flag.cancellations = cancellations
            flag.reason = reason
            return flag
        return self.repo.add_flag(creator_id=event.creator_id, creator_name=event.creator_name,
                                  reason=reason, cancellations=cancellations)

    def list_flags(self, status, page, per_page):
        return self.repo.flags(status, page, per_page), self.repo.count_open_flags()

    def resolve_flag(self, admin, flag_id, note):
        flag = self.repo.get_flag(flag_id)
        if not flag:
            raise ApiError("Flag not found", 404)
        if flag.resolved_at:
            raise ApiError("This flag is already resolved", 409)
        flag.resolved_at = utcnow()
        flag.resolved_by = str(admin.id)
        flag.resolution_note = note
        db.session.commit()
        return flag


approval_service = ApprovalService()
