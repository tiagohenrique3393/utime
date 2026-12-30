import { router, useFocusEffect, type Href } from 'expo-router';
import { useCallback, useEffect, useState, useSyncExternalStore } from 'react';
import { Pressable, StyleSheet, Text, useWindowDimensions, View, type TextStyle } from 'react-native';

import { AppScreen } from '@/components/app-screen';
import { DayProgress } from '@/components/day-progress';
import { HomeEvolutionCard } from '@/components/evolution-cards';
import { modalityLabel } from '@/components/evolution-ui';
import { HomeActionBlock } from '@/components/home-action-block';
import { HojePlanet } from '@/components/hoje-planet';
import { PillarCard } from '@/components/pillar-card';
import { fonts, ui } from '@/constants/theme';
import { habitsForScore, isDailyHabitDone, scoreDailyHabits } from '@/lib/daily-board';
import { useDailyBoard } from '@/lib/use-daily-board';
import { formatDailyPercent, todayKey } from '@/lib/habit-day';
import { greetingParts, homeDateParts } from '@/lib/home-copy';
import { periodCopy } from '@/lib/habit-visual';
import { useEvolution } from '@/lib/evolution';
import { hydrationDaySnapshot, loadHydration, subscribeHydrationDay } from '@/lib/hydration';
import { nextScheduledHabit } from '@/lib/next-habit';
import { getProfileSnapshot, subscribeProfile } from '@/lib/profile';
import { useRequireSession } from '@/lib/require-session';
import { getSessionUserId } from '@/lib/accounts';
import { weeklyPhrase } from '@/lib/weekly-phrase';

const nowrap = { whiteSpace: 'nowrap' } as unknown as TextStyle;

export default function TodayScreen() {
  const signedIn = useRequireSession();
  const { height, width } = useWindowDimensions();
  const compact = height < 740 || width < 360;
  const stacked = width < 340;
  const wide = width >= 700;
  const evolving = useEvolution().state !== null;
  const profile = useSyncExternalStore(subscribeProfile, getProfileSnapshot, getProfileSnapshot);
  const board = useDailyBoard();
  const [now, setNow] = useState<Date | null>(null);
  const userId = getSessionUserId();
  const phraseKey = board.dateKey || (now ? todayKey(now) : '');
  const hydration = useSyncExternalStore(
    subscribeHydrationDay,
    () => (userId && phraseKey ? hydrationDaySnapshot(userId, phraseKey) : null),
    () => (userId && phraseKey ? hydrationDaySnapshot(userId, phraseKey) : null),
  );

  useFocusEffect(
    useCallback(() => {
      setNow(new Date());
    }, []),
  );

  // Quando a leitura do dia se recupera de uma falha, a hidratação é lida de novo.
  const readFailed = board.notice !== '';
  useEffect(() => {
    if (userId && phraseKey && !readFailed) {
      void loadHydration(userId, phraseKey);
    }
  }, [phraseKey, userId, readFailed]);

  const scored = habitsForScore(board.habits);
  const score = scoreDailyHabits(board.habits, board.completed);
  const percent = score.percent;
  const pillars = score.pillars.map((pillar) => ({
    id: pillar.id,
    label: pillar.label,
    percent: board.ready ? pillar.percent : null,
  }));
  const hello = now ? greetingParts(now, profile.firstName) : { hello: '', name: '' };
  const dateParts = phraseKey ? homeDateParts(phraseKey) : { dayMonth: '', weekday: '' };
  const phrase = phraseKey ? weeklyPhrase(phraseKey) : '';
  const feminine = profile.journey === 'womantime';
  const scheduled = scored.map((habit) => ({
    id: habit.id,
    label: habit.label,
    period: habit.period,
    minutes: habit.minutes,
    done: isDailyHabitDone(habit, board.completed),
  }));
  const nextHabit = board.ready ? nextScheduledHabit(scheduled) : null;
  const allDone = board.ready && scheduled.length > 0 && nextHabit === null;
  const noneScheduled = board.ready && scheduled.length === 0;

  if (!signedIn) {
    return <View style={styles.blocked} />;
  }

  const habitTitle = allDone
    ? 'Todos concluídos'
    : noneScheduled
      ? 'Nenhum hábito hoje'
      : nextHabit?.label ?? '';
  const habitDetail = nextHabit
    ? [periodCopy[nextHabit.period].title, nextHabit.minutes ? `${nextHabit.minutes} min` : '']
        .filter(Boolean)
        .join(' · ')
    : allDone
      ? 'Excelência do dia'
      : '';
  const habitPillar = nextHabit ? board.habits.find((habit) => habit.id === nextHabit.id)?.pillar ?? null : null;

  const greeting = (
    <Text accessibilityRole="header" style={[styles.helloLine, compact && styles.helloCompact]}>
      <Text style={styles.hello}>{hello.name ? `${hello.hello}, ` : hello.hello}</Text>
      {hello.name ? <Text style={styles.helloName}>{hello.name}</Text> : null}
    </Text>
  );
  const date = (
    <View style={styles.dateBlock}>
      <Text style={styles.kicker}>Hoje</Text>
      {dateParts.dayMonth ? <Text style={styles.date}>{dateParts.dayMonth}</Text> : null}
      {dateParts.weekday ? <Text style={styles.weekday}>{dateParts.weekday}</Text> : null}
    </View>
  );

  return (
    <AppScreen width="stage" backdrop={<HojePlanet />} navVariant="hoje">
      <View style={evolving && wide ? styles.topWide : null}>
        <View style={evolving && wide ? styles.topCopy : null}>
          {greeting}
          {evolving && wide ? date : null}
        </View>
        {evolving && wide ? (
          <>
            {profile.journey ? <Text style={styles.modality}>{modalityLabel(profile.journey)}</Text> : null}
            <View style={styles.levelWide}>
              <HomeEvolutionCard wide />
            </View>
          </>
        ) : (
          <View style={evolving && width >= 350 ? styles.dateRow : null}>
            {date}
            {evolving ? (
              <View style={width >= 350 ? styles.levelPhone : styles.levelStacked}>
                {profile.journey ? <Text style={[styles.modality, styles.modalityPhone]}>{modalityLabel(profile.journey)}</Text> : null}
                <HomeEvolutionCard wide={false} />
              </View>
            ) : null}
          </View>
        )}
      </View>

      <View style={[styles.progressRow, stacked && styles.progressStacked]}>
        <View style={styles.hero}>
          <Text
            numberOfLines={1}
            style={[styles.figure, compact && styles.figureCompact, nowrap]}
            accessibilityLabel={board.ready ? `${formatDailyPercent(percent)} do seu dia` : 'Seu dia ainda não foi carregado'}>
            {board.ready ? formatDailyPercent(percent).replace(/%$/, '') : '—'}
            {board.ready ? <Text style={[styles.figureMark, compact && styles.figureMarkCompact]}>%</Text> : null}
          </Text>
          <Text style={styles.figureLabel}>Seu dia</Text>
        </View>
        <View style={styles.meter}>
          <DayProgress percent={percent} marked />
        </View>
      </View>
      {board.notice ? <Text accessibilityLiveRegion="polite" style={styles.notice}>{board.notice}</Text> : null}

      <View style={styles.pillars}>
        {pillars.map((pillar) => (
          <PillarCard
            key={pillar.id}
            id={pillar.id}
            label={pillar.label}
            percent={pillar.percent}
            feminine={feminine}
          />
        ))}
      </View>

      <HomeActionBlock
        hydration={hydration}
        habitTitle={habitTitle}
        habitDetail={habitDetail}
        habitPillar={habitPillar}
        journey={profile.journey}
        completed={allDone}
        onOpenHabit={() => router.push('/meu-dia' as Href)}
      />

      {phrase ? (
        <View style={styles.quote}>
          <Text style={styles.quoteMark}>“</Text>
          <View style={styles.quoteRule} />
          <Text style={styles.quoteText}>{phrase}</Text>
        </View>
      ) : null}

      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Ver meu dia"
        onPress={() => router.push('/meu-dia' as Href)}
        style={({ pressed }) => [styles.button, pressed && styles.pressed]}>
        <Text style={styles.buttonLabel}>Ver meu dia</Text>
      </Pressable>
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  blocked: {
    flex: 1,
    backgroundColor: ui.background,
  },
  notice: {
    alignSelf: 'flex-start',
    marginTop: 10,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 10,
    overflow: 'hidden',
    backgroundColor: 'rgba(0, 0, 0, 0.72)',
    color: ui.textChampagne,
    fontFamily: fonts.text,
    fontSize: 13,
    lineHeight: 19,
  },
  topWide: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 16,
  },
  topCopy: {
    flex: 1,
    minWidth: 0,
  },
  modality: {
    marginTop: 8,
    color: ui.champagne,
    fontFamily: fonts.display,
    fontSize: 13,
    letterSpacing: 1.4,
  },
  modalityPhone: {
    marginTop: 0,
    marginBottom: 5,
    fontSize: 11,
    lineHeight: 14,
    textAlign: 'right',
  },
  levelWide: {
    width: '34%',
    maxWidth: 360,
    minWidth: 250,
  },
  dateRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 12,
  },
  levelPhone: {
    flex: 1,
    maxWidth: 230,
    marginTop: 14,
  },
  levelStacked: {
    marginTop: 12,
  },
  helloLine: {
    marginTop: 4,
  },
  helloCompact: {
    marginTop: 0,
  },
  hello: {
    color: ui.text,
    fontFamily: fonts.display,
    fontSize: 28,
    lineHeight: 32,
    letterSpacing: 0.4,
    textTransform: 'uppercase',
  },
  helloName: {
    color: ui.champagne,
    fontFamily: fonts.display,
    fontSize: 28,
    lineHeight: 32,
    letterSpacing: 0.4,
    textTransform: 'uppercase',
  },
  dateBlock: {
    marginTop: 16,
    gap: 2,
  },
  kicker: {
    color: ui.champagne,
    fontFamily: fonts.display,
    fontSize: 11,
    lineHeight: 14,
    letterSpacing: 1.6,
    textTransform: 'uppercase',
  },
  date: {
    color: ui.text,
    fontFamily: fonts.display,
    fontSize: 16,
    lineHeight: 20,
    letterSpacing: 0.6,
  },
  weekday: {
    color: ui.text,
    fontFamily: fonts.displayLight,
    fontSize: 13,
    lineHeight: 16,
    letterSpacing: 1.2,
  },
  progressRow: {
    marginTop: 28,
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 12,
  },
  progressStacked: {
    flexDirection: 'column',
    alignItems: 'stretch',
  },
  hero: {
    flexShrink: 0,
  },
  figure: {
    color: ui.text,
    fontFamily: fonts.textLight,
    fontSize: 48,
    lineHeight: 50,
    letterSpacing: -1,
  },
  figureCompact: {
    fontSize: 40,
    lineHeight: 42,
  },
  figureMark: {
    fontFamily: fonts.textLight,
    fontSize: 30,
    lineHeight: 30,
    letterSpacing: 0,
  },
  figureMarkCompact: {
    fontSize: 24,
    lineHeight: 24,
  },
  figureLabel: {
    color: ui.textChampagne,
    fontFamily: fonts.display,
    fontSize: 11,
    letterSpacing: 1.4,
    textTransform: 'uppercase',
  },
  meter: {
    flex: 1,
    minWidth: 0,
    paddingBottom: 6,
  },
  pillars: {
    marginTop: 22,
    flexDirection: 'row',
    alignItems: 'stretch',
    gap: 10,
  },
  quote: {
    marginTop: 18,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    paddingRight: 8,
  },
  quoteMark: {
    color: ui.champagne,
    fontFamily: fonts.display,
    fontSize: 34,
    lineHeight: 34,
  },
  quoteRule: {
    width: 1,
    alignSelf: 'stretch',
    backgroundColor: 'rgba(232, 201, 155, 0.45)',
    marginTop: 6,
    marginBottom: 4,
  },
  quoteText: {
    flex: 1,
    color: ui.text,
    fontFamily: fonts.display,
    fontSize: 13,
    lineHeight: 18,
    letterSpacing: 0.2,
    paddingTop: 8,
  },
  button: {
    marginTop: 18,
    minHeight: 52,
    borderRadius: 999,
    backgroundColor: '#E7C99A',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 22,
  },
  buttonLabel: {
    color: '#1A140E',
    fontFamily: fonts.textMedium,
    fontSize: 14,
    letterSpacing: 1.6,
    textTransform: 'uppercase',
  },
  pressed: {
    opacity: 0.86,
  },
});
