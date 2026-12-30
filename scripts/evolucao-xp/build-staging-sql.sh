#!/usr/bin/env bash
# Junta o esquema do repositório num único arquivo para um projeto Supabase de TESTE, novo e vazio.
# Uso: scripts/evolucao-xp/build-staging-sql.sh <arquivo de saída>
# O arquivo se recusa a rodar onde já existe a tabela de perfis, como em produção.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
OUT="$1"
{
  cat <<'SQL'
-- UTime: ESTRUTURA PARA UM PROJETO SUPABASE DE TESTE, NOVO E VAZIO. NUNCA USE EM PRODUÇÃO.
-- Gerado por scripts/evolucao-xp/build-staging-sql.sh. Não contém dados de usuários.
begin;
do $guard$
begin
  if to_regclass('public.profiles') is not null or exists (select 1 from auth.users) then
    raise exception 'PARE: este projeto não está vazio. Este arquivo é só para o projeto de teste novo.';
  end if;
end;
$guard$;
-- As tabelas da produção nasceram com o padrão antigo do Supabase, que dá aos papéis da API acesso
-- às tabelas novas (o RLS limita as linhas). Projeto novo não dá mais. Sem repetir o padrão antigo
-- aqui, o teste teria permissões diferentes das reais.
alter default privileges for role postgres in schema public grant all on tables to anon, authenticated, service_role;
alter default privileges for role postgres in schema public grant all on sequences to anon, authenticated, service_role;
alter default privileges for role postgres in schema public grant execute on functions to anon, authenticated, service_role;
SQL
  while read -r f; do
    printf '\n-- ===== %s.sql =====\n' "$f"
    # "returning" sem aspas é palavra reservada do Postgres. O begin/commit de cada arquivo sai:
    # uma única transação garante que um erro no meio não deixe o projeto pela metade.
    # Endereços reais não vão para o projeto de teste.
    sed -E -e 's/^( *)returning boolean/\1"returning" boolean/' -e '/^(begin|commit);[[:space:]]*$/Id' \
      -e 's/[A-Za-z0-9._-]+@gmail\.com/premium.teste@example.test/g' "$ROOT/supabase/$f.sql"
    printf '\n'
  done <"$ROOT/scripts/evolucao-xp/base-files.txt"
  cat <<'SQL'

-- Volta ao padrão atual do Supabase: o pacote de XP precisa funcionar sem permissões automáticas.
alter default privileges for role postgres in schema public revoke select, insert, update, delete on tables from anon, authenticated, service_role;
alter default privileges for role postgres in schema public revoke usage, select on sequences from anon, authenticated, service_role;
alter default privileges for role postgres in schema public revoke execute on functions from anon, authenticated, service_role;
SQL
  printf "\ncommit;\n\nselect 'ESTRUTURA PRONTA' as resultado, count(*) as tabelas from pg_class where relnamespace = 'public'::regnamespace and relkind = 'r';\n"
} >"$OUT"
echo "gerado: $OUT ($(wc -c <"$OUT") bytes)"
