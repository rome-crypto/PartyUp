#!/bin/sh
set -eu
umask 077

case "${1:-}" in
  backup)
    : "${PGDATABASE:?Укажите PGDATABASE}"
    mkdir -p "${2:?Укажите каталог копий}"
    archive=$(mktemp "$2/partyup-$(date -u +%Y%m%dT%H%M%SZ)-XXXXXX")
    trap 'rm -f "$archive"' EXIT
    pg_dump --format=custom --file="$archive"
    pg_restore --list "$archive" >/dev/null
    mv "$archive" "$archive.dump"
    echo "$archive.dump"
    ;;
  restore)
    archive=${2:?Укажите путь к архиву}
    target=${3:?Укажите имя новой базы}
    case "$target" in
      [!a-z]*|*[!a-z0-9_]*) exit 2 ;;
    esac
    [ "${#target}" -le 63 ] || exit 2
    pg_restore --list "$archive" >/dev/null
    # createdb завершится ошибкой, если база уже существует.
    createdb "$target"
    pg_restore --single-transaction --no-owner --no-acl --dbname="$target" "$archive"
    psql -X -v ON_ERROR_STOP=1 -d "$target" -c 'SELECT version_num FROM alembic_version'
    ;;
  *)
    echo "postgres.sh backup КАТАЛОГ | restore АРХИВ НОВАЯ_БАЗА" >&2
    exit 2
    ;;
esac
