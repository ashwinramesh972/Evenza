from celery import shared_task
from flask import current_app

from app.shared.mailer import send_mail


@shared_task(name="emails.send", autoretry_for=(OSError,), retry_backoff=True, max_retries=5)
def send_email(to, subject, body):
    send_mail(to, subject, body)


@shared_task(name="tickets.release_expired_holds")
def release_expired_holds():
    """Every minute: seats held for unpaid checkouts / promotions go to the next person in line."""
    from app.modules.participants.service import participant_service

    released = participant_service.release_all_expired()
    if released:
        current_app.logger.info("released %s expired seat holds", released)
    return released


@shared_task(name="events.complete_past")
def complete_past_events():
    """Every 15 minutes: live events whose end has passed become completed."""
    from app.modules.events.service import event_service

    done = event_service.complete_past()
    if done:
        current_app.logger.info("marked %s events completed", done)
    return done


@shared_task(name="tickets.send_reminders")
def send_reminders():
    """Every 5 minutes: reminder emails 24 h and 1 h before an event."""
    from app.modules.participants.service import participant_service

    sent = participant_service.send_reminders()
    if sent:
        current_app.logger.info("sent %s event reminders", sent)
    return sent
