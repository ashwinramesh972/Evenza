from app.extensions import db
from app.modules.approvals.models import ApprovalRule, EventReviewCheck, HostFlag, Setting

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

    # --- host flags ---

    def open_flag(self, creator_id):
        return (db.session.query(HostFlag)
                .filter(HostFlag.creator_id == creator_id, HostFlag.resolved_at.is_(None)).first())

    def add_flag(self, **fields):
        flag = HostFlag(**fields)
        db.session.add(flag)
        db.session.flush()
        return flag

    def get_flag(self, flag_id):
        return db.session.get(HostFlag, flag_id)

    def flags(self, status, page, per_page):
        query = db.session.query(HostFlag)
        if status == "open":
            query = query.filter(HostFlag.resolved_at.is_(None))
        elif status == "resolved":
            query = query.filter(HostFlag.resolved_at.isnot(None))
        return query.order_by(HostFlag.created_at.desc()).paginate(page=page, per_page=per_page, error_out=False)

    def count_open_flags(self):
        return db.session.query(HostFlag).filter(HostFlag.resolved_at.is_(None)).count()


approval_repository = ApprovalRepository()
