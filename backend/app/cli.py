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


@click.command("seed-demo")
@click.option("--reset", is_flag=True, help="Remove the demo data instead of adding it.")
@with_appcontext
def seed_demo(reset):
    """Fill the app with demo users, events, tickets, reviews and posts (all accounts: @demo.evenza.dev)."""
    from app import demo_seed

    try:
        if reset:
            removed = demo_seed.reset(click.echo)
            click.echo(f"demo data removed ({removed} events). The demo accounts still exist in auth-service.")
            return
        if demo_seed.seed(click.echo):
            d = demo_seed.DOMAIN
            click.echo(f"demo data ready (password {demo_seed.PASSWORD} for everyone):\n"
                       f"  admin      admin@{d}\n  host       maya@{d}\n  attendee   neha@{d}\n"
                       f"  new host   nikhil@{d}\n  newcomer   lakshmi@{d}\n  banned     sameer@{d}")
    except demo_seed.AuthError as err:
        raise click.ClickException(str(err)) from err
