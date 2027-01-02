import {
  FREE_MAX_LEVEL,
  MAX_LEVEL,
  accessibleLevel,
  formatNumber,
  formatXp,
  levelFor,
  levelName,
  levelRequirement,
  planProgress,
  type LevelId,
} from '@/lib/xp-rules';

/** Frações X da insígnia no gráfico, medidas na referência de ~400 px e usadas de forma responsiva. */
export const PATH_X: readonly number[] = [0.18, 0.3, 0.42, 0.52, 0.6, 0.68, 0.5, 0.7, 0.8, 0.88];

export const PATH_SEGMENTS = MAX_LEVEL - 1;

export type TrajectoryCardProgress = {
  level: LevelId;
  next: LevelId | null;
  remaining: number;
  percent: number;
  freeCap: boolean;
  zenith: boolean;
};

export type PathProgress = {
  hasLine: boolean;
  /** Segmentos já conquistados por inteiro. */
  completed: number;
  /** 0..1 dentro do segmento atual, pelo comprimento real da curva. */
  frac: number;
  reachedLevel: LevelId;
};

export type BadgeInsight = {
  level: LevelId;
  title: string;
  detail: string;
  status: string;
  tone: 'current' | 'done' | 'future';
};

function safeXp(balance: number) {
  if (!Number.isFinite(balance) || balance < 0) {
    return 0;
  }
  return balance;
}

function clamp01(value: number) {
  if (!Number.isFinite(value)) {
    return 0;
  }
  return Math.min(1, Math.max(0, value));
}

/**
 * Barra do cartão: progresso DENTRO do nível atual, com os limiares oficiais.
 * O gratuito no Bronze mantém a regra oficial de teto (barra cheia, sem apontar para a Prata).
 */
export function trajectoryCardProgress(balance: number, premium: boolean): TrajectoryCardProgress {
  const xp = safeXp(balance);
  const plan = planProgress(xp, premium);
  if (plan.freeCap) {
    return { level: plan.level, next: null, remaining: 0, percent: 100, freeCap: true, zenith: false };
  }
  if (plan.level >= MAX_LEVEL || plan.next == null || plan.target == null) {
    return { level: plan.level, next: null, remaining: 0, percent: 100, freeCap: false, zenith: true };
  }
  const start = levelRequirement(plan.level);
  const span = plan.target - start;
  const gained = Math.max(0, xp - start);
  const percent = span <= 0 ? 100 : clamp01(gained / span) * 100;
  return {
    level: plan.level,
    next: plan.next,
    remaining: Math.max(0, plan.remaining),
    percent: Number.isFinite(percent) ? percent : 0,
    freeCap: false,
    zenith: false,
  };
}

/** XP de referência do caminho: o gratuito não desenha além do Bronze. */
export function pathXp(balance: number, premium: boolean) {
  const xp = safeXp(balance);
  if (premium) {
    return xp;
  }
  return Math.min(xp, levelRequirement(FREE_MAX_LEVEL));
}

/**
 * Progresso da linha dourada. 0 XP não desenha linha.
 * Cada segmento usa (xp - início) / (fim - início), limitado a 0..1.
 */
export function pathProgress(balance: number, premium: boolean): PathProgress {
  const xp = pathXp(balance, premium);
  const reachedLevel = accessibleLevel(xp, premium);
  if (xp <= 0) {
    return { hasLine: false, completed: 0, frac: 0, reachedLevel: 1 };
  }
  if (xp >= levelRequirement(MAX_LEVEL) || reachedLevel >= MAX_LEVEL) {
    return { hasLine: true, completed: PATH_SEGMENTS, frac: 0, reachedLevel: MAX_LEVEL };
  }
  const earned = levelFor(xp);
  const startLevel = earned;
  const endLevel = (earned + 1) as LevelId;
  const start = levelRequirement(startLevel);
  const end = levelRequirement(endLevel);
  const span = end - start;
  const frac = span <= 0 ? 1 : clamp01((xp - start) / span);
  const completed = startLevel - 1;
  return { hasLine: completed > 0 || frac > 0, completed, frac, reachedLevel };
}

export function chartXpLabel(level: LevelId) {
  return `${formatNumber(levelRequirement(level))} XP`;
}

export function nameOnRight(level: LevelId) {
  return level <= 3;
}

export function badgeInsight(level: LevelId, balance: number, premium: boolean): BadgeInsight {
  const xp = safeXp(balance);
  const current = accessibleLevel(xp, premium);
  const title = `NÍVEL ${String(level).padStart(2, '0')} · ${levelName(level).toUpperCase()}`;
  if (level === current) {
    return {
      level,
      title,
      detail: formatXp(xp),
      status: 'Atual',
      tone: 'current',
    };
  }
  if (level < current || xp >= levelRequirement(level)) {
    return {
      level,
      title,
      detail: formatXp(levelRequirement(level)),
      status: 'Conquistado',
      tone: 'done',
    };
  }
  const missing = Math.max(0, levelRequirement(level) - xp);
  return {
    level,
    title,
    detail: formatXp(levelRequirement(level)),
    status: `Faltam ${formatXp(missing)}`,
    tone: 'future',
  };
}

export function remainingCopy(progress: TrajectoryCardProgress) {
  if (progress.freeCap) {
    return 'O plano gratuito chega até o Bronze. Seu XP continua guardado.';
  }
  if (progress.zenith || progress.next == null) {
    return 'Nível máximo';
  }
  return `Faltam ${formatXp(progress.remaining)} para ${levelName(progress.next)}`;
}

export function percentCopy(progress: TrajectoryCardProgress) {
  const value = Math.round(Math.max(0, Math.min(100, progress.percent)));
  return `${Number.isFinite(value) ? value : 0}%`;
}

type Point = { x: number; y: number };

function catmullRom(p0: Point, p1: Point, p2: Point, p3: Point, t: number): Point {
  const t2 = t * t;
  const t3 = t2 * t;
  return {
    x: 0.5 * (2 * p1.x + (-p0.x + p2.x) * t + (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * t2 + (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * t3),
    y: 0.5 * (2 * p1.y + (-p0.y + p2.y) * t + (2 * p0.y - 5 * p1.y + 4 * p2.y - p3.y) * t2 + (-p0.y + 3 * p1.y - 3 * p2.y + p3.y) * t3),
  };
}

export function sampleCurve(points: readonly Point[], steps = 18): Point[] {
  if (points.length === 0) {
    return [];
  }
  if (points.length === 1) {
    return [{ ...points[0] }];
  }
  const sampled: Point[] = [];
  for (let i = 0; i < points.length - 1; i += 1) {
    const p0 = points[Math.max(0, i - 1)];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[Math.min(points.length - 1, i + 2)];
    const last = i === points.length - 2;
    const count = last ? steps : steps;
    for (let s = 0; s < count; s += 1) {
      sampled.push(catmullRom(p0, p1, p2, p3, s / steps));
    }
  }
  sampled.push({ ...points[points.length - 1] });
  return sampled;
}

export function polylineLength(points: readonly Point[]) {
  let length = 0;
  for (let i = 1; i < points.length; i += 1) {
    const dx = points[i].x - points[i - 1].x;
    const dy = points[i].y - points[i - 1].y;
    length += Math.hypot(dx, dy);
  }
  return length;
}

/** Recorta a polilinha no comprimento real correspondente a t (0..1). */
export function slicePolyline(points: readonly Point[], t: number): { path: Point[]; length: number; tip: Point | null } {
  const total = polylineLength(points);
  if (points.length === 0 || total <= 0 || t <= 0) {
    return { path: [], length: 0, tip: points[0] ?? null };
  }
  const target = clamp01(t) * total;
  const path: Point[] = [{ ...points[0] }];
  let walked = 0;
  for (let i = 1; i < points.length; i += 1) {
    const dx = points[i].x - points[i - 1].x;
    const dy = points[i].y - points[i - 1].y;
    const step = Math.hypot(dx, dy);
    if (walked + step >= target) {
      const remain = target - walked;
      const ratio = step <= 0 ? 0 : remain / step;
      const tip = { x: points[i - 1].x + dx * ratio, y: points[i - 1].y + dy * ratio };
      path.push(tip);
      return { path, length: total, tip };
    }
    path.push({ ...points[i] });
    walked += step;
  }
  return { path, length: total, tip: points[points.length - 1] };
}

/** Desenha os segmentos conquistados e a fração do segmento atual pelo comprimento real da curva. */
export function sliceSegments(points: readonly Point[], completed: number, frac: number, steps = 18): { path: Point[]; tip: Point | null } {
  if (points.length === 0 || (completed <= 0 && frac <= 0)) {
    return { path: [], tip: points[0] ?? null };
  }
  const curve = sampleCurve(points, steps);
  const whole = Math.max(0, Math.min(points.length - 1, Math.floor(completed)));
  const path = curve.slice(0, whole * steps + 1).map((point) => ({ ...point }));
  const partial = clamp01(frac);
  if (partial > 0 && whole < points.length - 1) {
    const segment = curve.slice(whole * steps, (whole + 1) * steps + 1);
    const sliced = slicePolyline(segment, partial);
    path.push(...sliced.path.slice(1));
  }
  const tip = path.length > 0 ? path[path.length - 1] : points[0] ?? null;
  return { path, tip };
}

export function svgPath(points: readonly Point[]) {
  if (points.length === 0) {
    return '';
  }
  return points.map((point, index) => `${index === 0 ? 'M' : 'L'}${point.x.toFixed(2)} ${point.y.toFixed(2)}`).join(' ');
}
