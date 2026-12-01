"""What it costs a host to cancel a paid event late, and when repeated cancellations get noticed.

Decided 1 Dec 2026: keep v1's fee tiers; no automatic ban — a warning, then an admin flag.
"""

from decimal import ROUND_HALF_UP, Decimal

# (hours before start, % of the ticket price charged per sold ticket) — first match wins
FEE_TIERS = ((24, 100), (48, 75), (72, 50))

STRIKE_WINDOW_DAYS = 90
WARN_AT = 2   # 2nd cancellation in the window: the host gets a warning
FLAG_AT = 3   # 3rd: flagged for an admin to review (nothing automatic)


def fee_percent(hours_left):
    for limit, percent in FEE_TIERS:
        if hours_left < limit:
            return percent
    return 0


def cancellation_fee(price, paid_seats, hours_left):
    """Fee = tier % × ticket price × tickets already paid for. Attendees are refunded in full
    regardless; this is what the host is charged on top."""
    percent = fee_percent(hours_left)
    if not price or not paid_seats or not percent:
        return percent, Decimal("0.00")
    fee = Decimal(price) * percent / 100 * paid_seats
    return percent, fee.quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)


def strike_notice(cancellations):
    """cancellations = how many this host has cancelled in the window, including this one."""
    if cancellations >= FLAG_AT:
        return (f"This is your {cancellations}th cancellation in {STRIKE_WINDOW_DAYS} days. "
                "Your account has been flagged for review by an admin.")
    if cancellations == WARN_AT:
        return (f"This is your 2nd cancellation in {STRIKE_WINDOW_DAYS} days. "
                f"A {FLAG_AT}rd will flag your account for admin review.")
    return None
