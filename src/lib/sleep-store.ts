import { supabase } from '../../utils/supabase';
import { todayKey } from '@/lib/habit-day';
import {
  emptySleepExtras,
  sanitizeSleepDescriptors,
  sanitizeWakeFeeling,
  type CircadianInput,
  type CircadianMorningLight,
  type CircadianRoutineFit,
  type SleepYesNo,
  type SleepExtras,
} from '@/lib/sleep-extras';
import {
  DEFAULT_SLEEP_GOAL_HOURS,
  clampSleepHours,
  clampSleepQuality,
  sleepScore,
} from '@/lib/sleep-score';

export type SleepCheckin = {
  localDate: string;
  hours: number;
  quality: number;
  goalHours: number;
  score: number;
  note?: string | null;
  extras?: SleepExtras | null;
};

type SleepRow = {
  user_id?: string | null;
  local_date?: string | null;
  hours?: number | null;
  quality?: number | null;
  goal_hours?: number | null;
  score?: number | null;
  note?: string | null;
  extras?: unknown;
};

function asRoutineFit(value: unknown): CircadianRoutineFit {
  return value === 'sim' || value === 'mais_cedo' || value === 'mais_tarde' ? value : null;
}

function asMorningLight(value: unknown): CircadianMorningLight {
  return value === 'sim' || value === 'nao' ? value : null;
}

function asYesNo(value: unknown): SleepYesNo {
  return value === 'sim' || value === 'nao' ? value : null;
}

function asClock(value: unknown): string | null {
  return typeof value === 'string' && /^\d{1,2}:\d{2}$/.test(value) ? value : null;
}

function asNumberOrNull(value: unknown) {
  return Number.isFinite(Number(value)) ? Number(value) : null;
}

export function parseSleepExtras(raw: unknown): SleepExtras | null {
  if (!raw || typeof raw !== 'object') {
    return null;
  }
  const data = raw as Record<string, unknown>;
  const circadianRaw =
    data.circadian && typeof data.circadian === 'object' ? (data.circadian as Record<string, unknown>) : {};
  const circadian: CircadianInput = {
    bedtime: asClock(circadianRaw.bedtime),
    wakeTime: asClock(circadianRaw.wakeTime),
    routineFit: asRoutineFit(circadianRaw.routineFit),
    morningLight: asMorningLight(circadianRaw.morningLight),
    daylightExposure: asYesNo(circadianRaw.daylightExposure),
    intenseLightBeforeSleep: asYesNo(circadianRaw.intenseLightBeforeSleep),
    nightShiftOrJetLag: asYesNo(circadianRaw.nightShiftOrJetLag),
    daytimeSleepiness: asYesNo(circadianRaw.daytimeSleepiness),
    estimatedHours: asNumberOrNull(circadianRaw.estimatedHours),
    manualOverrideHours: asNumberOrNull(circadianRaw.manualOverrideHours),
    version: asNumberOrNull(circadianRaw.version),
  };
  return {
    descriptors: sanitizeSleepDescriptors(Array.isArray(data.descriptors) ? data.descriptors.map(String) : []),
    wakeFeeling: sanitizeWakeFeeling(typeof data.wakeFeeling === 'string' ? data.wakeFeeling : null),
    circadian,
  };
}

function serializeSleepExtras(extras: SleepExtras | null | undefined) {
  if (!extras) {
    return null;
  }
  return {
    descriptors: sanitizeSleepDescriptors(extras.descriptors),
    wakeFeeling: sanitizeWakeFeeling(extras.wakeFeeling),
    circadian: {
      bedtime: asClock(extras.circadian?.bedtime),
      wakeTime: asClock(extras.circadian?.wakeTime),
      routineFit: asRoutineFit(extras.circadian?.routineFit),
      morningLight: asMorningLight(extras.circadian?.morningLight),
      daylightExposure: asYesNo(extras.circadian?.daylightExposure),
      intenseLightBeforeSleep: asYesNo(extras.circadian?.intenseLightBeforeSleep),
      nightShiftOrJetLag: asYesNo(extras.circadian?.nightShiftOrJetLag),
      daytimeSleepiness: asYesNo(extras.circadian?.daytimeSleepiness),
      estimatedHours: asNumberOrNull(extras.circadian?.estimatedHours),
      manualOverrideHours: asNumberOrNull(extras.circadian?.manualOverrideHours),
      version: asNumberOrNull(extras.circadian?.version) ?? 2,
    },
  };
}

const cache = new Map<string, SleepCheckin>();
const listeners = new Set<() => void>();

function cacheKey(userId: string, localDate: string) {
  return `${userId}:${localDate}`;
}

function emit() {
  listeners.forEach((listener) => listener());
}

export function subscribeSleep(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function sleepSnapshot(userId: string, localDate: string): SleepCheckin | null {
  return cache.get(cacheKey(userId, localDate)) ?? null;
}

function missingTable(error: { message?: string; code?: string } | null) {
  const text = `${error?.code ?? ''} ${error?.message ?? ''}`.toLowerCase();
  return (
    text.includes('sleep_checkins') ||
    text.includes('pgrst205') ||
    text.includes('42p01') ||
    text.includes('does not exist') ||
    text.includes('schema cache')
  );
}

function fromRow(row: SleepRow | null, userId: string): SleepCheckin | null {
  if (!row || row.user_id !== userId || typeof row.local_date !== 'string') {
    return null;
  }
  const hours = clampSleepHours(Number(row.hours));
  const quality = clampSleepQuality(Number(row.quality));
  if (quality == null) {
    return null;
  }
  const goalHours =
    Number.isFinite(Number(row.goal_hours)) && Number(row.goal_hours) > 0
      ? Number(row.goal_hours)
      : DEFAULT_SLEEP_GOAL_HOURS;
  const storedScore = Number(row.score);
  const score = Number.isFinite(storedScore) ? storedScore : sleepScore(hours, quality, goalHours);
  if (score == null || !Number.isFinite(score)) {
    return null;
  }
  return {
    localDate: row.local_date.slice(0, 10),
    hours,
    quality,
    goalHours,
    score,
    note: typeof row.note === 'string' ? row.note : null,
    extras: parseSleepExtras(row.extras) ?? emptySleepExtras(),
  };
}

const sleepSelectFull = 'user_id, local_date, hours, quality, goal_hours, score, note, extras';
const sleepSelectCore = 'user_id, local_date, hours, quality, goal_hours, score';

async function selectSleepRows(query: {
  eqUser: string;
  localDate?: string;
  through?: string;
}) {
  let request = supabase.from('sleep_checkins').select(sleepSelectFull).eq('user_id', query.eqUser);
  if (query.localDate) {
    request = request.eq('local_date', query.localDate);
  }
  if (query.through) {
    request = request.lte('local_date', query.through).order('local_date', { ascending: true });
  }
  const first = query.localDate ? await request.maybeSingle() : await request;
  if (!first.error) {
    return first;
  }
  const message = `${first.error.message ?? ''}`.toLowerCase();
  if (!message.includes('note') && !message.includes('extras')) {
    return first;
  }
  let fallback = supabase.from('sleep_checkins').select(sleepSelectCore).eq('user_id', query.eqUser);
  if (query.localDate) {
    fallback = fallback.eq('local_date', query.localDate);
  }
  if (query.through) {
    fallback = fallback.lte('local_date', query.through).order('local_date', { ascending: true });
  }
  return query.localDate ? await fallback.maybeSingle() : await fallback;
}

export async function loadSleepCheckin(userId: string, localDate = todayKey()) {
  const { data, error } = await selectSleepRows({ eqUser: userId, localDate });
  if (error) {
    return { ok: false as const, message: missingTable(error) ? 'Sono ainda não disponível.' : 'Não foi possível carregar o sono.', row: null };
  }
  const row = fromRow(data as SleepRow | null, userId);
  if (row) {
    cache.set(cacheKey(userId, localDate), row);
    emit();
  } else {
    cache.delete(cacheKey(userId, localDate));
    emit();
  }
  return { ok: true as const, message: '', row };
}

export async function loadSleepUntil(userId: string, through: string) {
  const { data, error } = await selectSleepRows({ eqUser: userId, through });
  if (error) {
    return {
      ok: false as const,
      message: missingTable(error) ? 'Sono ainda não disponível.' : 'Não foi possível carregar o sono.',
      rows: [] as SleepCheckin[],
    };
  }
  const rows: SleepCheckin[] = [];
  for (const item of (data as SleepRow[] | null) ?? []) {
    const row = fromRow(item, userId);
    if (row) {
      rows.push(row);
      cache.set(cacheKey(userId, row.localDate), row);
    }
  }
  emit();
  return { ok: true as const, message: '', rows };
}

export async function saveSleepCheckin(
  userId: string,
  input: {
    localDate?: string;
    hours: number;
    quality: number;
    goalHours?: number;
    note?: string | null;
    extras?: SleepExtras | null;
  },
) {
  const localDate = input.localDate ?? todayKey();
  const hours = clampSleepHours(input.hours);
  const quality = clampSleepQuality(input.quality);
  const goalHours =
    input.goalHours != null && Number.isFinite(input.goalHours) && input.goalHours > 0
      ? input.goalHours
      : DEFAULT_SLEEP_GOAL_HOURS;
  if (quality == null) {
    return { ok: false as const, message: 'Qualidade inválida.', row: null };
  }
  const score = sleepScore(hours, quality, goalHours);
  if (score == null) {
    return { ok: false as const, message: 'Qualidade inválida.', row: null };
  }
  const note =
    typeof input.note === 'string' && input.note.trim()
      ? input.note.trim().slice(0, 500)
      : null;
  const extras = serializeSleepExtras(input.extras);
  const payload = {
    user_id: userId,
    local_date: localDate,
    hours,
    quality,
    goal_hours: goalHours,
    score,
    note,
    extras,
    updated_at: new Date().toISOString(),
  };
  const attempts: { body: Record<string, unknown>; select: string }[] = [
    {
      body: payload,
      select: 'user_id, local_date, hours, quality, goal_hours, score, note, extras',
    },
    {
      // extras ausente: preserva note
      body: {
        user_id: userId,
        local_date: localDate,
        hours,
        quality,
        goal_hours: goalHours,
        score,
        note,
        updated_at: payload.updated_at,
      },
      select: 'user_id, local_date, hours, quality, goal_hours, score, note',
    },
    {
      // note/extras ausentes: core do score
      body: {
        user_id: userId,
        local_date: localDate,
        hours,
        quality,
        goal_hours: goalHours,
        score,
        updated_at: payload.updated_at,
      },
      select: 'user_id, local_date, hours, quality, goal_hours, score',
    },
  ];

  let lastError: { message?: string; code?: string } | null = null;
  for (const attempt of attempts) {
    const { data, error } = await supabase
      .from('sleep_checkins')
      .upsert(attempt.body, { onConflict: 'user_id,local_date' })
      .select(attempt.select)
      .maybeSingle();
    if (!error) {
      const row = fromRow(data as SleepRow | null, userId) ?? {
        localDate,
        hours,
        quality,
        goalHours,
        score,
        note: 'note' in attempt.body ? note : null,
        extras: 'extras' in attempt.body && extras ? parseSleepExtras(extras) : emptySleepExtras(),
      };
      cache.set(cacheKey(userId, localDate), row);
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
    message: missingTable(lastError) ? 'Ainda não foi possível salvar o sono.' : 'Não foi possível salvar o sono.',
    row: null,
  };
}
export async function loadSleepGoal(userId: string) {
  const { data, error } = await supabase
    .from('sleep_preferences')
    .select('goal_hours')
    .eq('user_id', userId)
    .maybeSingle();
  if (error || data == null || !Number.isFinite(Number((data as { goal_hours?: number }).goal_hours))) {
    return DEFAULT_SLEEP_GOAL_HOURS;
  }
  return Number((data as { goal_hours: number }).goal_hours);
}

export async function saveSleepGoal(userId: string, goalHours: number) {
  const goal =
    Number.isFinite(goalHours) && goalHours > 0 && goalHours <= 24 ? goalHours : DEFAULT_SLEEP_GOAL_HOURS;
  const { error } = await supabase.from('sleep_preferences').upsert(
    {
      user_id: userId,
      goal_hours: goal,
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'user_id' },
  );
  if (error) {
    return { ok: false as const, message: 'Não foi possível salvar a meta de sono.', goalHours: goal };
  }
  return { ok: true as const, message: '', goalHours: goal };
}

export function clearSleepCache() {
  cache.clear();
  emit();
}
