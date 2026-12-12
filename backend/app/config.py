import os


def env_list(name, default=""):
    return [item.strip() for item in os.getenv(name, default).split(",") if item.strip()]


class Config:
    SERVICE_NAME = "evenza-backend"
    SECRET_KEY = os.getenv("SECRET_KEY", "dev-only-change-me")

    SQLALCHEMY_DATABASE_URI = os.getenv(
        "DATABASE_URL", "postgresql+psycopg://evenza:evenza@localhost:5432/core_db"
    )
    SQLALCHEMY_TRACK_MODIFICATIONS = False
    SQLALCHEMY_ENGINE_OPTIONS = {"pool_pre_ping": True}

    REDIS_URL = os.getenv("REDIS_URL", "redis://localhost:6379/0")
    CORS_ORIGINS = env_list("CORS_ORIGINS")

    # --- verifying access tokens issued by auth-service ---
    AUTH_JWKS_URL = os.getenv("AUTH_JWKS_URL", "http://localhost:5001/.well-known/jwks.json")
    JWT_ISSUER = os.getenv("JWT_ISSUER", "auth-service")
    JWT_AUDIENCE = os.getenv("JWT_AUDIENCE", "evenza")
    ADMIN_ROLE = os.getenv("ADMIN_ROLE", "admin")
    HOST_ROLES = env_list("HOST_ROLES", "creator,admin")  # roles allowed to create events

    DEFAULT_CURRENCY = os.getenv("DEFAULT_CURRENCY", "INR")

    # --- tickets ---
    CHECKOUT_HOLD_MINUTES = int(os.getenv("CHECKOUT_HOLD_MINUTES", "10"))  # seat held while paying
    PROMOTION_HOLD_HOURS = int(os.getenv("PROMOTION_HOLD_HOURS", "24"))  # promoted guest's time to pay
    # until payment-service is wired up (step 5) a "pay" button confirms the seat straight away
    FAKE_PAYMENTS = os.getenv("FAKE_PAYMENTS", "false").lower() == "true"

    APP_URL = os.getenv("APP_URL", "http://localhost:5173")  # links in emails and calendar files
    APP_TIMEZONE = os.getenv("APP_TIMEZONE", "Asia/Kolkata")  # times written in emails and notifications
    CHECK_IN_OPENS_HOURS = int(os.getenv("CHECK_IN_OPENS_HOURS", "3"))  # door opens this long before the start

    # --- email (sent by the Celery worker) ---
    MAIL_SERVER = os.getenv("MAIL_SERVER", "")
    MAIL_PORT = int(os.getenv("MAIL_PORT", "587"))
    MAIL_USE_TLS = os.getenv("MAIL_USE_TLS", "false").lower() == "true"
    MAIL_USERNAME = os.getenv("MAIL_USERNAME", "")
    MAIL_PASSWORD = os.getenv("MAIL_PASSWORD", "")
    MAIL_FROM = os.getenv("MAIL_FROM", "Evenza <no-reply@evenza.dev>")

    # --- background jobs ---
    CELERY = {
        "broker_url": os.getenv("CELERY_BROKER_URL", os.getenv("REDIS_URL", "redis://localhost:6379/0")),
        "task_ignore_result": True,
        "timezone": "UTC",
        "beat_schedule": {
            "release-expired-holds": {"task": "tickets.release_expired_holds", "schedule": 60.0},
            "complete-past-events": {"task": "events.complete_past", "schedule": 900.0},
            "send-reminders": {"task": "tickets.send_reminders", "schedule": 300.0},
        },
    }


class DevelopmentConfig(Config):
    DEBUG = True
    FAKE_PAYMENTS = os.getenv("FAKE_PAYMENTS", "true").lower() == "true"


class TestingConfig(Config):
    TESTING = True
    SQLALCHEMY_DATABASE_URI = os.getenv("TEST_DATABASE_URL", "sqlite:///:memory:")
    SQLALCHEMY_ENGINE_OPTIONS = {}
    FAKE_PAYMENTS = True
    CELERY = {"task_always_eager": True, "task_ignore_result": True, "broker_url": "memory://"}


class ProductionConfig(Config):
    DEBUG = False


config_by_name = {
    "development": DevelopmentConfig,
    "testing": TestingConfig,
    "production": ProductionConfig,
}
