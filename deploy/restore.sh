#!/bin/sh
# Restore the database from a backup made by the backup service.
#   cd deploy && ./restore.sh backups/abeo-20270101-023000.dump
# The app is stopped while the restore runs and started again afterwards.
set -eu
cd "$(dirname "$0")"

file="${1:-}"
if [ -z "$file" ] || [ ! -f "$file" ]; then
  echo "usage: $0 backups/abeo-YYYYMMDD-HHMMSS.dump" >&2
  exit 1
fi

if [ "${2:-}" != "--yes" ]; then
  printf 'This replaces ALL current helpdesk data with %s. Type "restore" to continue: ' "$file"
  read -r answer
  [ "$answer" = "restore" ] || { echo "Cancelled."; exit 1; }
fi

docker compose stop web worker
docker compose exec -T db pg_restore -U abeo -d abeo --clean --if-exists --no-owner < "$file"
docker compose up -d
echo "Restored $file."
