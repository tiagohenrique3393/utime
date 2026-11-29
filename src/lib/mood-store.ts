import { supabase } from '../../utils/supabase';
import { todayKey } from '@/lib/habit-day';
import { sanitizeMoodInfluences, type MoodInfluenceId } from '@/lib/mood-expression';
import {
  MOOD_PERIODS,
  canEditMoodPeriod,
  clampMoodLevel,
  dailyMoodAverage,
  moodLevelScore,
  moodPeriodAt,
  type MoodLevel,
  type MoodPeriod,
} from '@/lib/mood-score';

export type MoodExtras = {
  factors: MoodInfluenceId[];
};

export type MoodCheckin = {
  localDate: string;
  period: MoodPeriod;
  level: MoodLevel;
  score: number;
  note?: string | null;
  extras?: MoodExtras | null;
};

type MoodRow = {
  user_id?: string | null;
  local_date?: string | null;
  period?: string | null;
  level?: number | null;
  score?: number | null;
  note?: string | null;
  extras?: unknown;
};

export function parseMoodExtras(raw: unknown): MoodExtras | null {
  if (!raw || typeof raw !== 'object') {
    return null;
  }
  const data = raw as Record<string, unknown>;
  return {
    factors: sanitizeMoodInfluences(Array.isArray(data.factors) ? data.factors.map(String) : []),
  };
}

function serializeMoodExtras(extras: MoodExtras | null | undefined) {
  if (!extras) {
    return null;
  }
  return { factors: sanitizeMoodInfluences(extras.factors) };
}

const cache = new Map<string, MoodCheckin>();
const listeners = new Set<() => void>();
let revision = 0;

function cacheKey(userId: string, localDate: string, period: MoodPeriod) {
  return `${userId}:${localDate}:${period}`;
}

function emit() {
  revision += 1;
  listeners.forEach((listener) => listener());
}

export function subscribeMood(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function getMoodRevision() {
  return revision;
}

export function moodSnapshot(userId: string, localDate: string, period: MoodPeriod): MoodCheckin | null {
  return cache.get(cacheKey(userId, localDate, period)) ?? null;
}

export function moodDayScores(userId: string, localDate: string) {
  return MOOD_PERIODS.map((period) => moodSnapshot(userId, localDate, period)?.score ?? null);
}

export function moodDayAverage(userId: string, localDate: string) {
  return dailyMoodAverage(moodDayScores(userId, localDate));
}

function missingTable(error: { message?: string; code?: string } | null) {
  const text = `${error?.code ?? ''} ${error?.message ?? ''}`.toLowerCase();
  return (
    text.includes('mood_checkins') ||
    text.includes('pgrst205') ||
    text.includes('42p01') ||
    text.includes('does not exist') ||
    text.includes('schema cache')
  );
}

function asPeriod(value: string | null | undefined): MoodPeriod | null {
  if (value === 'manha' || value === 'tarde' || value === 'noite') {
    return value;
  }
  return null;
}

function fromRow(row: MoodRow | null, userId: string): MoodCheckin | null {
  if (!row || row.user_id !== userId || typeof row.local_date !== 'string') {
    return null;
  }
  const period = asPeriod(row.period);
  const level = clampMoodLevel(Number(row.level));
  const storedScore = Number(row.score);
  const score =
    level == null
      ? null
      : Number.isFinite(storedScore)
        ? storedScore
        : moodLevelScore(level);
  if (!period || level == null || score == null) {
    return null;
  }
  return {
    localDate: row.local_date.slice(0, 10),
    period,
    level,
    score,
    note: typeof row.note === 'string' ? row.note : null,
    extras: parseMoodExtras(row.extras) ?? { factors: [] },
  };
}

const moodSelectFull = 'user_id, local_date, period, level, score, note, extras';
const moodSelectCore = 'user_id, local_date, period, level, score';

async function selectMoodRows(query: {
  eqUser: string;
  localDate?: string;
  period?: MoodPeriod;
  through?: string;
}) {
  let request = supabase.from('mood_checkins').select(moodSelectFull).eq('user_id', query.eqUser);
  if (query.localDate) {
    request = request.eq('local_date', query.localDate);
  }
  if (query.period) {
    request = request.eq('period', query.period);
  }
  if (query.through) {
    request = request.lte('local_date', query.through).order('local_date', { ascending: true });
  }
  const single = Boolean(query.localDate && query.period);
  const first = single ? await request.maybeSingle() : await request;
  if (!first.error) {
    return first;
  }
  const message = `${first.error.message ?? ''}`.toLowerCase();
  if (!message.includes('note') && !message.includes('extras')) {
    return first;
  }
  let fallback = supabase.from('mood_checkins').select(moodSelectCore).eq('user_id', query.eqUser);
  if (query.localDate) {
    fallback = fallback.eq('local_date', query.localDate);
  }
  if (query.period) {
    fallback = fallback.eq('period', query.period);
  }
  if (query.through) {
    fallback = fallback.lte('local_date', query.through).order('local_date', { ascending: true });
  }
  return single ? await fallback.maybeSingle() : await fallback;
}

export async function loadMoodCheckin(userId: string, localDate: string, period: MoodPeriod) {
  const { data, error } = await selectMoodRows({ eqUser: userId, localDate, period });
  if (error) {
    return { ok: false as const, message: missingTable(error) ? 'Humor ainda não disponível.' : 'Não foi possível carregar o humor.', row: null };
  }
  const row = fromRow(data as MoodRow | null, userId);
  if (row) {
    cache.set(cacheKey(userId, localDate, period), row);
    emit();
  } else {
    cache.delete(cacheKey(userId, localDate, period));
    emit();
  }
  return { ok: true as const, message: '', row };
}

export async function loadMoodDay(userId: string, localDate = todayKey()) {
  const { data, error } = await selectMoodRows({ eqUser: userId, localDate });
  if (error) {
    return {
      ok: false as const,
      message: missingTable(error) ? 'Humor ainda não disponível.' : 'Não foi possível carregar o humor.',
      rows: [] as MoodCheckin[],
    };
  }
  const rows: MoodCheckin[] = [];
  for (const item of (data as MoodRow[] | null) ?? []) {
    const row = fromRow(item, userId);
    if (row) {
      rows.push(row);
      cache.set(cacheKey(userId, row.localDate, row.period), row);
    }
  }
  emit();
  return { ok: true as const, message: '', rows };
}

export async function loadMoodUntil(userId: string, through: string) {
  const { data, error } = await selectMoodRows({ eqUser: userId, through });
  if (error) {
    return {
      ok: false as const,
      message: missingTable(error) ? 'Humor ainda não disponível.' : 'Não foi possível carregar o humor.',
      rows: [] as MoodCheckin[],
    };
  }
  const rows: MoodCheckin[] = [];
  for (const item of (data as MoodRow[] | null) ?? []) {
    const row = fromRow(item, userId);
    if (row) {
      rows.push(row);
      cache.set(cacheKey(userId, row.localDate, row.period), row);
    }
  }
  emit();
  return { ok: true as const, message: '', rows };
}

export async function saveMoodCheckin(
  userId: string,
  input: {
    localDate?: string;
    period?: MoodPeriod;
    level: number;
    note?: string | null;
    extras?: MoodExtras | null;
    factors?: MoodInfluenceId[];
  },
  now = new Date(),
) {
  const localDate = input.localDate ?? todayKey(now);
  const period = input.period ?? moodPeriodAt(now);
  const today = todayKey(now);
  if (!canEditMoodPeriod(period, localDate, today, now)) {
    return { ok: false as const, message: 'Não é possível registrar humor futuro.', row: null };
  }
  const level = clampMoodLevel(input.level);
  const score = level == null ? null : moodLevelScore(level);
  if (level == null || score == null) {
    return { ok: false as const, message: 'Nível de humor inválido.', row: null };
  }
  const note = typeof input.note === 'string' && input.note.trim() ? input.note.trim().slice(0, 500) : null;
  const extras = serializeMoodExtras(
    input.extras ?? (input.factors ? { factors: sanitizeMoodInfluences(input.factors) } : null),
  );
  const payload = {
    user_id: userId,
    local_date: localDate,
    period,
    level,
    score,
    note,
    extras,
    updated_at: new Date().toISOString(),
  };
  const attempts: { body: Record<string, unknown>; select: string }[] = [
    {
      body: payload,
      select: 'user_id, local_date, period, level, score, note, extras',
    },
    {
      // extras ausente: preserva note
      body: {
        user_id: userId,
        local_date: localDate,
        period,
        level,
        score,
        note,
        updated_at: payload.updated_at,
      },
      select: 'user_id, local_date, period, level, score, note',
    },
    {
      // note/extras ausentes: core do score
      body: {
        user_id: userId,
        local_date: localDate,
        period,
        level,
        score,
        updated_at: payload.updated_at,
      },
      select: 'user_id, local_date, period, level, score',
    },
  ];

  let lastError: { message?: string; code?: string } | null = null;
  for (const attempt of attempts) {
    const { data, error } = await supabase
      .from('mood_checkins')
      .upsert(attempt.body, { onConflict: 'user_id,local_date,period' })
      .select(attempt.select)
      .maybeSingle();
    if (!error) {
      const row =
        fromRow(data as MoodRow | null, userId) ?? {
          localDate,
          period,
          level,
          score,
          note: 'note' in attempt.body ? note : null,
          extras: 'extras' in attempt.body && extras ? parseMoodExtras(extras) : { factors: [] },
        };
      cache.set(cacheKey(userId, localDate, period), row);
      emit();
      return { ok: true as const, message: '', row };
    }
    lastError = error;
    const message = `${error.message ?? ''}`.toLowerCase();
    if (!message.includes('extras') && !message.includes('note')) {
      break;
    }
  }
  return {
    ok: false as const,
    message: missingTable(lastError) ? 'Ainda não foi possível salvar o humor.' : 'Não foi possível salvar o humor.',
    row: null,
  };
}
export function clearMoodCache() {
  cache.clear();
  emit();
}
