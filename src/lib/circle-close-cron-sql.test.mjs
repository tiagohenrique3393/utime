import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

function assert(condition, label) {
  if (!condition) {
    throw new Error(label);
  }
}

const sql = readFileSync(resolve('supabase/APPLY-PROD-circle-close-00h.sql'), 'utf8');

assert(sql.includes("jobname = 'utime-circle-close-daily'"), 'exige o job das 00:05 já existente');
assert(sql.includes("'5 3 * * *'"), 'confere o horário das 00:05');
assert(sql.includes("cron.schedule(\n    'circle-close-brasilia',\n    '0 3 * * *'"), 'cria só o fechamento das 00:00');
assert(!/cron\.schedule\(\s*'circle-close-brasilia-retry'/.test(sql), 'não cria o retry oficial das 00:05');
assert(!/cron\.schedule\(\s*'utime-circle-close-daily'/.test(sql), 'não recria o job das 00:05');
assert(!/cron\.unschedule/.test(sql), 'não remove agendamento existente');
assert(!/experience_activate|activated_on\s*=/.test(sql), 'não repete a ativação do XP');
assert(!/update\s+public\./i.test(sql), 'não altera dados de usuários');
assert(!/delete\s+from\s+public\./i.test(sql), 'não apaga dados de usuários');
assert(!/insert\s+into\s+public\./i.test(sql), 'não grava dados de usuários');
assert(sql.includes('PAROU, nada mudou'), 'para sem mudar nada quando a conferência falha');
assert(sql.includes("'AGENDADO'"), 'o resultado esperado continua AGENDADO');

console.log('circle-close-cron-sql ok');
