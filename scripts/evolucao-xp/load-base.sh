#!/usr/bin/env bash
# Carrega o esquema do repositório num banco LOCAL descartável, sem o pacote de XP.
# Uso: PGHOST=... PGPORT=... PGUSER=postgres scripts/evolucao-xp/load-base.sh <banco> [lista de arquivos; /dev/null deixa o banco como um projeto novo]
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
DB="$1"
LISTA="${2:-$ROOT/scripts/evolucao-xp/base-files.txt}"
case "${PGHOST:-}" in
  /*|localhost|127.0.0.1) ;;
  *) echo "Recusado: PGHOST precisa ser local (socket, localhost ou 127.0.0.1)." >&2; exit 1 ;;
esac
export PGOPTIONS="-c client_min_messages=warning"
psql -q -v ON_ERROR_STOP=1 -d postgres -c "drop database if exists \"$DB\"" -c "create database \"$DB\""
psql -q -v ON_ERROR_STOP=1 -d "$DB" -f "$ROOT/scripts/evolucao-xp/stubs.sql"
for f in $(cat "$LISTA"); do
  # "returning" como nome de coluna precisa de aspas no parser do Postgres 16 local.
  sed -E 's/^( *)returning boolean/\1"returning" boolean/' "$ROOT/supabase/$f.sql" >"/tmp/xp-load-$f.sql"
  psql -q -v ON_ERROR_STOP=1 -d "$DB" -f "/tmp/xp-load-$f.sql" >/dev/null 2>"/tmp/xp-load-$f.log" \
    || { echo "FALHOU $f"; cat "/tmp/xp-load-$f.log"; exit 1; }
done
echo "base carregada em $DB"
