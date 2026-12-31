import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useState, useSyncExternalStore } from 'react';
import { AppState } from 'react-native';

import {
  evolutionMissing,
  readHistory,
  readPeriod,
  readSeals,
  readState,
  readWeeklyBonus,
  type EvolutionState,
  type PeriodXp,
  type SealRecord,
  type WeeklyBonus,
  type XpEvent,
} from '@/lib/evolution-data';
import { getSessionUserId, subscribeSessionUser } from '@/lib/session-user';
import { isLevelId, type LevelId } from '@/lib/xp-rules';
import { supabase } from '../../utils/supabase';

/**
 * `absent`: XP não instalado ou não ativado; a interface de XP não aparece.
 * `error`: sem leitura válida; nunca vira Iniciante nem 0 XP.
 */
export type EvolutionSnapshot = {
  status: 'loading' | 'absent' | 'error' | 'ready';
  state: EvolutionState | null;
};

const initial: EvolutionSnapshot = { status: 'loading', state: null };
let snapshot = initial;
let owner: string | null = null;
let generation = 0;
let running: Promise<void> | null = null;
const listeners = new Set<() => void>();
const levels = new Map<string, LevelId>();
let levelsTick = 0;
/** Exibidas nesta sessão. Impede repetição mesmo se uma leitura antiga chegar depois. */
const presented = new Set<number>();
/** Exibidas e ainda não confirmadas no banco. */
const unsent = new Set<number>();
/** Último crédito cujo ganho já foi animado neste aparelho. `null` até a primeira leitura. */
let animatedCredit: number | null = null;
let holdContract: string | null = null;
let peek: LevelId | null = null;

function emit() {
  listeners.forEach((listener) => listener());
}

export function subscribeEvolution(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function getEvolution() {
  return snapshot;
}

function publish(next: EvolutionSnapshot) {
  snapshot = next;
  if (next.state && owner) {
    levels.set(owner, next.state.level);
    levelsTick += 1;
  }
  emit();
}

function switchOwner(userId: string | null) {
  if (owner === userId) {
    return;
  }
  owner = userId;
  generation += 1;
  running = null;
  holdContract = null;
  levels.clear();
  levelsTick += 1;
  presented.clear();
  unsent.clear();
  animatedCredit = null;
  peek = null;
  snapshot = initial;
  emit();
}

const seenKey = (userId: string) => `utime:evolution-seen:${userId}`;

async function restoreSeen(userId: string) {
  try {
    const stored: unknown = JSON.parse((await AsyncStorage.getItem(seenKey(userId))) ?? '[]');
    if (owner === userId && Array.isArray(stored)) {
      for (const id of stored) {
        if (typeof id === 'number') {
          presented.add(id);
          unsent.add(id);
        }
      }
    }
  } catch {
    // Sem armazenamento local, o banco continua sendo o registro do que já foi visto.
  }
}

const creditKey = (userId: string) => `utime:evolution-credit:${userId}`;

/** Aparelho sem registro parte do crédito atual, para não animar um ganho antigo. */
async function restoreAnimatedCredit(userId: string, latest: number) {
  if (animatedCredit != null) {
    return;
  }
  const stored = await AsyncStorage.getItem(creditKey(userId)).catch(() => null);
  if (owner !== userId || animatedCredit != null) {
    return;
  }
  animatedCredit = stored && Number.isFinite(Number(stored)) ? Number(stored) : latest;
  if (stored == null) {
    await AsyncStorage.setItem(creditKey(userId), String(latest)).catch(() => undefined);
  }
}

export function creditIsNew(id: number) {
  return animatedCredit != null && id > animatedCredit;
}

export function markCreditAnimated(id: number) {
  if (!owner || !creditIsNew(id)) {
    return;
  }
  animatedCredit = id;
  void AsyncStorage.setItem(creditKey(owner), String(id)).catch(() => undefined);
}

async function flushSeen(userId: string) {
  const ids = [...unsent];
  if (ids.length === 0) {
    return;
  }
  const { error } = await supabase.rpc('evolution_mark_seen', { p_ids: ids });
  if (!error && owner === userId) {
    ids.forEach((id) => unsent.delete(id));
    await AsyncStorage.removeItem(seenKey(userId)).catch(() => undefined);
  }
}

/** Registra a exibição antes da animação. Sem conexão, guarda no aparelho e reenvia depois. */
export async function markPresented(ids: readonly number[]) {
  const userId = owner;
  if (!userId) {
    return;
  }
  for (const id of ids) {
    presented.add(id);
    unsent.add(id);
  }
  if (snapshot.state) {
    snapshot = { ...snapshot, state: withoutPresented(snapshot.state) };
    emit();
  }
  await AsyncStorage.setItem(seenKey(userId), JSON.stringify([...unsent])).catch(() => undefined);
  await flushSeen(userId).catch(() => undefined);
}

function withoutPresented(state: EvolutionState): EvolutionState {
  const level = state.pending.level;
  return {
    ...state,
    pending: {
      seals: state.pending.seals.filter((seal) => !presented.has(seal.presentationId)),
      level: level && level.ids.every((id) => presented.has(id)) ? null : level,
    },
  };
}

async function readRemote(userId: string, turn: number) {
  await restoreSeen(userId);
  await flushSeen(userId).catch(() => undefined);
  let next: EvolutionSnapshot;
  try {
    const { data, error } = await supabase.rpc('evolution_state');
    const state = error ? null : readState(data);
    if (error ? evolutionMissing(error) : state === 'absent') {
      next = { status: 'absent', state: null };
    } else if (state && state !== 'absent') {
      await restoreAnimatedCredit(userId, state.lastCredit?.id ?? 0);
      next = { status: 'ready', state: withoutPresented(state) };
    } else {
      next = snapshot.state ? snapshot : { status: 'error', state: null };
    }
  } catch {
    next = snapshot.state ? snapshot : { status: 'error', state: null };
  }
  if (turn === generation && owner === userId) {
    publish(next);
  }
}

export function refreshEvolution(): Promise<void> {
  const userId = getSessionUserId();
  switchOwner(userId);
  if (!userId) {
    return Promise.resolve();
  }
  if (!running) {
    const current = readRemote(userId, generation).finally(() => {
      if (running === current) {
        running = null;
      }
    });
    running = current;
  }
  return running;
}

export function useEvolution() {
  return useSyncExternalStore(subscribeEvolution, getEvolution, () => initial);
}

/** Enquanto Desafios mostra o quadro cumprido, a comemoração daquele contrato espera. */
export function holdContractCelebration(contractId: string | null) {
  if (holdContract !== contractId) {
    holdContract = contractId;
    emit();
  }
}

export function getHeldContract() {
  return holdContract;
}

export function openLevelPeek(level: LevelId | null) {
  peek = level;
  emit();
}

export function getLevelPeek() {
  return peek;
}

const brasiliaClock = new Intl.DateTimeFormat('en-US', {
  timeZone: 'America/Sao_Paulo',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hourCycle: 'h23',
});

export function untilBrasiliaMidnight(now = new Date()) {
  const part = (type: string) => Number(brasiliaClock.formatToParts(now).find((item) => item.type === type)?.value ?? '0');
  return (86400 - (part('hour') * 3600 + part('minute') * 60 + part('second'))) * 1000;
}

/** Chama `run` na virada do dia de Brasília e de novo após a tolerância de 1 minuto do fechamento diário. */
export function onBrasiliaMidnight(run: () => void) {
  let timers: ReturnType<typeof setTimeout>[] = [];
  const arm = () => {
    const wait = untilBrasiliaMidnight();
    timers = [
      setTimeout(run, wait + 3000),
      setTimeout(() => {
        run();
        arm();
      }, wait + 70000),
    ];
  };
  arm();
  return () => timers.forEach(clearTimeout);
}

export function onAppReturn(run: () => void) {
  const appState = AppState.addEventListener('change', (next) => {
    if (next === 'active') {
      run();
    }
  });
  if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
    window.addEventListener('online', run);
  }
  return () => {
    appState.remove();
    if (typeof window !== 'undefined' && typeof window.removeEventListener === 'function') {
      window.removeEventListener('online', run);
    }
  };
}

export function startEvolution() {
  const refresh = () => {
    void refreshEvolution();
  };
  refresh();
  const stops = [subscribeSessionUser(refresh), onAppReturn(refresh), onBrasiliaMidnight(refresh)];
  return () => stops.forEach((stop) => stop());
}

type Loaded<T> = { status: 'loading' | 'ready' | 'error'; value: T | null };

async function call<T>(name: string, args: Record<string, unknown> | undefined, read: (value: unknown) => T | null) {
  try {
    const { data, error } = await supabase.rpc(name, args);
    return error ? null : read(data);
  } catch {
    return null;
  }
}

/** Leitura por chave: troca de período ou de conta descarta a resposta anterior. */
function useLoaded<T>(key: string | null, load: () => Promise<T | null>): Loaded<T> & { retry: () => void } {
  const [result, setResult] = useState<{ key: string; value: T | null } | null>(null);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (!key) {
      return;
    }
    let active = true;
    void load().then((value) => {
      if (active) {
        setResult((current) => (value == null && current?.key === key && current.value != null ? current : { key, value }));
      }
    });
    return () => {
      active = false;
    };
    // `key` descreve por completo os parâmetros de `load`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, attempt]);
  const current = key && result?.key === key ? result : null;
  return {
    status: !current ? 'loading' : current.value == null ? 'error' : 'ready',
    value: current?.value ?? null,
    retry: () => {
      setResult(null);
      setAttempt((value) => value + 1);
    },
  };
}

function readyKey(evolution: EvolutionSnapshot, suffix: string) {
  return evolution.state ? `${owner}:${evolution.state.balance}:${evolution.state.today}:${suffix}` : null;
}

export function usePeriodXp(start: string, end: string) {
  const evolution = useEvolution();
  return useLoaded<PeriodXp>(start && end ? readyKey(evolution, `${start}:${end}`) : null, () =>
    call('evolution_period', { p_start: start, p_end: end }, readPeriod),
  );
}

export function useSeals() {
  const evolution = useEvolution();
  const total = evolution.state?.sealCounts ? Object.values(evolution.state.sealCounts).join('-') : null;
  return useLoaded<SealRecord[]>(total ? readyKey(evolution, `seals:${total}`) : null, () => call('evolution_seals', undefined, readSeals));
}

export function useWeeklyBonus(week: string | null, revision: string) {
  const evolution = useEvolution();
  return useLoaded<WeeklyBonus>(week ? readyKey(evolution, `week:${week}:${revision}`) : null, () =>
    call('evolution_weekly_bonus', { p_week: week }, readWeeklyBonus),
  );
}

export const HISTORY_PAGE = 30;

export function loadEvolutionHistory(before: number | null): Promise<XpEvent[] | null> {
  return call('evolution_history', { p_before: before, p_limit: HISTORY_PAGE }, readHistory);
}

async function loadPublicLevels(ids: string[]) {
  const turn = generation;
  for (let index = 0; index < ids.length; index += 200) {
    const rows = await call('evolution_public_levels', { ids: ids.slice(index, index + 200) }, (value) => (Array.isArray(value) ? value : null));
    if (turn !== generation) {
      return;
    }
    for (const row of rows ?? []) {
      const item = row as { user_id?: unknown; level?: unknown };
      if (typeof item.user_id === 'string' && isLevelId(item.level)) {
        levels.set(item.user_id, item.level);
      }
    }
  }
  levelsTick += 1;
  emit();
}

/** Níveis públicos em lote. Quem não tem nível conhecido fica sem insígnia. */
export function usePublicLevels(ids: readonly string[]) {
  const evolution = useEvolution();
  const active = evolution.status === 'ready';
  const key = active ? [...new Set(ids)].sort().join(',') : '';
  const balance = evolution.state?.balance ?? 0;
  useSyncExternalStore(subscribeEvolution, () => levelsTick, () => 0);
  useEffect(() => {
    if (key) {
      void loadPublicLevels(key.split(','));
    }
  }, [key, balance]);
  return (userId: string) => (active ? levels.get(userId) ?? null : null);
}
