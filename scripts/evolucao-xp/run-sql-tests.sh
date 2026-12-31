#!/usr/bin/env bash
# Testes de execução real do pacote de XP num Postgres LOCAL.
# Uso: PGHOST=/tmp/pg PGPORT=55432 PGUSER=postgres scripts/evolucao-xp/run-sql-tests.sh
set -euo pipefail
cd "$(dirname "$0")/../.."
scripts/evolucao-xp/load-base.sh utime_base
scripts/evolucao-xp/load-base.sh utime_base_vazia /dev/null
npx tsx --test --test-concurrency=1 scripts/evolucao-xp/sql.test.ts scripts/evolucao-xp/audit.test.ts scripts/evolucao-xp/drift.test.ts scripts/evolucao-xp/profile-fix.test.ts scripts/evolucao-xp/backup.test.ts scripts/evolucao-xp/copia-externa.test.ts scripts/evolucao-xp/premium-gate.test.ts
