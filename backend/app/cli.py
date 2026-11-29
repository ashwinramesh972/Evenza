import click
from flask.cli import with_appcontext

from app.extensions import db
from app.modules.approvals.service import approval_service


@click.command("seed-rules")
@with_appcontext
def seed_rules():
    """Create any missing auto-approval rules with their default thresholds."""
    approval_service.seed_rules()
    db.session.commit()
    click.echo("approval rules ready")
