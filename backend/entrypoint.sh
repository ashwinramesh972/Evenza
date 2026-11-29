#!/bin/sh
set -e

flask --app wsgi db upgrade
flask --app wsgi seed-rules  # adds any new approval rules with defaults; leaves edited ones alone

exec gunicorn -b 0.0.0.0:5000 -w "${GUNICORN_WORKERS:-2}" --access-logfile - wsgi:app
