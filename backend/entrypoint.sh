#!/bin/sh
set -e

# the Celery worker and beat use this image too: `command:` in compose replaces the web server
if [ "$#" -gt 0 ]; then
  exec "$@"
fi

flask --app wsgi db upgrade
flask --app wsgi seed-rules  # adds any new approval rules with defaults; leaves edited ones alone

exec gunicorn -b 0.0.0.0:5000 -w "${GUNICORN_WORKERS:-2}" --access-logfile - wsgi:app
