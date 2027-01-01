import { shiftDateKey } from '@/lib/progress-view';
import {
  XP_RULES,
  formatXp,
  accessibleLevel,
  FREE_MAX_LEVEL,
  isLevelId,
  isSealDays,
  sealDays,
  type LevelId,
  type SealDays,
} from '@/lib/xp-rules';

export type XpCategory = 'daily_habits' | 'daily_balance' | 'consistency_bonus' | 'contract_completed' | 'weekly_ranking';

export type XpEvent = {
  id: number;
  category: XpCategory;
  xp: number;
  balanceAfter: number;
  referenceDate: string;
  metadata: { days?: number; done?: number; planned?: number; contractId?: string; position?: number };
};

export type LevelRecord = {
  level: LevelId;
  reachedOn: string;
  balance: number;
  category: XpCategory | null;
  xp: number | null;
};

export type PendingSeal = { presentationId: number; contractId: string; days: SealDays; xp: number; count: number };

export type LevelCredit = { category: XpCategory; days: number | null; xp: number; count: number };

export type PendingLevel = {
  level: LevelId;
  ids: number[];
  previousBalance: number;
  newBalance: number;
  credits: LevelCredit[];
};

export type EvolutionState = {
  today: string;
  premium: boolean;
  balance: number;
  level: LevelId;
  startedOn: string;
  streakDays: number;
  levels: LevelRecord[];
  lastCredit: XpEvent | null;
  sealCounts: Record<SealDays, number> | null;
  pending: { seals: PendingSeal[]; level: PendingLevel | null };
};

export type SealRecord = {
  id: number;
  contractId: string;
  days: SealDays;
  startsOn: string;
  endsOn: string;
  concludedAt: string;
  xp: number;
  historical: boolean;
};

export type PeriodXp = { complete: boolean; total: number | null; categories: Partial<Record<XpCategory, number>> };

export type WeeklyBonus = {
  confirmed: boolean;
  open: boolean;
  /** Semana em curso quando o XP foi ligado no meio dela. */
  ineligible: boolean;
  position: number | null;
  participants: number;
  xp: number | null;
};

const categories: readonly XpCategory[] = ['daily_habits', 'daily_balance', 'consistency_bonus', 'contract_completed', 'weekly_ranking'];

function record(value: unknown): Record<string, unknown> | null {
  return value && typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, unknown>) : null;
}

function whole(value: unknown): number | null {
  return typeof value === 'number' && Number.isInteger(value) && value >= 0 ? value : null;
}

function text(value: unknown) {
  return typeof value === 'string' ? value : '';
}

function dateKey(value: unknown) {
  const raw = text(value);
  return /^\d{4}-\d{2}-\d{2}/.test(raw) ? raw.slice(0, 10) : '';
}

function category(value: unknown): XpCategory | null {
  return categories.find((item) => item === value) ?? null;
}

export function readEvent(value: unknown): XpEvent | null {
  const item = record(value);
  const id = whole(item?.id);
  const kind = category(item?.category);
  const xp = whole(item?.xp);
  const balanceAfter = whole(item?.balanceAfter);
  const referenceDate = dateKey(item?.referenceDate);
  if (!item || id == null || !kind || !xp || balanceAfter == null || !referenceDate) {
    return null;
  }
  const meta = record(item.metadata) ?? {};
  return {
    id,
    category: kind,
    xp,
    balanceAfter,
    referenceDate,
    metadata: {
      days: whole(meta.days) ?? undefined,
      done: whole(meta.done) ?? undefined,
      planned: whole(meta.planned) ?? undefined,
      contractId: text(meta.contractId) || undefined,
      position: whole(meta.position) ?? undefined,
    },
  };
}

export function readHistory(value: unknown): XpEvent[] {
  if (!Array.isArray(value)) {
    return [];
  }
  return value.flatMap((entry) => readEvent(entry) ?? []);
}

function readLevels(value: unknown): LevelRecord[] {
  if (!Array.isArray(value)) {
    return [];
  }
  return value.flatMap((entry) => {
    const item = record(entry);
    const reachedOn = dateKey(item?.reachedOn);
    if (!item || !isLevelId(item.level) || !reachedOn) {
      return [];
    }
    return [{ level: item.level, reachedOn, balance: whole(item.balance) ?? 0, category: category(item.category), xp: whole(item.xp) }];
  }).sort((a, b) => a.level - b.level);
}

function readPendingSeals(value: unknown): PendingSeal[] {
  if (!Array.isArray(value)) {
    return [];
  }
  return value.flatMap((entry) => {
    const item = record(entry);
    const presentationId = whole(item?.presentationId);
    if (!item || presentationId == null || !isSealDays(item.days) || !text(item.contractId)) {
      return [];
    }
    return [{ presentationId, contractId: text(item.contractId), days: item.days, xp: whole(item.xp) ?? 0, count: whole(item.count) ?? 1 }];
  });
}

function readPendingLevel(value: unknown): PendingLevel | null {
  const item = record(value);
  if (!item || !isLevelId(item.level) || !Array.isArray(item.ids)) {
    return null;
  }
  const newBalance = whole(item.newBalance);
  const previousBalance = whole(item.previousBalance);
  const ids = item.ids.flatMap((id) => whole(id) ?? []);
  if (newBalance == null || previousBalance == null || ids.length === 0) {
    return null;
  }
  const credits = (Array.isArray(item.credits) ? item.credits : []).flatMap((entry) => {
    const credit = record(entry);
    const kind = category(credit?.category);
    const xp = whole(credit?.xp);
    return kind && xp ? [{ category: kind, days: whole(credit?.days), xp, count: whole(credit?.count) ?? 1 }] : [];
  });
  return { level: item.level, ids, previousBalance, newBalance, credits };
}

/** `absent`: XP desligado. `null`: resposta inesperada, tratada como falha e nunca como nível inicial. */
export function readState(value: unknown): EvolutionState | 'absent' | null {
  const item = record(value);
  if (!item) {
    return null;
  }
  if (item.active === false) {
    return 'absent';
  }
  const balance = whole(item.balance);
  const today = dateKey(item.today);
  const startedOn = dateKey(item.startedOn);
  if (item.active !== true || balance == null || !isLevelId(item.level) || !today || !startedOn) {
    return null;
  }
  const counts = record(item.sealCounts);
  const pending = record(item.pending);
  const premium = item.premium === true;
  const pendingLevel = readPendingLevel(pending?.level);
  return {
    today,
    premium,
    balance,
    level: accessibleLevel(balance, premium),
    startedOn,
    streakDays: whole(record(item.streak)?.days) ?? 0,
    levels: readLevels(item.levels),
    lastCredit: readEvent(item.lastCredit),
    sealCounts: counts
      ? (Object.fromEntries(sealDays.map((days) => [days, whole(counts[String(days)]) ?? 0])) as Record<SealDays, number>)
      : null,
    pending: {
      seals: readPendingSeals(pending?.seals),
      level: pendingLevel && (premium || pendingLevel.level <= FREE_MAX_LEVEL) ? pendingLevel : null,
    },
  };
}

export function readSeals(value: unknown): SealRecord[] {
  if (!Array.isArray(value)) {
    return [];
  }
  return value.flatMap((entry) => {
    const item = record(entry);
    const id = whole(item?.id);
    if (!item || id == null || !isSealDays(item.days) || !text(item.contractId)) {
      return [];
    }
    return [{
      id,
      contractId: text(item.contractId),
      days: item.days,
      startsOn: dateKey(item.startsOn),
      endsOn: dateKey(item.endsOn),
      concludedAt: text(item.concludedAt),
      xp: whole(item.xp) ?? 0,
      historical: item.historical === true,
    }];
  });
}

export function readPeriod(value: unknown): PeriodXp | null {
  const item = record(value);
  if (!item || typeof item.complete !== 'boolean') {
    return null;
  }
  const source = record(item.categories) ?? {};
  const found: PeriodXp['categories'] = {};
  for (const kind of categories) {
    const xp = whole(source[kind]);
    if (xp != null) {
      found[kind] = xp;
    }
  }
  return { complete: item.complete, total: whole(item.total), categories: found };
}

export function readWeeklyBonus(value: unknown): WeeklyBonus | null {
  const item = record(value);
  if (!item || item.active !== true) {
    return null;
  }
  const open = item.open === true;
  return {
    confirmed: item.confirmed === true,
    open,
    ineligible: open && item.eligible === false,
    position: whole(item.position) || null,
    participants: whole(item.participants) ?? 0,
    // Previsão só com a semana confirmada como válida: sem essa resposta, a tela não promete XP.
    xp: open && item.eligible !== true ? null : whole(item.xp) || null,
  };
}

/** Textos da linha do bônus no ranking geral. `week` é a segunda-feira da semana exibida. */
export function weeklyBonusCopy(bonus: WeeklyBonus, week: string) {
  if (bonus.ineligible) {
    // A semana só não vale quando o XP foi ligado no meio dela: a seguinte já conta.
    const [, month, day] = shiftDateKey(week, 7).split('-');
    return { title: 'BÔNUS SEMANAL', detail: `Esta semana já estava em andamento. O bônus começa em ${day}/${month}.`, value: 'Ver regras' };
  }
  if (!bonus.open && !bonus.confirmed) {
    // O servidor não informa a posição de semana fechada sem crédito: ela pode ser anterior ao XP.
    return { title: 'BÔNUS SEMANAL', detail: 'Nenhum bônus creditado nesta semana.', value: 'Ver regras' };
  }
  return {
    title: bonus.confirmed ? 'BÔNUS SEMANAL CONFIRMADO' : 'BÔNUS SEMANAL PROVISÓRIO',
    detail: bonus.position ? `${bonus.position}º lugar` : 'Sem pontuação válida nesta semana',
    value: bonus.xp ? (bonus.confirmed ? `+${formatXp(bonus.xp)}` : `${formatXp(bonus.xp)} previstos`) : 'Ver regras',
  };
}

/** Função ou tabela ainda não instalada, ou sem permissão: o XP fica oculto e o restante do aplicativo segue. */
export function evolutionMissing(error: { code?: string } | null) {
  return ['PGRST202', 'PGRST205', '42883', '42P01', '42501'].includes(error?.code ?? '');
}

const contractDays = (days: number | null | undefined) => (days ? `Contrato de ${days} dias` : 'Contrato cumprido');
const consistencyDays = (days: number | null | undefined) => (days ? `${days} dias de constância` : 'Constância de hábitos');

export function creditTitle(kind: XpCategory, days?: number | null) {
  switch (kind) {
    case 'daily_habits':
      return 'Hábitos do dia';
    case 'daily_balance':
      return 'Equilíbrio dos três pilares';
    case 'consistency_bonus':
      return consistencyDays(days);
    case 'contract_completed':
      return contractDays(days);
    case 'weekly_ranking':
      return 'Ranking geral da semana';
  }
}

export function creditDetail(event: XpEvent) {
  if (event.category === 'daily_habits' && event.metadata.planned) {
    return `${event.metadata.done ?? 0} de ${event.metadata.planned} hábitos`;
  }
  if (event.category === 'weekly_ranking' && event.metadata.position) {
    return `${event.metadata.position}º lugar no resultado final`;
  }
  return '';
}

function utcDay(key: string) {
  const [year, month, day] = key.split('-').map(Number);
  return Date.UTC(year, month - 1, day) / 86400000;
}

export function daysBetween(from: string, to: string) {
  return Math.round(utcDay(to) - utcDay(from));
}

const months = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];

export function shortDate(key: string) {
  const [, month, day] = key.split('-').map(Number);
  return `${day} ${months[month - 1] ?? ''}`;
}

/** Como na referência (05 dez). O ano só aparece quando não é o atual. */
function historyDate(key: string, today: string) {
  const [year, month, day] = key.slice(0, 10).split('-');
  return `${day} ${months[Number(month) - 1] ?? ''}${year === today.slice(0, 4) ? '' : ` ${year}`}`;
}

export function fullDate(key: string) {
  return key.slice(0, 10).split('-').reverse().join('/');
}

export function relativeDate(key: string, today: string) {
  const distance = daysBetween(key, today);
  return distance === 0 ? 'Hoje' : distance === 1 ? 'Ontem' : historyDate(key, today);
}

export type ChartPoint = LevelRecord & { x: number; y: number };

/** Degraus entre datas reais: cada subida acontece só no dia registrado e a linha segue plana até hoje. */
export function levelChart(levels: readonly LevelRecord[], today: string, width: number, height: number) {
  if (levels.length === 0) {
    return null;
  }
  const start = levels.reduce((first, item) => (item.reachedOn < first ? item.reachedOn : first), levels[0].reachedOn);
  const span = Math.max(1, daysBetween(start, today));
  const highest = levels.reduce<number>((top, item) => Math.max(top, item.level), 1);
  const top = Math.min(XP_RULES.levels.length, highest + 1);
  const rows = Array.from({ length: top }, (_, index) => (index + 1) as LevelId);
  const rowY = (level: number) => height - ((level - 1) / Math.max(1, top - 1)) * height;
  const points: ChartPoint[] = levels.map((item) => ({
    ...item,
    x: (Math.min(span, Math.max(0, daysBetween(start, item.reachedOn))) / span) * width,
    y: rowY(item.level),
  }));
  let line = `M${points[0].x} ${points[0].y}`;
  for (const point of points.slice(1)) {
    line += `H${point.x}V${point.y}`;
  }
  line += `H${width}`;
  return {
    start,
    points,
    rows: rows.map((level) => ({ level, y: rowY(level) })),
    line,
    area: `${line}V${height}H${points[0].x}Z`,
  };
}

/** Datas do eixo, descartando as que encostariam na anterior ou em "Hoje". */
export function chartTicks(points: readonly ChartPoint[], width: number, gap: number) {
  const ticks: { x: number; label: string }[] = [];
  for (const point of points) {
    const previous = ticks[ticks.length - 1]?.x ?? 0;
    if (point.x - previous >= gap && width - point.x >= gap) {
      ticks.push({ x: point.x, label: shortDate(point.reachedOn) });
    }
  }
  return ticks;
}

export type StoryItem =
  | { kind: 'credit'; key: string; date: string; event: XpEvent }
  | { kind: 'level'; key: string; date: string; record: LevelRecord };

/** Níveis e créditos em ordem decrescente. O nível aparece acima do crédito que o causou. */
export function storyItems(levels: readonly LevelRecord[], events: readonly XpEvent[]): StoryItem[] {
  const seen = new Set<number>();
  const items: (StoryItem & { rank: number })[] = [];
  for (const event of events) {
    if (!seen.has(event.id)) {
      seen.add(event.id);
      items.push({ kind: 'credit', key: `credit-${event.id}`, date: event.referenceDate, event, rank: event.balanceAfter });
    }
  }
  for (const item of levels) {
    items.push({ kind: 'level', key: `level-${item.level}`, date: item.reachedOn, record: item, rank: item.balance + item.level / 100 });
  }
  return items.sort((a, b) => (a.date === b.date ? b.rank - a.rank : a.date < b.date ? 1 : -1));
}

export function sealTotals(seals: readonly SealRecord[]) {
  return sealDays.map((days) => {
    const items = seals.filter((seal) => seal.days === days);
    return { days, count: items.length, xp: items.reduce((sum, seal) => sum + (seal.historical ? 0 : seal.xp), 0), items };
  });
}
