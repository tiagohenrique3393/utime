-- UTime: RECUPERA linhas da cópia feita por BACKUP-PROD-copia-antes-do-xp.sql.
-- NÃO execute sem autorização explícita do owner (SIM) e sem o agente confirmar o motivo.
-- Para reverter o XP, use ROLLBACK-PROD-evolucao-xp.sql: ele não precisa desta cópia.
--
-- Do jeito que está, só devolve linhas que SUMIRAM. Não apaga e não altera nenhuma linha atual.
-- Para também devolver o valor antigo de linhas ALTERADAS, o agente informa as tabelas em "sobrescrever".
-- Contas excluídas depois da cópia não voltam.

begin;
set local lock_timeout = '8s';
set local statement_timeout = '110s';
-- Dias encerrados e contratos têm travas de aplicativo que recusariam a devolução.
set local session_replication_role = replica;

do $restaura$
declare
  -- >>>
  sobrescrever constant text[] := '{}';
  item record;
  colunas text;
  chave text;
  trocas text;
  vinculos text;
  linhas bigint;
  devolvidas bigint;
  volta integer := 0;
  total bigint := 0;
begin
  if to_regclass('utime_copia._resumo') is null then
    raise exception 'PAROU, nada mudou: não existe cópia para recuperar.';
  end if;
  create temporary table utime_devolvidas (tabela text, linhas bigint) on commit preserve rows;
  loop
    volta := volta + 1;
    devolvidas := 0;
    for item in
      select copy.tabela, to_regclass(format('public.%I', copy.tabela)) as alvo
      from utime_copia._resumo copy
      where to_regclass(format('public.%I', copy.tabela)) is not null
      order by copy.tabela
    loop
      select string_agg(quote_ident(col.attname), ', ' order by col.attnum) filter (where col.attgenerated = ''),
             string_agg(format('%1$I = excluded.%1$I', col.attname), ', ') filter (where col.attgenerated = '')
        into colunas, trocas
      from pg_catalog.pg_attribute col
      where col.attrelid = item.alvo and col.attnum > 0 and not col.attisdropped
        and exists (
          select 1 from pg_catalog.pg_attribute old
          where old.attrelid = format('utime_copia.%I', item.tabela)::regclass and old.attname = col.attname and not old.attisdropped
        );
      select string_agg(quote_ident(col.attname), ', ') into chave
      from pg_catalog.pg_constraint key
      join pg_catalog.pg_attribute col on col.attrelid = key.conrelid and col.attnum = any (key.conkey)
      where key.conrelid = item.alvo and key.contype = 'p';
      -- Sem os vínculos, uma linha voltaria para uma conta que já não existe.
      select string_agg(format('(%s or exists (select 1 from %s target where %s))', parts.empty, parts.target, parts.pair), ' and ') into vinculos
      from (
        select link.oid, link.confrelid::regclass::text as target,
               string_agg(format('source.%I is null', mine.attname), ' or ') as empty,
               string_agg(format('target.%I = source.%I', other.attname, mine.attname), ' and ') as pair
        from pg_catalog.pg_constraint link
        cross join lateral unnest(link.conkey, link.confkey) as cols(mine, other)
        join pg_catalog.pg_attribute mine on mine.attrelid = link.conrelid and mine.attnum = cols.mine
        join pg_catalog.pg_attribute other on other.attrelid = link.confrelid and other.attnum = cols.other
        where link.conrelid = item.alvo and link.contype = 'f'
        group by link.oid, link.confrelid
      ) parts;
      execute format(
        'insert into public.%1$I (%2$s) overriding system value select %2$s from utime_copia.%1$I source where %3$s on conflict %4$s',
        item.tabela, colunas, coalesce(vinculos, 'true'),
        case when volta = 1 and item.tabela = any (sobrescrever) and chave is not null
          then format('(%s) do update set %s', chave, trocas) else 'do nothing' end
      );
      get diagnostics linhas = row_count;
      devolvidas := devolvidas + linhas;
      if linhas > 0 then
        insert into utime_devolvidas values (item.tabela, linhas);
      end if;
    end loop;
    total := total + devolvidas;
    -- Uma tabela pode depender de outra que só voltou nesta passada.
    exit when devolvidas = 0 or volta >= 6;
  end loop;
end;
$restaura$;

commit;

select 'RECUPERADO' as resultado, tabela, sum(linhas) as linhas from utime_devolvidas group by tabela
union all
select 'NADA A RECUPERAR', '', 0 where not exists (select 1 from utime_devolvidas)
order by tabela;
