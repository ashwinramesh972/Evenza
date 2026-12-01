import smtplib
from email.message import EmailMessage

from flask import current_app


def send_mail(to, subject, body):
    """Sends a plain-text email. Tests collect it in app.extensions["outbox"]; with no
    MAIL_SERVER set it's only logged (Mailpit catches it in docker compose)."""
    cfg = current_app.config
    if cfg.get("TESTING"):
        current_app.extensions.setdefault("outbox", []).append({"to": to, "subject": subject, "body": body})
        return
    if not cfg.get("MAIL_SERVER"):
        current_app.logger.info("email to %s: %s\n%s", to, subject, body)
        return

    msg = EmailMessage()
    msg["From"] = cfg["MAIL_FROM"]
    msg["To"] = to
    msg["Subject"] = subject
    msg.set_content(body)
    with smtplib.SMTP(cfg["MAIL_SERVER"], cfg["MAIL_PORT"], timeout=10) as smtp:
        if cfg.get("MAIL_USE_TLS"):
            smtp.starttls()
        if cfg.get("MAIL_USERNAME"):
            smtp.login(cfg["MAIL_USERNAME"], cfg["MAIL_PASSWORD"])
        smtp.send_message(msg)
