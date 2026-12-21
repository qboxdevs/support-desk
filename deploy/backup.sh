#!/bin/sh
# Nightly PostgreSQL backups for Abeo Support. Runs inside the "backup"
# container (see compose.yml). Connection details come from PG* variables.
#
#   backup.sh        wait for BACKUP_TIME each day, then back up
#   backup.sh now    back up once and exit
set -eu

BACKUP_TIME="${BACKUP_TIME:-02:30}"
BACKUP_KEEP_DAYS="${BACKUP_KEEP_DAYS:-14}"
DIR=/backups

run_backup() {
  stamp=$(date +%Y%m%d-%H%M%S)
  tmp="$DIR/.abeo-$stamp.dump.partial"
  pg_dump --format=custom --file="$tmp"
  mv "$tmp" "$DIR/abeo-$stamp.dump"
  echo "backup: wrote abeo-$stamp.dump ($(du -h "$DIR/abeo-$stamp.dump" | cut -f1))"
  find "$DIR" -name 'abeo-*.dump' -type f -mtime +"$BACKUP_KEEP_DAYS" -print -delete |
    sed 's/^/backup: removed old /'
  rm -f "$DIR"/.abeo-*.dump.partial
}

until pg_isready -q; do sleep 2; done

if [ "${1:-}" = "now" ]; then
  run_backup
  exit 0
fi

echo "backup: daily at $BACKUP_TIME ($TZ), keeping $BACKUP_KEEP_DAYS days"
while true; do
  now=$(date +%s)
  next=$(date -d "$(date +%Y-%m-%d) $BACKUP_TIME" +%s)
  [ "$next" -gt "$now" ] || next=$((next + 86400))
  sleep $((next - now))
  run_backup || echo "backup: FAILED" >&2
done
