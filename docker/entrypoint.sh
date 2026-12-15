#!/bin/sh
set -e

case "$1" in
  web)
    # Apply database migrations, then start the web server.
    node dist/migrate.js
    exec node server.js
    ;;
  worker)
    exec node dist/worker.js
    ;;
  migrate)
    exec node dist/migrate.js
    ;;
  create-owner)
    exec node dist/create-owner.js
    ;;
  *)
    exec "$@"
    ;;
esac
