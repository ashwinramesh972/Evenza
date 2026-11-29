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


class DevelopmentConfig(Config):
    DEBUG = True


class TestingConfig(Config):
    TESTING = True
    SQLALCHEMY_DATABASE_URI = "sqlite:///:memory:"
    SQLALCHEMY_ENGINE_OPTIONS = {}


class ProductionConfig(Config):
    DEBUG = False


config_by_name = {
    "development": DevelopmentConfig,
    "testing": TestingConfig,
    "production": ProductionConfig,
}
