"""Auto-approval checks.

Each check is a small class with `run(event, ctx, threshold) -> CheckResult`.
The engine runs **all** of them (it doesn't stop at the first failure) so an admin
sees everything that needs a look. The system may auto-approve, but never rejects
on its own — a failed check only sends the event to the admin queue.
"""

import re
from dataclasses import dataclass, field
from datetime import datetime, timedelta

from app.shared.models import as_utc


@dataclass
class CheckResult:
    code: str
    passed: bool
    message: str
    actual: str | None = None
    expected: str | None = None


@dataclass
class ReviewContext:
    """Everything the checks need besides the event itself."""

    now: datetime
    creator_joined_at: datetime | None
    approved_count: int
    rejected_count: int
    recent_cancellations: list = field(default_factory=list)  # [(title, cancelled_at)]
    overlapping: list = field(default_factory=list)           # [(title, starts_at)]
    average_rating: float | None = None
    open_reports: int = 0
    is_premium: bool = False


def _day(dt):
    dt = as_utc(dt)
    return f"{dt.day} {dt.strftime('%b')}"


def _money(amount, currency="INR"):
    symbol = "₹" if currency == "INR" else f"{currency} "
    return f"{symbol}{amount:,.0f}"


class Check:
    code = ""
    description = ""
    default_threshold: dict = {}

    def run(self, event, ctx, threshold):  # pragma: no cover - interface
        raise NotImplementedError

    def ok(self, message, **kw):
        return CheckResult(self.code, True, message, **kw)

    def fail(self, message, **kw):
        return CheckResult(self.code, False, message, **kw)


class AccountAge(Check):
    code = "account_age"
    description = "Host's account is old enough"
    default_threshold = {"days": 7}

    def run(self, event, ctx, t):
        if not ctx.creator_joined_at:
            return self.fail("Couldn't tell how old the account is", expected=f"{t['days']} days")
        days = (ctx.now - as_utc(ctx.creator_joined_at)).days
        msg = f"Account is {days} day{'s' if days != 1 else ''} old"
        if days >= t["days"]:
            return self.ok(msg, actual=f"{days} days", expected=f"{t['days']} days")
        return self.fail(f"{msg} (needs {t['days']})", actual=f"{days} days", expected=f"{t['days']} days")


class TrackRecord(Check):
    code = "track_record"
    description = "Host has approved events and no rejections"
    default_threshold = {"min_approved": 2, "max_rejected": 0}

    def run(self, event, ctx, t):
        actual = f"{ctx.approved_count} approved, {ctx.rejected_count} rejected"
        if ctx.rejected_count > t["max_rejected"]:
            n = ctx.rejected_count
            return self.fail(f"Has {n} rejected event{'s' if n != 1 else ''}", actual=actual,
                             expected=f"≤ {t['max_rejected']} rejected")
        if ctx.approved_count < t["min_approved"]:
            n = ctx.approved_count
            return self.fail(f"{n} approved event{'s' if n != 1 else ''} (needs {t['min_approved']})",
                             actual=actual, expected=f"≥ {t['min_approved']} approved")
        return self.ok(f"{ctx.approved_count} approved events, none rejected", actual=actual)


class Reliability(Check):
    code = "reliability"
    description = "Host hasn't cancelled events recently"
    default_threshold = {"days": 90, "max_cancelled": 0}

    def run(self, event, ctx, t):
        recent = ctx.recent_cancellations
        if len(recent) > t["max_cancelled"]:
            title, when = recent[0]
            more = f" and {len(recent) - 1} more" if len(recent) > 1 else ""
            return self.fail(f"Cancelled '{title}' on {_day(when)}{more}", actual=f"{len(recent)} cancelled",
                             expected=f"≤ {t['max_cancelled']} in {t['days']} days")
        return self.ok(f"No cancellations in the last {t['days']} days")


class Rating(Check):
    code = "rating"
    description = "Host's average rating is high enough"
    default_threshold = {"min": 4.0}

    def run(self, event, ctx, t):
        if ctx.average_rating is None:
            return self.ok("No ratings yet")
        actual = f"{ctx.average_rating:.1f}"
        if ctx.average_rating >= t["min"]:
            return self.ok(f"Rating {actual}", actual=actual)
        return self.fail(f"Rating {actual} (needs {t['min']:.1f})", actual=actual, expected=f"≥ {t['min']:.1f}")


class Standing(Check):
    code = "standing"
    description = "No open reports or appeals against the host"
    default_threshold = {"max_open_reports": 0}

    def run(self, event, ctx, t):
        if ctx.open_reports > t["max_open_reports"]:
            return self.fail(f"Has {ctx.open_reports} open reports", actual=str(ctx.open_reports))
        return self.ok("No open reports")


class LeadTime(Check):
    code = "lead_time"
    description = "Event starts far enough in the future"
    default_threshold = {"hours": 24}

    def run(self, event, ctx, t):
        hours = int((as_utc(event.starts_at) - ctx.now).total_seconds() // 3600)
        actual = f"{hours} h"
        if hours >= t["hours"]:
            return self.ok(f"Starts in {hours // 24} days" if hours >= 48 else f"Starts in {hours} h", actual=actual)
        return self.fail(f"Starts in {max(hours, 0)} h (needs {t['hours']} h)", actual=actual,
                         expected=f"≥ {t['hours']} h")


class PriceLimit(Check):
    code = "price_limit"
    description = "Ticket price isn't unusually high"
    default_threshold = {"max": 5000}

    def run(self, event, ctx, t):
        if not event.is_paid:
            return self.ok("Free event")
        price = float(event.price or 0)
        actual = _money(price, event.currency)
        if price <= t["max"]:
            return self.ok(f"Price {actual}", actual=actual)
        return self.fail(f"Price {actual} is above {_money(t['max'], event.currency)}", actual=actual,
                         expected=f"≤ {_money(t['max'], event.currency)}")


class CapacityLimit(Check):
    code = "capacity_limit"
    description = "Capacity isn't unusually large (Premium hosts exempt)"
    default_threshold = {"max": 500}

    def run(self, event, ctx, t):
        if ctx.is_premium:
            return self.ok(f"Capacity {event.capacity:,} (Premium)")
        if event.capacity <= t["max"]:
            return self.ok(f"Capacity {event.capacity:,}", actual=str(event.capacity))
        return self.fail(f"Capacity {event.capacity:,} is above {t['max']:,}", actual=str(event.capacity),
                         expected=f"≤ {t['max']:,}")


URL_RE = re.compile(r"(https?://|www\.)\S+|\b[\w-]+\.(com|in|net|org|io|me|link|xyz)\b", re.I)
PHONE_RE = re.compile(r"(\+?\d[\d\s-]{8,}\d)")


class Content(Check):
    code = "content"
    description = "No links, phone numbers or blocked words in the text"
    default_threshold = {"blocked_words": ["whatsapp", "crypto", "investment", "guaranteed returns", "loan"]}

    def run(self, event, ctx, t):
        text = f"{event.title}\n{event.description or ''}"
        if URL_RE.search(text):
            return self.fail("Description contains a link")
        for match in PHONE_RE.finditer(text):
            if len(re.sub(r"\D", "", match.group(1))) >= 10:
                return self.fail("Description contains a phone number")
        lowered = text.lower()
        found = [w for w in t.get("blocked_words", []) if w.lower() in lowered]
        if found:
            return self.fail(f"Uses blocked words: {', '.join(found)}")
        return self.ok("Text looks fine")


class Duplicate(Check):
    code = "duplicate"
    description = "Doesn't overlap another event by the same host"
    default_threshold = {}

    def run(self, event, ctx, t):
        if ctx.overlapping:
            title, when = ctx.overlapping[0]
            return self.fail(f"Overlaps '{title}' on {_day(when)}")
        return self.ok("No overlapping events")


ALL_CHECKS = [AccountAge(), TrackRecord(), Reliability(), Rating(), Standing(), LeadTime(), PriceLimit(),
              CapacityLimit(), Content(), Duplicate()]
CHECKS_BY_CODE = {c.code: c for c in ALL_CHECKS}


def run_checks(event, ctx, rules):
    """rules: {code: (enabled, threshold)}. Disabled rules are skipped. Returns [CheckResult]."""
    results = []
    for check in ALL_CHECKS:
        enabled, threshold = rules.get(check.code, (True, check.default_threshold))
        if not enabled:
            continue
        results.append(check.run(event, ctx, {**check.default_threshold, **(threshold or {})}))
    return results


def overlap_window(event, default_hours=2):
    """(start, end) used for the duplicate check when the event has no end time."""
    start = as_utc(event.starts_at)
    end = as_utc(event.ends_at) if event.ends_at else start + timedelta(hours=default_hours)
    return start, end
