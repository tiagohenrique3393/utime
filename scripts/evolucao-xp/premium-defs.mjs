#!/usr/bin/env node
/**
 * Funções de Premium do banco oficial: do resultado do diagnóstico até a conferência do pacote.
 * Trabalha só com arquivos. Não se conecta a nada.
 *
 *   node scripts/evolucao-xp/premium-defs.mjs montar <resultado> <definicoes.sql>
 *       Lê o que o owner enviou do DIAGNOSE-PROD-funcoes-premium-READ-ONLY.sql (CSV, JSON, Markdown ou
 *       colunas separadas por tabulação) e escreve as definições. Recusa texto que não bate com o código.
 *   node scripts/evolucao-xp/premium-defs.mjs codigos <definicoes.sql>
 *       Mostra o código de cada função do arquivo.
 *   node scripts/evolucao-xp/premium-defs.mjs aceitar <definicoes.sql> <resultado> [--gravar]
 *       SÓ depois da análise e de premium-gate.test.ts passar. Sem --gravar, apenas mostra o que mudaria.
 *       Muda os arquivos do repositório onde este script está. O código aceito é o do resultado da produção.
 *
 * Diretivas opcionais no arquivo de definições, para quando o plano não vem só de profiles.plan
 * (":uid" é trocado pela pessoa do teste):
 *   -- @plano premium: insert into public.assinaturas (user_id, ativa) values (:uid, true)
 *   -- @plano free: delete from public.assinaturas where user_id = :uid
 *   -- @plano vencido: update public.assinaturas set vence_em = now() - interval '1 second' where user_id = :uid
 */
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const supabase = resolve(here, '../../supabase');
/** Tudo o que decide quem é Premium: as duas funções que o XP chama e o que elas usam. */
export const GATES = ['challenge_is_premium', 'utime_require_premium'];
const LISTA = 'utime_lifetime_emails';
export const CADEIA = [...GATES, 'utime_ensure_lifetime_plan', 'utime_user_is_lifetime', 'utime_lifetime_user_ids', LISTA,
  'utime_user_has_lifetime', 'utime_user_has_lifetime_email', 'utime_my_plan', 'protect_profile_plan'];
export const PACOTE = ['VERIFY-BEFORE-PROD-evolucao-xp-READ-ONLY.sql', 'APPLY-PROD-evolucao-xp.sql'];
const DIAGNOSE = 'DIAGNOSE-PROD-funcoes-premium-READ-ONLY.sql';
const ESPELHO = 'premium-funcoes-producao';

/** Mesma conta do VERIFY-BEFORE: sem comentários, espaços e quebras de linha. */
export const codigo = (texto) =>
  createHash('md5').update(texto.replace(/\/\*[^]*?\*\//g, '').replace(/--[^\n]*/g, '').replace(/\s/g, '')).digest('hex').slice(0, 12);

/** Funções de um arquivo SQL, também as criadas dentro de execute $fn$ ... $fn$. */
export function funcoesDo(sql) {
  const achadas = [];
  const inicio = /create\s+(?:or\s+replace\s+)?function\s+(?:public\.)?([a-z_0-9]+)\s*\(/gi;
  for (const item of sql.matchAll(inicio)) {
    const corpo = /\bas\s+(\$[a-z_0-9]*\$)([^]*?)\1/i.exec(sql.slice(item.index));
    if (corpo) achadas.push({ nome: item[1].toLowerCase(), texto: corpo[2], codigo: codigo(corpo[2]) });
  }
  return achadas;
}

export function planoDo(sql) {
  const plano = {};
  for (const [, nome, comando] of sql.matchAll(/^--\s*@plano\s+(premium|free|vencido):\s*(.+)$/gm)) plano[nome] = comando.trim().replace(/;$/, '');
  return plano;
}

/** Troca o código aceito de cada função no bloco de conferência: só a versão analisada passa. */
export function aceitar(texto, codigos) {
  let novo = texto;
  for (const [nome, valor] of Object.entries(codigos)) {
    const linha = new RegExp(`(\\["public\\.${nome}\\([a-z]*\\)", "[a-z\\[\\]]+", "[a-z]*", ")([0-9a-f ]+)(")`);
    if (!linha.test(novo)) throw new Error(`Linha de ${nome} não encontrada no bloco de conferência.`);
    novo = novo.replace(linha, `$1${valor}$3`);
  }
  return novo;
}

/**
 * O projeto de teste guarda um endereço fictício no lugar dos reais (build-staging-sql.sh), e isso muda o código da
 * lista de vitalícios. A troca vale só na memória do teste e só para esse texto; os arquivos do owner não mudam.
 */
export const paraProjetoDeTeste = (sql) =>
  sql.includes(`["public.${LISTA}()"`) ? aceitar(sql, { [LISTA]: codigo("SELECT ARRAY['premium.teste@example.test','premium.teste@example.test']::text[];") }) : sql;

function csv(texto) {
  const linhas = [];
  let linha = [];
  let campo = '';
  let aspas = false;
  for (let i = 0; i < texto.length; i += 1) {
    const letra = texto[i];
    if (aspas) {
      if (letra === '"' && texto[i + 1] === '"') { campo += '"'; i += 1; } else if (letra === '"') aspas = false;
      else campo += letra;
    } else if (letra === '"' && campo === '') aspas = true;
    else if (letra === ',') { linha.push(campo); campo = ''; } else if (letra === '\n') {
      linhas.push([...linha, campo.replace(/\r$/, '')]);
      linha = [];
      campo = '';
    } else campo += letra;
  }
  if (campo || linha.length) linhas.push([...linha, campo]);
  return linhas;
}

export function lerResultado(texto) {
  const limpo = texto.replace(/^\uFEFF/, '').trim();
  let linhas;
  if (limpo.startsWith('[')) linhas = JSON.parse(limpo).map((item) => [item.n, item.objeto, item.tipo, item.conteudo]);
  else if (/^\|/.test(limpo)) {
    // O próprio texto das funções pode ter "|": só as três primeiras colunas são cortadas.
    linhas = limpo.split('\n').map((linha) => /^\|\s*(\d+)\s*\|\s*(.*?)\s*\|\s*(.*?)\s*\| ?(.*?)\s*\|\s*$/.exec(linha)?.slice(1).map((v) => v.replace(/\\\|/g, '|'))).filter(Boolean);
  } else if (/^(n|\d+)\t/.test(limpo)) linhas = limpo.split('\n').map((linha) => { const [n, objeto, tipo, ...resto] = linha.split('\t'); return [n, objeto, tipo, resto.join('\t')]; });
  else linhas = csv(limpo);
  const uteis = linhas.filter(([n]) => /^\d+$/.test(String(n))).map(([n, objeto, tipo, conteudo]) => ({ n: Number(n), objeto, tipo, conteudo: String(conteudo ?? '') }));
  if (!uteis.some((item) => item.tipo === 'FUNÇÃO')) throw new Error('Resultado sem linhas de FUNÇÃO. Confira se é o do DIAGNOSE inteiro.');
  const numeros = uteis.map((item) => item.n).sort((a, b) => a - b);
  const falta = numeros.findIndex((n, posicao) => n !== posicao);
  if (falta >= 0) throw new Error(`Resultado incompleto: falta a linha ${falta} (ou há linha repetida). Peça o resultado inteiro.`);
  return uteis.sort((a, b) => a.n - b.n);
}

const ajuste = (texto) =>
  texto.split(/, (?=[a-z_.]+=)/).map((item) => {
    const [, nome, valor] = /^([a-z_.]+)=(.*)$/s.exec(item) ?? [];
    if (!nome) throw new Error(`Configuração não reconhecida: ${item}`);
    if (nome === 'search_path') return `set search_path = ${valor.replace(/""/g, "''")}`;
    return `set ${nome} = '${valor.replace(/'/g, "''")}'`;
  }).join('\n');

const base = () => readdirSync(supabase).filter((nome) => nome.endsWith('.sql')).map((nome) => readFileSync(resolve(supabase, nome), 'utf8'));

/** Resultado do diagnóstico -> { sql, avisos, codigos }. */
export function montar(linhas) {
  const avisos = [];
  const codigos = {};
  const partes = [];
  const arquivos = base();
  const conhecidas = new Set(arquivos.flatMap((sql) => [...sql.matchAll(/create table (?:if not exists )?public\.([a-z_0-9]+)/gi)].map((item) => `public.${item[1]}`)));
  const doRepositorio = arquivos.flatMap(funcoesDo);

  const tabelas = [...new Set(linhas.filter((item) => item.tipo === 'TABELA').map((item) => item.objeto))].filter((nome) => !conhecidas.has(nome));
  for (const nome of tabelas) {
    const da = (tipo) => linhas.filter((item) => item.objeto === nome && item.tipo === tipo).map((item) => item.conteudo);
    const [resumo] = da('TABELA');
    avisos.push(`${nome} não existe no repositório: criada só com colunas e permissões. Chaves, padrões e gatilhos precisam ser pedidos à parte. ${resumo}`);
    const direitos = (papel) => new RegExp(`${papel}: ([A-Z, ]+|nada)`).exec(resumo)?.[1].trim() ?? 'nada';
    partes.push([
      `create table if not exists ${nome} (${da('COLUNAS')[0]});`,
      `revoke all on table ${nome} from public, anon, authenticated;`,
      ...['anon', 'authenticated'].filter((papel) => direitos(papel) !== 'nada').map((papel) => `grant ${direitos(papel)} on table ${nome} to ${papel};`),
      /RLS ligado/.test(resumo) ? `alter table ${nome} enable row level security;` : `alter table ${nome} disable row level security;`,
      ...da('POLÍTICA').map((texto) => {
        const [, politica, comando, tipo, papeis, usando, confere] = /^(.*?) \| (\w+) \| (permissiva|restritiva) \| papéis (.*?) \| using (.*) \| check (.*)$/s.exec(texto) ?? [];
        if (!politica) throw new Error(`Política não reconhecida em ${nome}: ${texto}`);
        return `create policy "${politica}" on ${nome} as ${tipo === 'permissiva' ? 'permissive' : 'restrictive'} for ${comando} to ${papeis}${usando === '-' ? '' : ` using (${usando})`}${confere === '-' ? '' : ` with check (${confere})`};`;
      }),
    ].join('\n'));
  }

  const funcoes = linhas.filter((item) => item.tipo === 'FUNÇÃO');
  // As dependências vêm antes: função SQL é validada na criação.
  for (const { objeto, conteudo } of [...funcoes].reverse()) {
    const campos = /^código ([0-9a-f]{12}) \((igual ao|DIFERENTE do) repositório\) \| devolve (.*?) \| argumentos (.*?) \| (\w+) \| (volatile|stable|immutable) \| (SECURITY \w+) \| dono (\S+) \| (.*?) \| executam: (.*?) \| acl (.*)$/s.exec(conteudo);
    if (!campos) throw new Error(`Linha de FUNÇÃO não reconhecida: ${objeto}`);
    const [, esperado, , devolve, argumentos, linguagem, volatilidade, seguranca, dono, configuracao, executam, acl] = campos;
    const nome = objeto.replace(/^public\./, '').replace(/\(.*$/, '');
    let texto = linhas.filter((item) => item.objeto === objeto && item.tipo === 'TEXTO').map((item) => item.conteudo).join('\n');
    let listaDerivada = false;
    if (nome === LISTA) {
      // O diagnóstico mascara os endereços dos vitalícios. A lista só passa se o código da produção fechar com
      // os endereços que o repositório já tem, na mesma ordem; nenhum endereço vai para o arquivo nem para a tela.
      const enderecos = [...(doRepositorio.find((item) => item.nome === LISTA && item.texto.includes('@'))?.texto ?? '').matchAll(/'([^'\s]+@[^'\s]+)'/g)].map((item) => item[1]);
      let posicao = 0;
      const preenchido = (texto || `SELECT ARRAY[${enderecos.map(() => "'<e-mail>'").join(',')}]::text[];`).replace(/<e-mail>/g, () => enderecos[posicao++] ?? '<e-mail>');
      listaDerivada = enderecos.length > 0 && posicao === enderecos.length && codigo(preenchido) === esperado;
      if (listaDerivada) avisos.push(`${objeto}: endereços mascarados. O código ${esperado} fecha com os ${enderecos.length} endereços que o repositório já tem, na mesma ordem; o arquivo reaproveita a lista do banco, sem escrevê-los.`);
    }
    if (!texto && !listaDerivada) {
      texto = doRepositorio.find((item) => item.nome === nome && item.codigo === esperado)?.texto;
      if (!texto) throw new Error(`${objeto}: o diagnóstico não trouxe o texto e o repositório não tem o código ${esperado}.`);
    }
    if (!listaDerivada && codigo(texto) !== esperado) {
      throw new Error(`${objeto}: código ${codigo(texto)}, esperado ${esperado}: ${/<(e-mail|uuid|valor oculto)>/.test(texto) ? 'há valor mascarado que o repositório não consegue provar' : 'texto incompleto ou alterado na cópia'}.`);
    }
    if (CADEIA.includes(nome)) codigos[nome] = esperado;
    if (dono !== 'postgres') avisos.push(`${objeto}: o dono é ${dono}, não postgres.`);
    if (/PUBLIC executa|[{,]=X/.test(acl)) avisos.push(`${objeto}: aberta a PUBLIC.`);
    const quem = executam === 'nenhum papel do aplicativo' ? [] : executam.split(', ');
    const assinatura = objeto.includes('.') ? objeto : `public.${objeto}`;
    const permissoes = [
      `alter function ${assinatura} owner to ${dono};`,
      `revoke all on function ${assinatura} from public, anon, authenticated, service_role;`,
      ...(/PUBLIC executa|[{,]=X/.test(acl) ? [`grant execute on function ${assinatura} to public;`] : quem.length ? [`grant execute on function ${assinatura} to ${quem.join(', ')};`] : []),
    ];
    if (listaDerivada) {
      partes.push([
        '-- Endereços não aparecem aqui: a lista que o banco já tem é regravada com o texto da produção.',
        'do $lista$',
        'begin',
        `  execute format('create or replace function ${assinatura.replace(/\(.*$/, '')}() returns ${devolve} language ${linguagem} ${volatilidade} ${seguranca.toLowerCase()} set search_path = '''' as %L',`,
        `    'SELECT ARRAY[' || (select string_agg(quote_literal(item.endereco), ',' order by item.ordem) from unnest(${assinatura}) with ordinality item(endereco, ordem)) || ']::text[];');`,
        'end;',
        '$lista$;',
        ...permissoes,
      ].join('\n'));
      continue;
    }
    const marca = texto.includes('$utime$') ? '$utime_def$' : '$utime$';
    partes.push([
      `create or replace function ${assinatura.replace(/\(.*$/, '')}(${argumentos === 'nenhum' ? '' : argumentos})`,
      `returns ${devolve}`,
      `language ${linguagem}`,
      volatilidade,
      seguranca.toLowerCase(),
      ...(configuracao === 'sem search_path fixo' ? [] : [ajuste(configuracao)]),
      `as ${marca}`,
      texto,
      `${marca};`,
      ...permissoes,
    ].join('\n'));
  }
  const sql = `-- UTime: funções de Premium como estão no banco oficial, montadas por scripts/evolucao-xp/premium-defs.mjs.\n-- Uso: XP_PREMIUM_DEFS=<este arquivo> no teste scripts/evolucao-xp/premium-gate.test.ts.\nset check_function_bodies = off;\n\n${partes.join('\n\n')}\n\nreset check_function_bodies;\n`;
  return { sql, avisos, codigos };
}

/** Tudo o que muda no repositório quando as definições são aprovadas. */
export function planoDeAceite(sql, linhas) {
  const achadas = funcoesDo(sql);
  const { codigos } = montar(linhas);
  for (const nome of GATES) {
    const [funcao, ...resto] = achadas.filter((item) => item.nome === nome);
    if (!funcao || resto.length) throw new Error(`O arquivo precisa ter ${nome} uma única vez.`);
    if (funcao.codigo !== codigos[nome]) throw new Error(`${nome}: o arquivo tem o código ${funcao.codigo} e a produção ${codigos[nome]}. Só o texto da produção pode ser aceito.`);
  }
  const arquivos = new Map();
  for (const nome of PACOTE) arquivos.set(resolve(supabase, nome), aceitar(readFileSync(resolve(supabase, nome), 'utf8'), codigos));
  let diagnose = readFileSync(resolve(supabase, DIAGNOSE), 'utf8');
  for (const [nome, valor] of Object.entries(codigos)) {
    const linha = new RegExp(`(\\('${nome}', ')([0-9a-f ]+)(')`);
    if (!linha.test(diagnose)) throw new Error(`Linha de ${nome} não encontrada no diagnóstico.`);
    diagnose = diagnose.replace(linha, `$1${valor}$3`);
  }
  arquivos.set(resolve(supabase, DIAGNOSE), diagnose);
  arquivos.set(resolve(supabase, `${ESPELHO}.sql`), sql);
  const lista = resolve(here, 'base-files.txt');
  const nomes = readFileSync(lista, 'utf8').trim().split('\n').filter((nome) => nome !== ESPELHO);
  arquivos.set(lista, `${[...nomes, ESPELHO].join('\n')}\n`);
  return { codigos, arquivos };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [comando, entrada, saida] = process.argv.slice(2);
  try {
    if (comando === 'montar' && entrada && saida && !saida.startsWith('--')) {
      const { sql, avisos, codigos } = montar(lerResultado(readFileSync(entrada, 'utf8')));
      writeFileSync(saida, sql);
      for (const [nome, valor] of Object.entries(codigos)) console.log(`${nome}: ${valor}`);
      avisos.forEach((texto) => console.log(`ATENÇÃO: ${texto}`));
      console.log(`Definições em ${saida}`);
    } else if (comando === 'codigos' && entrada) {
      for (const item of funcoesDo(readFileSync(entrada, 'utf8'))) console.log(`${item.nome}: ${item.codigo}`);
    } else if (comando === 'aceitar' && entrada && saida && !saida.startsWith('--')) {
      const { codigos, arquivos } = planoDeAceite(readFileSync(entrada, 'utf8'), lerResultado(readFileSync(saida, 'utf8')));
      for (const [nome, valor] of Object.entries(codigos)) console.log(`${nome}: ${valor}`);
      for (const [caminho, texto] of arquivos) {
        const muda = !existsSync(caminho) || readFileSync(caminho, 'utf8') !== texto;
        console.log(`${muda ? 'muda' : 'igual'}: ${caminho}`);
        if (muda && process.argv.includes('--gravar')) writeFileSync(caminho, texto);
      }
      if (process.argv.includes('--gravar')) process.exitCode = spawnSync('node', [resolve(here, 'split-apply.mjs')], { stdio: 'inherit' }).status ?? 1;
      else console.log('Nada foi gravado. As partes do APPLY são refeitas ao gravar.');
    } else throw new Error('Use: montar <resultado> <definicoes.sql> | codigos <definicoes.sql> | aceitar <definicoes.sql> <resultado> [--gravar]');
  } catch (erro) {
    console.error(`PAROU. ${erro.message}`);
    process.exitCode = 1;
  }
}
