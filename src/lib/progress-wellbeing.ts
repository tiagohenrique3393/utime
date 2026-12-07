import {
  cumulativeDayHabitsSeries,
  dayAxisLabels,
  type HabitCompletionEvent,
  type TimedChartPoint,
} from '@/lib/habit-day-series';
import { dailyMoodAverage, MOOD_PERIODS, type MoodPeriod } from '@/lib/mood-score';
import {
  averagePercent,
  habitRatioThrough,
  monthDateKeys,
  shiftDateKey,
  weekDateKeys,
  weekdayIndex,
  type HabitLog,
  type PercentPoint,
  type ProgressPeriod,
  type TodayRoutine,
} from '@/lib/progress-view';
import type { SleepExtras } from '@/lib/sleep-extras';

export type { TimedChartPoint } from '@/lib/habit-day-series';

export type SleepPoint = {
  localDate: string;
  score: number;
  hours?: number;
  quality?: number;
  goalHours?: number;
  extras?: SleepExtras | null;
};

export type MoodPoint = {
  localDate: string;
  period: MoodPeriod;
  score: number;
  level?: number;
};

const monthLabels = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];
const weekDayLabels = ['SEG', 'TER', 'QUA', 'QUI', 'SEX', 'SÁB', 'DOM'];

/** Frações do dia para posicionar check-ins sem inventar histórico artificial. */
const moodHourFraction: Record<MoodPeriod, number> = {
  manha: 6 / 24,
  tarde: 15 / 24,
  noite: 21 / 24,
};
const sleepHourFraction = 7 / 24;

function dateParts(key: string) {
  const [year, month, day] = key.split('-').map(Number);
  return { year, month, day };
}

function dateKey(year: number, month: number, day: number) {
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

/** Doze meses do ano civil; meses futuros ficam com datas vazias (sem pontuação fictícia). */
function yearMonthKeys(today: string) {
  const { year } = dateParts(today);
  const keys: { key: string; label: string; dates: string[] }[] = [];
  for (let month = 1; month <= 12; month += 1) {
    const last = new Date(Date.UTC(year, month, 0)).getUTCDate();
    const dates: string[] = [];
    for (let day = 1; day <= last; day += 1) {
      const key = dateKey(year, month, day);
      if (key <= today) {
        dates.push(key);
      }
    }
    keys.push({ key: dateKey(year, month, 1), label: monthLabels[month - 1], dates });
  }
  return keys;
}

/**
 * Quatro intervalos fixos do mês civil (não semanas de calendário):
 * 1ª SEM: dias 1–7 | 2ª SEM: 8–14 | 3ª SEM: 15–21 | 4ª SEM: 22–último dia.
 * Todos os dias do mês entram em algum intervalo; meses com 28–31 dias são cobertos.
 */
export function monthCalendarWeeks(today: string) {
  const monthDates = monthDateKeys(today);
  const first = monthDates[0];
  if (!first) {
    return [];
  }
  const year = Number(first.slice(0, 4));
  const month = Number(first.slice(5, 7));
  const lastDay = Number(monthDates[monthDates.length - 1]?.slice(8, 10) ?? 28);
  const ranges: { start: number; end: number; label: string }[] = [
    { start: 1, end: 7, label: '1ª SEM' },
    { start: 8, end: 14, label: '2ª SEM' },
    { start: 15, end: 21, label: '3ª SEM' },
    { start: 22, end: lastDay, label: '4ª SEM' },
  ];
  return ranges.map((range) => {
    const dates: string[] = [];
    for (let day = range.start; day <= range.end; day += 1) {
      const key = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
      if (monthDates.includes(key) && key <= today) {
        dates.push(key);
      }
    }
    return {
      key: `${year}-${String(month).padStart(2, '0')}-w${range.start}`,
      label: range.label,
      dates,
    };
  });
}

function sleepOn(rows: readonly SleepPoint[], key: string) {
  for (let i = rows.length - 1; i >= 0; i -= 1) {
    if (rows[i]?.localDate === key) {
      return rows[i]?.score ?? null;
    }
  }
  return null;
}

function sleepRowOn(rows: readonly SleepPoint[], key: string) {
  for (let i = rows.length - 1; i >= 0; i -= 1) {
    if (rows[i]?.localDate === key) {
      return rows[i] ?? null;
    }
  }
  return null;
}

function moodOnDay(rows: readonly MoodPoint[], key: string) {
  const scores = rows.filter((row) => row.localDate === key).map((row) => row.score);
  return dailyMoodAverage(scores);
}

/** Uma trajetória por dia: períodos únicos, ordem cronológica, ponta = média do card. */
function dayMoodTimedPoints(rows: readonly MoodPoint[], dayKey: string, moodScore: number | null) {
  const latest = new Map<MoodPeriod, number>();
  for (const row of rows) {
    if (row.localDate !== dayKey || row.score == null || !Number.isFinite(row.score)) {
      continue;
    }
    latest.set(row.period, row.score);
  }
  const points: TimedChartPoint[] = [];
  for (const period of MOOD_PERIODS) {
    const score = latest.get(period);
    if (score == null) {
      continue;
    }
    points.push({ fraction: moodHourFraction[period], value: score });
  }
  if (points.length === 0) {
    return points;
  }
  // Extremidade = score do card (média), sem inventar horários extras.
  if (moodScore != null && Number.isFinite(moodScore)) {
    const tip = points[points.length - 1]!;
    points[points.length - 1] = { fraction: tip.fraction, value: moodScore };
  }
  return points;
}

export function sleepAverage(dates: readonly string[], rows: readonly SleepPoint[]) {
  return averagePercent(dates.map((key) => sleepOn(rows, key)));
}

export function moodAverage(dates: readonly string[], rows: readonly MoodPoint[]) {
  return averagePercent(dates.map((key) => moodOnDay(rows, key)));
}

function habitValueOn(habits: readonly PercentPoint[], key: string) {
  // Só chave diária exata — ausência ≠ 0%; sem reaproveitar agregados mensais vizinhos.
  return habits.find((item) => item.key === key)?.value ?? null;
}

/**
 * Acumulado real até as datas: média só dos registros válidos no intervalo transcorrido.
 * Ausência ≠ 0%; sem dividir pelo N do período inteiro; sem distribuir o % final.
 * Usado em Sono/Humor e fallback de Hábitos quando não há logs.
 */
export function cumulativeAverage(
  dates: readonly string[],
  valueFor: (key: string) => number | null,
) {
  if (dates.length === 0) {
    return null;
  }
  return averagePercent(dates.map(valueFor));
}

/**
 * @deprecated Preferir cumulativeAverage (acumulado até o ponto).
 * Mantido só para testes/diagnóstico da fórmula antiga (÷ N do período inteiro).
 */
export function cumulativeContribution(
  datesThrough: readonly string[],
  periodDates: readonly string[],
  valueFor: (key: string) => number | null,
) {
  const denom = periodDates.reduce((count, key) => {
    const value = valueFor(key);
    return value != null && Number.isFinite(value) ? count + 1 : count;
  }, 0);
  if (denom === 0) {
    return null;
  }
  let sum = 0;
  let seen = false;
  for (const key of datesThrough) {
    const value = valueFor(key);
    if (value == null || !Number.isFinite(value)) {
      continue;
    }
    sum += value;
    seen = true;
  }
  if (!seen) {
    return null;
  }
  return Math.round((sum / denom) * 100) / 100;
}

export function averageSleepHours(dates: readonly string[], rows: readonly SleepPoint[]) {
  const values = dates
    .map((key) => sleepRowOn(rows, key)?.hours)
    .filter((value): value is number => value != null && Number.isFinite(value));
  if (values.length === 0) {
    return null;
  }
  return Math.round((values.reduce((sum, value) => sum + value, 0) / values.length) * 10) / 10;
}

export function averageSleepQuality(dates: readonly string[], rows: readonly SleepPoint[]) {
  const values = dates
    .map((key) => sleepRowOn(rows, key)?.quality)
    .filter((value): value is number => value != null && Number.isFinite(value));
  if (values.length === 0) {
    return null;
  }
  return Math.round((values.reduce((sum, value) => sum + value, 0) / values.length) * 10) / 10;
}

export function moodPeriodBreakdown(today: string, rows: readonly MoodPoint[]) {
  const periods: MoodPeriod[] = ['manha', 'tarde', 'noite'];
  return periods.map((period) => {
    const row = rows.find((item) => item.localDate === today && item.period === period);
    return {
      period,
      score: row?.score ?? null,
      level: row?.level ?? null,
    };
  });
}

/**
 * Hábitos: (Σ concluídos / Σ previstos) até a data, quando há logs.
 * Sem logs: média acumulada real dos % diários até o ponto (nunca ÷ N do período inteiro).
 * Arredondamento só na apresentação — a razão permanece exata.
 */
function habitAccumThrough(
  datesThrough: readonly string[],
  today: string,
  habits: readonly PercentPoint[],
  logs: readonly HabitLog[] | undefined,
  todayRoutine: TodayRoutine | null | undefined,
) {
  if (logs) {
    return habitRatioThrough(datesThrough, today, logs, todayRoutine ?? null);
  }
  return cumulativeAverage(datesThrough, (key) => habitValueOn(habits, key));
}

export function wellbeingSeries(options: {
  today: string;
  period: ProgressPeriod;
  sleep: readonly SleepPoint[];
  mood: readonly MoodPoint[];
  habits: readonly PercentPoint[];
  /** Logs oficiais — habilita Σ concluídos / Σ previstos (fonte única com card/círculo). */
  habitLogs?: readonly HabitLog[];
  todayRoutine?: TodayRoutine | null;
  /** Eventos intradía (só DIA). Sem timestamps inventados. */
  dayEvents?: readonly HabitCompletionEvent[];
  dayPlanned?: number;
  dayCompletedIds?: readonly string[];
  now?: Date;
}): {
  labels: string[];
  habit: (number | null)[];
  sleep: (number | null)[];
  mood: (number | null)[];
  /** % consolidado do período (mesmo valor do card/círculo de hábitos). */
  habitScore: number | null;
  sleepScore: number | null;
  moodScore: number | null;
  lineStyle: 'step' | 'curve';
  timed?: {
    habits: TimedChartPoint[];
    sleep: TimedChartPoint[];
    mood: TimedChartPoint[];
  };
} {
  const { today, period, sleep, mood, habits } = options;
  const habitLogs = options.habitLogs;
  const todayRoutine = options.todayRoutine;

  if (period === 'dia') {
    const habit = habits[0]?.value ?? null;
    const sleepScore = sleepOn(sleep, today);
    const moodScore = moodOnDay(mood, today);
    const moodRows = mood.filter((row) => row.localDate === today);
    const planned = Math.max(0, options.dayPlanned ?? 0);
    const timedHabits =
      planned > 0
        ? cumulativeDayHabitsSeries({
            dayKey: today,
            planned,
            events: options.dayEvents ?? [],
            currentCompletedIds: options.dayCompletedIds ?? [],
            now: options.now,
            ringPercent: habit,
          })
        : [{ fraction: 0, value: 0 }];
    return {
      labels: [...dayAxisLabels],
      // Séries indexadas só para fallback; o gráfico DIA usa `timed` + curva suave (como SEMANA).
      habit: [0, null, null, null, habit],
      sleep: [null, sleepScore, null, null, null],
      mood: [
        null,
        moodRows.find((row) => row.period === 'manha')?.score ?? null,
        moodRows.find((row) => row.period === 'tarde')?.score ?? null,
        moodRows.find((row) => row.period === 'noite')?.score ?? null,
        null,
      ],
      habitScore: habit,
      sleepScore,
      moodScore,
      lineStyle: 'curve',
      timed: {
        habits: timedHabits,
        sleep: sleepScore == null ? [] : [{ fraction: sleepHourFraction, value: sleepScore }],
        mood: dayMoodTimedPoints(mood, today, moodScore),
      },
    };
  }

  if (period === 'semana') {
    // Acumulado real SEG→dia: hábitos = Σ done/Σ planned; sono/humor = média até o ponto.
    const dates = weekDateKeys(today);
    const labels = dates.map((key) => weekDayLabels[(weekdayIndex(key) + 6) % 7]);
    const elapsed = dates.filter((key) => key <= today);
    const sleepOf = (key: string) => sleepOn(sleep, key);
    const moodOf = (key: string) => moodOnDay(mood, key);
    const habit = dates.map((key, index) => {
      if (key > today) {
        return null;
      }
      const through = dates.slice(0, index + 1).filter((item) => item <= today);
      return habitAccumThrough(through, today, habits, habitLogs, todayRoutine);
    });
    const sleepSeries = dates.map((key, index) => {
      if (key > today) {
        return null;
      }
      return cumulativeAverage(
        dates.slice(0, index + 1).filter((item) => item <= today),
        sleepOf,
      );
    });
    const moodSeries = dates.map((key, index) => {
      if (key > today) {
        return null;
      }
      return cumulativeAverage(
        dates.slice(0, index + 1).filter((item) => item <= today),
        moodOf,
      );
    });
    const habitScore = habitAccumThrough(elapsed, today, habits, habitLogs, todayRoutine);
    const sleepScore = sleepAverage(elapsed, sleep);
    const moodScore = moodAverage(elapsed, mood);
    return {
      labels,
      habit,
      sleep: sleepSeries,
      mood: moodSeries,
      habitScore,
      sleepScore,
      moodScore,
      lineStyle: 'curve',
    };
  }

  if (period === 'mes') {
    // Acumulado real dia 1→fim do bloco (ou hoje); ponta = card consolidado.
    const buckets = monthCalendarWeeks(today);
    const monthDates = monthDateKeys(today).filter((key) => key <= today);
    const sleepOf = (key: string) => sleepOn(sleep, key);
    const moodOf = (key: string) => moodOnDay(mood, key);
    const habit = buckets.map((bucket, index) => {
      if (bucket.dates.length === 0) {
        return null;
      }
      const dates = buckets.slice(0, index + 1).flatMap((item) => item.dates);
      return habitAccumThrough(dates, today, habits, habitLogs, todayRoutine);
    });
    const sleepSeries = buckets.map((bucket, index) => {
      if (bucket.dates.length === 0) {
        return null;
      }
      const dates = buckets.slice(0, index + 1).flatMap((item) => item.dates);
      return cumulativeAverage(dates, sleepOf);
    });
    const moodSeries = buckets.map((bucket, index) => {
      if (bucket.dates.length === 0) {
        return null;
      }
      const dates = buckets.slice(0, index + 1).flatMap((item) => item.dates);
      return cumulativeAverage(dates, moodOf);
    });
    const habitScore = habitAccumThrough(monthDates, today, habits, habitLogs, todayRoutine);
    const sleepScore = sleepAverage(monthDates, sleep);
    const moodScore = moodAverage(monthDates, mood);
    return {
      labels: buckets.map((bucket) => bucket.label),
      habit,
      sleep: sleepSeries,
      mood: moodSeries,
      habitScore,
      sleepScore,
      moodScore,
      lineStyle: 'curve',
    };
  }

  // ANO: acumulado real Jan→fim do mês (ou hoje); futuros/ausência = null; ponta = card.
  const months = yearMonthKeys(today);
  const yearDates = months.flatMap((month) => month.dates);
  const sleepOf = (key: string) => sleepOn(sleep, key);
  const moodOf = (key: string) => moodOnDay(mood, key);
  const habit = months.map((month, index) => {
    if (month.dates.length === 0) {
      return null;
    }
    const dates = months.slice(0, index + 1).flatMap((item) => item.dates);
    return habitAccumThrough(dates, today, habits, habitLogs, todayRoutine);
  });
  const sleepSeries = months.map((month, index) => {
    if (month.dates.length === 0) {
      return null;
    }
    const dates = months.slice(0, index + 1).flatMap((item) => item.dates);
    return cumulativeAverage(dates, sleepOf);
  });
  const moodSeries = months.map((month, index) => {
    if (month.dates.length === 0) {
      return null;
    }
    const dates = months.slice(0, index + 1).flatMap((item) => item.dates);
    return cumulativeAverage(dates, moodOf);
  });
  const habitScore = habitAccumThrough(yearDates, today, habits, habitLogs, todayRoutine);
  const sleepScore = sleepAverage(yearDates, sleep);
  const moodScore = moodAverage(yearDates, mood);
  return {
    labels: months.map((month) => month.label),
    habit,
    sleep: sleepSeries,
    mood: moodSeries,
    habitScore,
    sleepScore,
    moodScore,
    lineStyle: 'curve',
  };
}

export function previousPeriodDates(today: string, period: ProgressPeriod): string[] {
  if (period === 'dia') {
    return [shiftDateKey(today, -1)];
  }
  if (period === 'semana') {
    return weekDateKeys(shiftDateKey(today, -7));
  }
  if (period === 'mes') {
    const { year, month } = dateParts(today);
    const prevMonth = month === 1 ? 12 : month - 1;
    const prevYear = month === 1 ? year - 1 : year;
    const last = new Date(Date.UTC(prevYear, prevMonth, 0)).getUTCDate();
    return Array.from({ length: last }, (_, index) => dateKey(prevYear, prevMonth, index + 1));
  }
  const { year } = dateParts(today);
  const keys: string[] = [];
  for (let month = 1; month <= 12; month += 1) {
    const last = new Date(Date.UTC(year - 1, month, 0)).getUTCDate();
    for (let day = 1; day <= last; day += 1) {
      keys.push(dateKey(year - 1, month, day));
    }
  }
  return keys;
}

export function currentPeriodDates(today: string, period: ProgressPeriod): string[] {
  if (period === 'dia') {
    return [today];
  }
  if (period === 'semana') {
    return weekDateKeys(today).filter((key) => key <= today);
  }
  if (period === 'mes') {
    return monthDateKeys(today).filter((key) => key <= today);
  }
  const { year } = dateParts(today);
  const keys: string[] = [];
  for (let month = 1; month <= 12; month += 1) {
    const last = new Date(Date.UTC(year, month, 0)).getUTCDate();
    for (let day = 1; day <= last; day += 1) {
      const key = dateKey(year, month, day);
      if (key > today) {
        return keys;
      }
      keys.push(key);
    }
  }
  return keys;
}
