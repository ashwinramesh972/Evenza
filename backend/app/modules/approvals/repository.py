from app.extensions import db
from app.modules.approvals.models import ApprovalRule, EventReviewCheck, Setting

AUTO_APPROVAL_KEY = "auto_approval_enabled"


class ApprovalRepository:
    def rules(self):
        return db.session.query(ApprovalRule).order_by(ApprovalRule.position).all()

    def rule(self, code):
        return db.session.get(ApprovalRule, code)

    def upsert_rule(self, code, **fields):
        rule = self.rule(code)
        if rule is None:
            rule = ApprovalRule(code=code, **fields)
            db.session.add(rule)
        return rule

    def replace_checks(self, event, results):
        """Swap the event's check snapshot for a new one."""
        event.checks.clear()
        db.session.flush()
        for i, r in enumerate(results):
            event.checks.append(EventReviewCheck(rule_code=r.code, passed=r.passed, actual=r.actual,
                                                 expected=r.expected, message=r.message, position=i))

    def get_setting(self, key, default=None):
        row = db.session.get(Setting, key)
        return row.value if row else default

    def set_setting(self, key, value):
        row = db.session.get(Setting, key)
        if row is None:
            db.session.add(Setting(key=key, value=value))
        else:
            row.value = value


approval_repository = ApprovalRepository()
