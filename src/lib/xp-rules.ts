/**
 * Regras de XP do aplicativo. Fonte única das telas, das explicações e das prévias.
 * O banco usa a cópia em supabase/APPLY-PROD-evolucao-xp.sql (experience_rules).
 * xp-rules-sql.test.mjs falha se as duas divergirem.
 */
export const XP_RULES = {
  version: 'xp-1',
  qualifyingPercent: 70,
  levels: [
    { level: 1, xp: 0 },
    { level: 2, xp: 250 },
    { level: 3, xp: 750 },
    { level: 4, xp: 1500 },
    { level: 5, xp: 3000 },
    { level: 6, xp: 6000 },
    { level: 7, xp: 12000 },
    { level: 8, xp: 20000 },
    { level: 9, xp: 35000 },
    { level: 10, xp: 60000 },
  ],
  habits: [
    { minPercent: 30, xp: 5 },
    { minPercent: 50, xp: 10 },
    { minPercent: 70, xp: 20 },
    { minPercent: 80, xp: 25 },
    { minPercent: 90, xp: 30 },
    { minPercent: 100, xp: 40 },
  ],
  balance: [
    { minPercent: 70, xp: 10 },
    { minPercent: 100, xp: 20 },
  ],
  consistency: [
    { days: 3, xp: 15 },
    { days: 7, xp: 50 },
    { days: 14, xp: 100 },
    { days: 21, xp: 150 },
    { days: 30, xp: 250 },
    { days: 60, xp: 500 },
    { days: 90, xp: 1000 },
    { days: 180, xp: 2000 },
    { days: 365, xp: 5000 },
  ],
  contracts: [
    { days: 7, xp: 150 },
    { days: 14, xp: 350 },
    { days: 21, xp: 600 },
    { days: 28, xp: 1000 },
  ],
  ranking: {
    podium: [
      { position: 1, xp: 150 },
      { position: 2, xp: 125 },
      { position: 3, xp: 100 },
    ],
    top: [
      { maxPercent: 10, xp: 80 },
      { maxPercent: 25, xp: 50 },
      { maxPercent: 50, xp: 30 },
    ],
    participation: 20,
  },
} as const;

export type LevelId = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10;
export type SealDays = 7 | 14 | 21 | 28;

export const MAX_LEVEL: LevelId = 10;
/** Bronze. O gratuito não passa deste nível, mesmo com XP suficiente para os seguintes. */
export const FREE_MAX_LEVEL: LevelId = 2;

const levelNames: Record<LevelId, string> = {
  1: 'Iniciante',
  2: 'Bronze',
  3: 'Prata',
  4: 'Ouro',
  5: 'Platina',
  6: 'Diamante',
  7: 'Titânio Negro',
  8: 'Mestre',
  9: 'Lendário',
  10: 'Zênite',
};

const sealNames: Record<SealDays, string> = {
  7: 'Ouro',
  14: 'Platina',
  21: 'Diamante',
  28: 'Titânio Negro',
};

export const levelIds: readonly LevelId[] = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
export const sealDays: readonly SealDays[] = [7, 14, 21, 28];

export function isLevelId(value: unknown): value is LevelId {
  return typeof value === 'number' && Number.isInteger(value) && value >= 1 && value <= MAX_LEVEL;
}

export function isSealDays(value: unknown): value is SealDays {
  return value === 7 || value === 14 || value === 21 || value === 28;
}

export function levelName(level: LevelId) {
  return levelNames[level];
}

export function levelNumber(level: LevelId) {
  return String(level).padStart(2, '0');
}

export function levelLabel(level: LevelId) {
  return `Nível ${levelNumber(level)}, ${levelNames[level]}`;
}

export function levelRequirement(level: LevelId) {
  return XP_RULES.levels[level - 1].xp;
}

export function levelFor(xp: number): LevelId {
  let reached: LevelId = 1;
  for (const id of levelIds) {
    if (xp >= levelRequirement(id)) {
      reached = id;
    }
  }
  return reached;
}

/** Nível que o plano libera. O saldo de XP continua o mesmo. */
export function accessibleLevel(xp: number, premium: boolean): LevelId {
  const earned = levelFor(xp);
  if (premium || earned <= FREE_MAX_LEVEL) {
    return earned;
  }
  return FREE_MAX_LEVEL;
}

export function levelLockedForPlan(level: LevelId, premium: boolean) {
  return !premium && level > FREE_MAX_LEVEL;
}

export function sealName(days: SealDays) {
  return sealNames[days];
}

export function sealTitle(days: SealDays) {
  return `Selo de ${sealNames[days]}`;
}

/** Escala oficial: saldo total sobre o requisito TOTAL do próximo nível. */
export function levelProgress(balance: number, level: LevelId) {
  if (level >= MAX_LEVEL) {
    return { next: null, target: null, remaining: 0, percent: 100 };
  }
  const next = (level + 1) as LevelId;
  const target = levelRequirement(next);
  return {
    next,
    target,
    remaining: Math.max(0, target - balance),
    percent: Math.min(100, Math.max(0, (balance * 100) / target)),
  };
}

/**
 * Progresso do plano. No gratuito, depois do Bronze a barra fica cheia
 * e não aponta para a Prata.
 */
export function planProgress(balance: number, premium: boolean) {
  const level = accessibleLevel(balance, premium);
  if (!premium && level >= FREE_MAX_LEVEL) {
    return { level, next: null, target: null, remaining: 0, percent: 100, freeCap: true };
  }
  return { level, ...levelProgress(balance, level), freeCap: false };
}

function highestBand(bands: readonly { minPercent: number; xp: number }[], done: number, planned: number) {
  let xp = 0;
  for (const band of bands) {
    if (done * 100 >= planned * band.minPercent) {
      xp = band.xp;
    }
  }
  return xp;
}

export function habitsXp(done: number, planned: number) {
  return planned > 0 && done > 0 ? highestBand(XP_RULES.habits, done, planned) : 0;
}

export type PillarCount = { done: number; planned: number };

export function balanceXp(pillars: readonly PillarCount[]) {
  if (pillars.length !== 3 || pillars.some((pillar) => pillar.planned <= 0)) {
    return 0;
  }
  return Math.min(...pillars.map((pillar) => highestBand(XP_RULES.balance, pillar.done, pillar.planned)));
}

export function contractXp(days: number) {
  return XP_RULES.contracts.find((item) => item.days === days)?.xp ?? 0;
}

/** `valid` = participantes com pontuação maior que zero. */
export function rankingXp(position: number, valid: number) {
  if (position <= 0 || valid <= 0) {
    return 0;
  }
  const podium = XP_RULES.ranking.podium.find((item) => item.position === position);
  if (podium) {
    return podium.xp;
  }
  const top = XP_RULES.ranking.top.find((item) => position * 100 <= valid * item.maxPercent);
  return top?.xp ?? XP_RULES.ranking.participation;
}

export function nextConsistencyGoal(days: number) {
  return XP_RULES.consistency.find((item) => item.days > days) ?? null;
}

const grouped = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 0, useGrouping: true });

export function formatNumber(value: number) {
  return grouped.format(value);
}

export function formatXp(value: number) {
  return `${formatNumber(value)} XP`;
}

/** Ganho confirmado. Zero nunca é exibido como ganho. */
export function formatGain(value: number) {
  return value > 0 ? `+${formatXp(value)}` : '';
}
