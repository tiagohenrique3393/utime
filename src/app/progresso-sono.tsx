import { router, useFocusEffect, useLocalSearchParams, type Href } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { AppScreen } from '@/components/app-screen';
import { InsightCard } from '@/components/insight-card';
import { PercentRing } from '@/components/progress-charts';
import { ProgressPlanet } from '@/components/progress-planet';
import { SleepCheckinModal } from '@/components/sleep-checkin-modal';
import { WellbeingChart } from '@/components/wellbeing-chart';
import { fonts, ui } from '@/constants/theme';
import { useAccountPlan } from '@/lib/account-plan';
import { sleepDetailInsight } from '@/lib/checkin-insights';
import { getSessionUserId } from '@/lib/accounts';
import { formatDailyPercent, loadHabitLogsUntil, todayKey } from '@/lib/habit-day';
import { compareVsLabel, relativePercentDelta } from '@/lib/progress-compare';
import { visibleProgressPeriod } from '@/lib/progress-access';
import {
  getDailyBoard,
  isDailyHabitDone,
  refreshDailyBoard,
  scoreDailyHabits,
} from '@/lib/daily-board';
import { isOfficialHydration } from '@/lib/daily-score';
import {
  progressReport,
  type HabitLog,
  type ProgressPeriod,
  type TodayRoutine,
} from '@/lib/progress-view';
import {
  averageSleepHours,
  averageSleepQuality,
  currentPeriodDates,
  previousPeriodDates,
  sleepAverage,
  wellbeingSeries,
  type SleepPoint,
} from '@/lib/progress-wellbeing';
import { useRequireSession } from '@/lib/require-session';
import { emptySleepExtras } from '@/lib/sleep-extras';
import { DEFAULT_SLEEP_GOAL_HOURS } from '@/lib/sleep-score';
import { loadSleepGoal, loadSleepUntil, saveSleepCheckin, saveSleepGoal, sleepSnapshot } from '@/lib/sleep-store';

function asPeriod(value: string | string[] | undefined): ProgressPeriod {
  const raw = Array.isArray(value) ? value[0] : value;
  if (raw === 'semana' || raw === 'mes' || raw === 'ano') {
    return raw;
  }
  return 'dia';
}

function formatHours(value: number | null) {
  if (value == null) {
    return '—';
  }
  return `${new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(value)} h`;
}

export default function ProgressoSonoScreen() {
  const signedIn = useRequireSession();
  const access = useAccountPlan();
  const params = useLocalSearchParams<{ period?: string }>();
  const requested = asPeriod(params.period);
  const period = visibleProgressPeriod(access.plan, requested);
  const [sleep, setSleep] = useState<SleepPoint[]>([]);
  const [habitScore, setHabitScore] = useState<number | null>(null);
  const [series, setSeries] = useState<ReturnType<typeof wellbeingSeries> | null>(null);
  const [notice, setNotice] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [sleepSaved, setSleepSaved] = useState(false);
  const [goalHours, setGoalHours] = useState(DEFAULT_SLEEP_GOAL_HOURS);
  const [reloadKey, setReloadKey] = useState(0);

  useFocusEffect(
    useCallback(() => {
      const userId = getSessionUserId();
      if (!userId) {
        return;
      }
      let active = true;
      const today = todayKey();
      void reloadKey;
      void (async () => {
        await refreshDailyBoard(userId, today);
        const [sleepLoad, logs, goal] = await Promise.all([
          loadSleepUntil(userId, today),
          loadHabitLogsUntil(userId, today),
          loadSleepGoal(userId),
        ]);
        if (!active) {
          return;
        }
        setGoalHours(goal);
        if (!sleepLoad.ok) {
          setNotice(sleepLoad.message);
        }
        const board = getDailyBoard();
        let routine: TodayRoutine | null = null;
        if (board.ready && board.dateKey === today) {
          const score = scoreDailyHabits(board.habits, board.completed);
          routine = { total: score.total, completed: score.done };
        }
        const habitLogs: HabitLog[] = logs.ok ? logs.rows : [];
        const todayHabits =
          board.ready && board.dateKey === today
            ? board.habits
                .filter((habit) => !isOfficialHydration(habit.catalogHabitId))
                .map((habit) => ({
                  id: habit.userHabitId ?? habit.id,
                  label: habit.label,
                  pillar: habit.pillar,
                  catalogHabitId: habit.catalogHabitId,
                  done: isDailyHabitDone(habit, board.completed),
                }))
            : null;
        const report = progressReport({
          today,
          period,
          logs: habitLogs,
          hydration: [],
          todayRoutine: routine,
          habits: (todayHabits ?? []).map((habit) => ({
            id: habit.id,
            label: habit.label,
            pillar: habit.pillar,
            catalogHabitId: habit.catalogHabitId,
          })),
          todayHabits,
          activatedOn: null,
        });
        const sleepRows = sleepLoad.ok
          ? sleepLoad.rows.map((row) => ({
              localDate: row.localDate,
              score: row.score,
              hours: row.hours,
              quality: row.quality,
              goalHours: row.goalHours,
              extras: row.extras ?? null,
            }))
          : [];
        const wellbeing = wellbeingSeries({
          today,
          period,
          sleep: sleepRows,
          mood: [],
          habits: report.habitPoints,
          habitLogs,
          todayRoutine: routine,
        });
        setSleep(sleepRows);
        setHabitScore(wellbeing.habitScore);
        setSeries(wellbeing);
      })();
      return () => {
        active = false;
      };
    }, [period, reloadKey]),
  );

  if (!signedIn) {
    return <View style={styles.blank} />;
  }

  const today = todayKey();
  const userId = getSessionUserId();
  const dates = currentPeriodDates(today, period);
  const prev = previousPeriodDates(today, period);
  const compare = relativePercentDelta(series?.sleepScore ?? null, sleepAverage(prev, sleep));
  const insight = sleepDetailInsight(series?.sleepScore ?? null, habitScore);
  const avgHours = averageSleepHours(dates, sleep);
  const avgQuality = averageSleepQuality(dates, sleep);
  const goal = sleep.find((row) => row.localDate === today)?.goalHours ?? goalHours;
  const records = dates.filter((key) => sleep.some((row) => row.localDate === key)).length;
  const todaySleep = userId ? sleepSnapshot(userId, today) : null;

  return (
    <AppScreen tight backgroundColor="#050505" backdrop={<ProgressPlanet />}>
      <Pressable accessibilityRole="button" accessibilityLabel="Voltar" onPress={() => router.back()} style={styles.back}>
        <Text style={styles.backLabel}>‹ Voltar</Text>
      </Pressable>
      <Text accessibilityRole="header" style={styles.title}>
        Sono
      </Text>
      <Text style={styles.period}>{period.toUpperCase()}</Text>

      <View style={styles.hero}>
        <PercentRing percent={series?.sleepScore ?? null} size={132} caption="Score de sono" />
        <View style={styles.meta}>
          <Text style={styles.metaLabel}>Meta de sono: {goal}h</Text>
          <Text
            style={[
              styles.metaCompare,
              compare.kind === 'delta'
                ? compare.delta < 0
                  ? styles.metaCompareDown
                  : compare.delta > 0
                    ? styles.metaCompareUp
                    : styles.metaCompareNeutral
                : styles.metaCompareNeutral,
            ]}>
            {compareVsLabel(period, compare)}
          </Text>
          <Text style={styles.metaLine}>Média de horas: {formatHours(avgHours)}</Text>
          <Text style={styles.metaLine}>
            Qualidade: {avgQuality == null ? '—' : `${avgQuality.toFixed(1).replace('.', ',')} / 10`}
          </Text>
          <Text style={styles.metaLine}>Registros: {records}</Text>
        </View>
      </View>

      {notice ? <Text style={styles.note}>{notice}</Text> : null}

      <View style={styles.chart}>
        <WellbeingChart
          labels={series?.labels ?? []}
          habits={series?.habit ?? []}
          sleep={series?.sleep ?? []}
          mood={series?.mood ?? []}
          highlight="sleep"
          lineStyle={series?.lineStyle ?? 'curve'}
          timed={series?.timed}
        />
      </View>

      {habitScore != null ? (
        <Text style={styles.side}>Hábitos no período: {formatDailyPercent(habitScore)}</Text>
      ) : null}

      <InsightCard message={insight} />

      <Pressable accessibilityRole="button" onPress={() => setModalOpen(true)} style={styles.register}>
        <Text style={styles.registerLabel}>Registrar / atualizar sono</Text>
      </Pressable>

      <Pressable
        accessibilityRole="button"
        onPress={() => router.push(`/progresso?period=${period}` as Href)}
        style={styles.link}>
        <Text style={styles.linkLabel}>Voltar ao progresso</Text>
      </Pressable>

      <SleepCheckinModal
        visible={modalOpen}
        busy={busy}
        notice={notice}
        saved={sleepSaved}
        goalHours={goalHours}
        initialHours={todaySleep?.hours ?? 7.5}
        initialQuality={todaySleep?.quality ?? 8}
        initialNote={todaySleep?.note ?? ''}
        initialExtras={todaySleep?.extras ?? null}
        recentHistory={sleep
          .slice(-7)
          .filter((row): row is typeof row & { hours: number; quality: number } => row.hours != null && row.quality != null)
          .map((row) => ({
            localDate: row.localDate,
            hours: row.hours,
            quality: row.quality,
            descriptors: row.extras?.descriptors ?? [],
            wakeFeeling: row.extras?.wakeFeeling ?? null,
            circadian: row.extras?.circadian ?? emptySleepExtras().circadian,
          }))}
        compareLabels={[compareVsLabel(period, compare)]}
        onGoalChange={(next) => {
          const userId = getSessionUserId();
          if (!userId) {
            return;
          }
          void saveSleepGoal(userId, next).then((saved) => {
            if (saved.ok) {
              setGoalHours(saved.goalHours);
            }
          });
        }}
        onSave={(hours, quality, note, extras) => {
          const userId = getSessionUserId();
          if (!userId) {
            return;
          }
          setBusy(true);
          setSleepSaved(false);
          void saveSleepCheckin(userId, { hours, quality, note, goalHours, extras }).then(async (result) => {
            setBusy(false);
            if (!result.ok) {
              setNotice(result.message);
              return;
            }
            setNotice('');
            setSleepSaved(true);
            setReloadKey((key) => key + 1);
            await new Promise((resolve) => setTimeout(resolve, 1600));
            setModalOpen(false);
            setSleepSaved(false);
          });
        }}
        onDismiss={() => {
          setModalOpen(false);
          setSleepSaved(false);
        }}
      />
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  blank: { flex: 1, backgroundColor: '#050505' },
  back: { alignSelf: 'flex-start', paddingVertical: 4 },
  backLabel: { color: ui.champagne, fontFamily: fonts.display, fontSize: 14, letterSpacing: 0.6, textTransform: 'uppercase' },
  title: {
    marginTop: 8,
    color: ui.text,
    fontFamily: fonts.display,
    fontSize: 26,
    letterSpacing: 2,
    textTransform: 'uppercase',
  },
  period: {
    marginTop: 4,
    color: '#6EB6F2',
    fontFamily: fonts.display,
    fontSize: 11,
    letterSpacing: 1.4,
  },
  hero: { marginTop: 16, flexDirection: 'row', alignItems: 'center', gap: 12 },
  meta: {
    flex: 1,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(110,182,242,0.35)',
    backgroundColor: '#071018',
    padding: 12,
    gap: 6,
  },
  metaLabel: { color: '#8FB4D4', fontFamily: fonts.display, fontSize: 12, letterSpacing: 0.8, textTransform: 'uppercase' },
  metaCompare: { fontFamily: fonts.textMedium, fontSize: 15 },
  metaCompareUp: { color: '#3DDC84' },
  metaCompareDown: { color: '#E55A5A' },
  metaCompareNeutral: { color: ui.text },
  metaLine: { color: '#B7D4EA', fontFamily: fonts.text, fontSize: 12, lineHeight: 16 },
  chart: {
    marginTop: 16,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(110,182,242,0.2)',
    backgroundColor: 'rgba(8,8,8,0.72)',
    padding: 12,
  },
  side: {
    marginTop: 10,
    color: ui.muted,
    fontFamily: fonts.text,
    fontSize: 12,
  },
  note: { marginTop: 10, color: ui.muted, fontFamily: fonts.text, fontSize: 13 },
  register: {
    marginTop: 14,
    minHeight: 48,
    borderRadius: 999,
    backgroundColor: '#E8C99B',
    alignItems: 'center',
    justifyContent: 'center',
  },
  registerLabel: {
    color: '#141210',
    fontFamily: fonts.display,
    fontSize: 14,
    letterSpacing: 0.6,
    textTransform: 'uppercase',
  },
  link: { marginTop: 16, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  linkLabel: { color: ui.champagne, fontFamily: fonts.display, fontSize: 13, letterSpacing: 1, textTransform: 'uppercase' },
});
