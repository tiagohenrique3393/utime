-- UTime | ROLLBACK DRAFT C — restaura GRANT EXECUTE authenticated em
-- circle_are_friends_as_of (estado documentado em APPLY-PROD-circle-friends-as-of-*).
-- Só se o PREPARE C precisar ser revertido. NÃO EXECUTAR sem autorização.

revoke all on function public.circle_are_friends_as_of(uuid, uuid, timestamptz)
  from public, anon;
revoke all on function public.circle_are_friends_as_of(uuid, uuid, date)
  from public, anon;

grant execute on function public.circle_are_friends_as_of(uuid, uuid, timestamptz)
  to authenticated;
grant execute on function public.circle_are_friends_as_of(uuid, uuid, date)
  to authenticated;
