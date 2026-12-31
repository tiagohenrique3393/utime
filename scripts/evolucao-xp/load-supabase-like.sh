#!/usr/bin/env bash
# Carrega o esquema como no Supabase: "postgres" NÃO é superusuário e auth/storage têm outros donos.
# Servidor LOCAL próprio, criado com: initdb -U supabase_admin
# Uso: PGHOST=/tmp/pgsb PGPORT=55434 scripts/evolucao-xp/load-supabase-like.sh <banco> [lista de arquivos; /dev/null deixa o banco como um projeto novo]
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
DB="$1"
LISTA="${2:-$ROOT/scripts/evolucao-xp/base-files.txt}"
case "${PGHOST:-}" in
  /*|localhost|127.0.0.1) ;;
  *) echo "Recusado: PGHOST precisa ser local (socket, localhost ou 127.0.0.1)." >&2; exit 1 ;;
esac
export PGOPTIONS="-c client_min_messages=warning"
admin() { psql -X -q -v ON_ERROR_STOP=1 -U supabase_admin "$@"; }
admin -d postgres <<'SQL'
do $$
begin
  if not exists (select 1 from pg_roles where rolname = 'postgres') then
    create role postgres login createdb createrole bypassrls;
    create role supabase_auth_admin login noinherit createrole;
  end if;
end;
$$;
SQL
admin -d postgres -c "drop database if exists \"$DB\" with (force)" -c "create database \"$DB\" owner postgres"
admin -d "$DB" -f "$ROOT/scripts/evolucao-xp/stubs.sql"
admin -d "$DB" <<'SQL'
grant anon, authenticated, service_role to postgres;
alter schema public owner to postgres;
alter schema auth owner to supabase_auth_admin;
alter table auth.users owner to supabase_auth_admin;
alter table auth.identities owner to supabase_auth_admin;
grant usage on schema auth to postgres;
grant all on auth.users, auth.identities to postgres;
alter schema storage owner to postgres;
alter table storage.buckets owner to postgres;
alter table storage.objects owner to postgres;
alter default privileges for role postgres in schema public grant all on tables to anon, authenticated, service_role;
alter default privileges for role postgres in schema public grant execute on functions to anon, authenticated, service_role;
alter default privileges for role postgres in schema public grant all on sequences to anon, authenticated, service_role;
SQL
while read -r f; do
  sed -E 's/^( *)returning boolean/\1"returning" boolean/' "$ROOT/supabase/$f.sql" \
    | psql -X -q -v ON_ERROR_STOP=1 -U postgres -d "$DB" >/dev/null 2>"/tmp/xp-sb-load.log" \
    || { echo "FALHOU $f"; cat /tmp/xp-sb-load.log; exit 1; }
done <"$LISTA"
echo "base carregada em $DB com postgres sem superusuário"
