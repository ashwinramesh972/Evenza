import os

from flask import Flask

from app.config import config_by_name
from app.extensions import cors, db, migrate
from app.jobs import celery_init_app
from app.shared.auth import init_auth
from app.shared.errors import register_error_handlers


def create_app(config_name=None, overrides=None, extensions=None):
    config_name = config_name or os.getenv("APP_ENV", "development")

    app = Flask(__name__)
    app.config.from_object(config_by_name[config_name])
    if overrides:
        app.config.update(overrides)
    # tests can inject things like a fake token verifier
    app.extensions.update(extensions or {})

    db.init_app(app)
    migrate.init_app(app, db)
    if app.config["CORS_ORIGINS"]:
        cors.init_app(app, origins=app.config["CORS_ORIGINS"], supports_credentials=True)
    init_auth(app)
    celery_init_app(app)

    from app import models  # noqa: F401  (register models with SQLAlchemy)

    register_error_handlers(app)
    register_blueprints(app)
    register_cli(app)
    return app


def register_blueprints(app):
    from app.health import health_bp
    from app.modules.approvals.routes import approvals_bp
    from app.modules.community.routes import community_bp
    from app.modules.events.routes import events_bp, my_events_bp
    from app.modules.notifications.routes import notifications_bp
    from app.modules.participants.routes import tickets_bp
    from app.modules.profiles.routes import profiles_bp
    from app.modules.reviews.routes import reviews_bp

    app.register_blueprint(health_bp)
    app.register_blueprint(events_bp, url_prefix="/events")
    app.register_blueprint(my_events_bp, url_prefix="/me")
    app.register_blueprint(approvals_bp, url_prefix="/admin")
    app.register_blueprint(tickets_bp)
    app.register_blueprint(notifications_bp, url_prefix="/me/notifications")
    app.register_blueprint(profiles_bp)
    app.register_blueprint(reviews_bp)
    app.register_blueprint(community_bp)


def register_cli(app):
    from app.cli import seed_demo, seed_rules

    app.cli.add_command(seed_rules)
    app.cli.add_command(seed_demo)
