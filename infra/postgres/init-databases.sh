#!/bin/sh
# Runs once, the first time the postgres volume is created.
# One postgres container for local dev, but each service gets its own database
# and never reads another service's tables.
set -e

for db in auth_db core_db payments_db; do
  echo "creating database $db"
  psql -v ON_ERROR_STOP=1 --username "$POSTGRES_USER" --dbname postgres -c "CREATE DATABASE $db;"
done
