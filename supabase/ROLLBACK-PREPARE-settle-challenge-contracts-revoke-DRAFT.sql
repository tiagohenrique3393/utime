-- UTime | ROLLBACK DRAFT D — restaura GRANT EXECUTE authenticated em
-- settle_challenge_contracts (estado documentado em desafios.sql).
-- Só se o PREPARE D precisar ser revertido. NÃO EXECUTAR sem autorização.

revoke all on function public.settle_challenge_contracts(timestamptz)
  from public, anon;

grant execute on function public.settle_challenge_contracts(timestamptz)
  to authenticated;
