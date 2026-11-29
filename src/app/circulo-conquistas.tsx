import { router, useFocusEffect, type Href } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { AppScreen } from '@/components/app-screen';
import { CircleMark } from '@/components/circle-icons';
import { circlePalette as palette } from '@/components/circle-palette';
import { CirclePlanet } from '@/components/circle-planet';
import { CircleTrajectoryChart } from '@/components/circle-trajectory-chart';
import { fonts } from '@/constants/theme';
import { useAccountPlan } from '@/lib/account-plan';
import { getSessionUserId } from '@/lib/accounts';
import { periodLabel, periodStart, type CirclePeriod } from '@/lib/circle';
import {
  circleErrorMessage,
  fetchCircleBoard,
  fetchCircleHistoryAll,
  fetchCircleTrajectory,
  type CircleHonor,
} from '@/lib/circle-api';
import { ordinalPlace } from '@/lib/circle-rank';
import {
  bestPodiumStreak,
  currentPodiumStreak,
  onPodium,
  placeCounts,
  rankDelta,
  recentFromHistory,
  shortDeltaLabel,
  syncTrajectoryLastPoint,
  totalPodiumWeeks,
  trajectoryBuckets,
  type TrajectoryPoint,
} from '@/lib/circle-trajectory';
import { todayKey } from '@/lib/habit-day';
import { useRequireSession } from '@/lib/require-session';

const page = '#050505';
const metal = {
  gold: '#E8C88E',
  silver: '#C5C8CE',
  bronze: '#C48A5A',
  up: '#3DDC84',
  down: '#E07A7A',
} as const;

type HistoryTab = 'recentes' | 'podios' | 'constancia' | 'evolucao';

const tabs: { id: HistoryTab; label: string }[] = [
  { id: 'recentes', label: 'RECENTES' },
  { id: 'podios', label: 'PÓDIOS' },
  { id: 'constancia', label: 'CONSTÂNCIA' },
  { id: 'evolucao', label: 'EVOLUÇÃO' },
];

const periods: { id: CirclePeriod; label: string }[] = [
  { id: 'semana', label: 'SEMANA' },
  { id: 'mes', label: 'MÊS' },
  { id: 'ano', label: 'ANO' },
];

function closedLabel(iso: string) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return iso.slice(0, 10);
  }
  return new Intl.DateTimeFormat('pt-BR', {
    timeZone: 'America/Sao_Paulo',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  })
    .format(date)
    .toUpperCase();
}

function titleForTab(tab: HistoryTab) {
  if (tab === 'podios') {
    return 'PÓDIOS';
  }
  if (tab === 'constancia') {
    return 'CONSTÂNCIA';
  }
  if (tab === 'evolucao') {
    return 'EVOLUÇÃO';
  }
  return 'CONQUISTAS';
}

export default function CircleHistoryScreen() {
  const signedIn = useRequireSession();
  const access = useAccountPlan();
  const [tab, setTab] = useState<HistoryTab>('recentes');
  const [kind, setKind] = useState<CirclePeriod>('semana');
  const [scope, setScope] = useState<'todos' | 'amigos'>('todos');
  const [history, setHistory] = useState<CircleHonor[]>([]);
  const [points, setPoints] = useState<TrajectoryPoint[]>([]);
  const [building, setBuilding] = useState(false);
  const [liveRank, setLiveRank] = useState<number | null>(null);
  const [liveScore, setLiveScore] = useState(0);
  const [periodDeltas, setPeriodDeltas] = useState<Record<CirclePeriod, ReturnType<typeof rankDelta>>>({
    semana: rankDelta(null, null),
    mes: rankDelta(null, null),
    ano: rankDelta(null, null),
  });
  const [notice, setNotice] = useState('');
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    const today = todayKey();
    const uid = getSessionUserId();
    try {
      const all = await fetchCircleHistoryAll();
      setHistory(all);
      setNotice('');

      const deltas: Record<CirclePeriod, ReturnType<typeof rankDelta>> = {
        semana: rankDelta(null, null),
        mes: rankDelta(null, null),
        ano: rankDelta(null, null),
      };

      await Promise.all(
        (['semana', 'mes', 'ano'] as CirclePeriod[]).map(async (period) => {
          const start = periodStart(period, today);
          try {
            const board = await fetchCircleBoard(period, start, 'todos');
            const mine = board.find((entry) => entry.userId === uid);
            const closed = all
              .filter((row) => row.kind === period)
              .sort((left, right) => (left.start < right.start ? 1 : left.start > right.start ? -1 : 0));
            const previous = closed[0];
            deltas[period] = rankDelta(previous?.position ?? null, mine?.position ?? null);
            if (period === kind) {
              setLiveRank(mine?.position ?? null);
              setLiveScore(mine?.score ?? 0);
            }
          } catch {
            deltas[period] = rankDelta(null, null);
          }
        }),
      );
      setPeriodDeltas(deltas);

      if (tab === 'evolucao') {
        const start = periodStart(kind, today);
        const buckets = trajectoryBuckets(kind, start, today);
        try {
          const series = await fetchCircleTrajectory(kind, start, scope);
          const mapped: TrajectoryPoint[] = series.map((row) => ({
            key: row.key,
            label: row.label,
            asOf: row.asOf,
            rank: row.rank,
          }));
          const board = await fetchCircleBoard(kind, start, scope);
          const mine = board.find((entry) => entry.userId === uid);
          const synced = syncTrajectoryLastPoint(mapped, mine?.position ?? null);
          setPoints(synced.length > 0 ? synced : buckets.map((bucket) => ({ key: bucket.key, label: bucket.label, asOf: bucket.asOf, rank: null })));
          setBuilding(synced.every((point) => point.rank == null));
          setLiveRank(mine?.position ?? null);
          setLiveScore(mine?.score ?? 0);
        } catch {
          setPoints(buckets.map((bucket) => ({ key: bucket.key, label: bucket.label, asOf: bucket.asOf, rank: null })));
          setBuilding(true);
        }
      }
    } catch (error) {
      setHistory([]);
      setNotice(circleErrorMessage(error as { code?: string; message?: string }));
    } finally {
      setLoading(false);
    }
  }, [kind, scope, tab]);

  useFocusEffect(
    useCallback(() => {
      if (access.plan !== 'premium') {
        return;
      }
      void load();
    }, [access.plan, load]),
  );

  if (!signedIn) {
    return <View style={styles.blocked} />;
  }

  if (access.plan !== 'premium') {
    return (
      <AppScreen width="narrow" backgroundColor={page} backdrop={<CirclePlanet />}>
        <Text style={styles.subtitle}>{access.notice || (access.plan === 'free' ? 'O UTime Circle é uma função Premium.' : 'Carregando o Círculo.')}</Text>
      </AppScreen>
    );
  }

  const byKind = history.filter((row) => row.kind === kind);
  const counts = placeCounts(byKind.map((row) => ({ position: row.position, score: row.score })));
  const weekRows = history
    .filter((row) => row.kind === 'semana')
    .sort((left, right) => (left.start < right.start ? 1 : left.start > right.start ? -1 : 0));
  const streakNow = currentPodiumStreak(weekRows.map((row) => ({ position: row.position, score: row.score })));
  const streakBest = bestPodiumStreak(
    [...weekRows].reverse().map((row) => ({ position: row.position, score: row.score })),
  );
  const weeksOnPodium = totalPodiumWeeks(weekRows.map((row) => ({ position: row.position, score: row.score })));
  const live = liveRank != null ? { kind, start: periodStart(kind, todayKey()), position: liveRank, score: liveScore } : null;
  const recent = recentFromHistory(history, live && onPodium(live.position, live.score) ? live : null);
  const evoDelta = rankDelta(points.find((point) => point.rank != null)?.rank ?? null, liveRank);

  return (
    <AppScreen width="narrow" backgroundColor={page} backdrop={<CirclePlanet />}>
      <View style={styles.head}>
        <Pressable accessibilityRole="button" accessibilityLabel="Voltar ao ranking" onPress={() => router.replace('/ranking' as Href)} style={styles.back}>
          <CircleMark name="chevronLeft" size={22} />
        </Pressable>
        <View style={styles.headCopy}>
          <Text accessibilityRole="header" style={styles.title}>
            {titleForTab(tab)}
          </Text>
          <Text style={styles.subtitle}>RANKING DE HÁBITOS</Text>
        </View>
        <View accessibilityLabel="Plano Premium" style={styles.premium}>
          <Text style={styles.premiumLabel}>PREMIUM</Text>
        </View>
      </View>

      <View style={styles.tabs}>
        {tabs.map((item) => {
          const selected = item.id === tab;
          return (
            <Pressable
              key={item.id}
              accessibilityRole="button"
              accessibilityState={{ selected }}
              onPress={() => setTab(item.id)}
              style={[styles.tab, selected && styles.tabOn]}>
              <Text style={[styles.tabLabel, selected && styles.tabLabelOn]}>{item.label}</Text>
            </Pressable>
          );
        })}
      </View>

      {tab !== 'recentes' ? (
        <View style={styles.segments}>
          {periods.map((item) => {
            const selected = item.id === kind;
            return (
              <Pressable
                key={item.id}
                accessibilityRole="button"
                accessibilityState={{ selected }}
                onPress={() => setKind(item.id)}
                style={[styles.segment, selected && styles.segmentOn]}>
                <Text style={[styles.segmentLabel, selected && styles.segmentLabelOn]}>{item.label}</Text>
              </Pressable>
            );
          })}
        </View>
      ) : null}

      {tab === 'evolucao' ? (
        <View style={styles.scopeRow}>
          <Pressable accessibilityRole="button" accessibilityState={{ selected: scope === 'todos' }} onPress={() => setScope('todos')} style={[styles.scopeChip, scope === 'todos' && styles.scopeChipOn]}>
            <Text style={[styles.scopeLabel, scope === 'todos' && styles.scopeLabelOn]}>TODOS</Text>
          </Pressable>
          <Pressable accessibilityRole="button" accessibilityState={{ selected: scope === 'amigos' }} onPress={() => setScope('amigos')} style={[styles.scopeChip, scope === 'amigos' && styles.scopeChipOn]}>
            <Text style={[styles.scopeLabel, scope === 'amigos' && styles.scopeLabelOn]}>AMIGOS</Text>
          </Pressable>
        </View>
      ) : null}

      {loading ? <Text style={styles.notice}>Carregando conquistas.</Text> : null}
      {notice ? (
        <View>
          <Text style={styles.notice}>{notice}</Text>
          <Pressable accessibilityRole="button" onPress={() => void load()} style={styles.retry}>
            <Text style={styles.retryLabel}>Tentar de novo</Text>
          </Pressable>
        </View>
      ) : null}

      {!loading && !notice && tab === 'recentes' ? (
        <View style={styles.block}>
          {recent.length === 0 ? (
            <Text style={styles.empty}>Suas conquistas competitivas aparecerão aqui após os primeiros períodos encerrados.</Text>
          ) : (
            recent.map((item) => (
              <View key={item.id} style={styles.recentCard}>
                <View style={styles.recentIcon}>
                  <CircleMark name={item.kind === 'gain' ? 'star' : 'trophy'} size={18} />
                </View>
                <View style={styles.recentCopy}>
                  <Text style={styles.recentTitle}>{item.title}</Text>
                  <Text style={styles.recentSub}>{item.subtitle}</Text>
                  <Text style={styles.recentDate}>{closedLabel(item.occurredOn)}</Text>
                </View>
                <View style={styles.recentMark}>
                  {item.provisional ? <Text style={styles.provisional}>PROVISÓRIO</Text> : <CircleMark name="check" size={16} />}
                </View>
              </View>
            ))
          )}
        </View>
      ) : null}

      {!loading && !notice && tab === 'podios' ? (
        <View style={styles.block}>
          <Text style={styles.filterHint}>{`Filtro: ${kind === 'semana' ? 'semanas' : kind === 'mes' ? 'meses' : 'anos'} encerrados · pódios definitivos`}</Text>
          <View style={styles.podiumTrophies}>
            <View style={[styles.placeCard, styles.placeSilver]}>
              <CircleMark name="trophy" size={28} color={metal.silver} />
              <Text style={[styles.placeTitle, { color: metal.silver }]}>2º LUGAR</Text>
              <View style={[styles.placeCount, { borderColor: metal.silver }]}>
                <Text style={[styles.placeCountLabel, { color: metal.silver }]}>{`${counts.second}X`}</Text>
              </View>
            </View>
            <View style={[styles.placeCard, styles.placeGold, styles.placeCenter]}>
              <CircleMark name="trophy" size={34} color={metal.gold} />
              <Text style={[styles.placeTitle, { color: metal.gold }]}>1º LUGAR</Text>
              <View style={[styles.placeCount, { borderColor: metal.gold }]}>
                <Text style={[styles.placeCountLabel, { color: metal.gold }]}>{`${counts.first}X`}</Text>
              </View>
            </View>
            <View style={[styles.placeCard, styles.placeBronze]}>
              <CircleMark name="trophy" size={28} color={metal.bronze} />
              <Text style={[styles.placeTitle, { color: metal.bronze }]}>3º LUGAR</Text>
              <View style={[styles.placeCount, { borderColor: metal.bronze }]}>
                <Text style={[styles.placeCountLabel, { color: metal.bronze }]}>{`${counts.third}X`}</Text>
              </View>
            </View>
          </View>
          <View style={styles.totalCard}>
            <CircleMark name="trophy" size={22} />
            <View style={styles.totalCopy}>
              <Text style={styles.totalLabel}>TOTAL DE PÓDIOS</Text>
              <Text style={styles.totalValue}>{String(counts.total)}</Text>
            </View>
          </View>
          {byKind.length === 0 ? <Text style={styles.empty}>Ainda não há pódios definitivos neste filtro.</Text> : null}
          {liveRank != null && onPodium(liveRank, liveScore) ? (
            <Text style={styles.provisionalNote}>O período atual no pódio é provisório e ainda não entra no total.</Text>
          ) : null}
        </View>
      ) : null}

      {!loading && !notice && tab === 'constancia' ? (
        <View style={styles.block}>
          <View style={styles.constancyCard}>
            <View style={styles.constancyHalf}>
              <Text style={styles.constancyLabel}>SUA POSIÇÃO</Text>
              <Text style={styles.constancyValue}>{liveRank != null ? ordinalPlace(liveRank) : '—'}</Text>
            </View>
            <View style={styles.constancyDivider} />
            <View style={styles.constancyHalf}>
              <Text style={styles.constancyLabel}>SEQUÊNCIA NO PÓDIO</Text>
              <Text style={styles.constancyValue}>{streakNow === 1 ? '1 SEMANA' : `${streakNow} SEMANAS`}</Text>
            </View>
          </View>
          <View style={styles.statGrid}>
            <View style={styles.statCard}>
              <Text style={styles.statValue}>{String(streakBest)}</Text>
              <Text style={styles.statLabel}>MELHOR SEQUÊNCIA</Text>
            </View>
            <View style={styles.statCard}>
              <Text style={styles.statValue}>{String(weeksOnPodium)}</Text>
              <Text style={styles.statLabel}>SEMANAS NO PÓDIO</Text>
            </View>
          </View>
          <Text style={styles.filterHint}>Constância competitiva do ranking de hábitos — não é o calendário diário.</Text>
        </View>
      ) : null}

      {!loading && !notice && tab === 'evolucao' ? (
        <View style={styles.block}>
          <View style={styles.evoHead}>
            <View style={styles.evoRank}>
              <Text style={styles.mineEyebrow}>SUA POSIÇÃO ATUAL</Text>
              <Text style={styles.evoRankValue}>{liveRank != null ? ordinalPlace(liveRank) : '—'}</Text>
            </View>
            <View style={styles.evoDelta}>
              <Text style={styles.mineEyebrow}>{`EVOLUÇÃO NA ${kind === 'semana' ? 'SEMANA' : kind === 'mes' ? 'MÊS' : 'ANO'}`}</Text>
              <Text style={[styles.evoDeltaValue, { color: evoDelta.kind === 'up' ? metal.up : evoDelta.kind === 'down' ? metal.down : palette.textChampagne }]}>
                {evoDelta.kind === 'none' ? 'SEM HISTÓRICO' : evoDelta.kind === 'same' ? 'MANTEVE' : `${evoDelta.kind === 'up' ? '+' : ''}${evoDelta.amount} POSIÇÕES`}
              </Text>
              {liveRank != null && onPodium(liveRank, liveScore) ? (
                <View style={styles.podiumPill}>
                  <CircleMark name="crown" size={12} />
                  <Text style={styles.podiumPillLabel}>NO PÓDIO</Text>
                </View>
              ) : null}
            </View>
          </View>

          <View style={styles.chartCard}>
            <Text style={styles.chartTitle}>SUA TRAJETÓRIA NO RANKING</Text>
            <CircleTrajectoryChart points={points} building={building} />
          </View>

          <View style={styles.deltaCards}>
            {periods.map((item) => {
              const delta = periodDeltas[item.id];
              const tone = delta.kind === 'up' ? metal.up : delta.kind === 'down' ? metal.down : palette.textChampagne;
              return (
                <View key={item.id} style={styles.deltaCard}>
                  <Text style={styles.deltaCardTitle}>{item.label}</Text>
                  <Text style={[styles.deltaCardValue, { color: tone }]}>{shortDeltaLabel(delta)}</Text>
                  <Text style={styles.deltaCardHint}>{delta.label}</Text>
                </View>
              );
            })}
          </View>
          <Text style={styles.filterHint}>{periodLabel(kind, periodStart(kind, todayKey()))}</Text>
        </View>
      ) : null}
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  blocked: { flex: 1, backgroundColor: page },
  head: { flexDirection: 'row', alignItems: 'flex-start' },
  back: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
  premium: {
    minHeight: 26,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: palette.champagne,
    backgroundColor: 'rgba(14, 12, 9, 0.9)',
    paddingHorizontal: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  premiumLabel: { color: palette.textChampagne, fontFamily: fonts.display, fontSize: 11, letterSpacing: 0.6 },
  headCopy: { flex: 1, alignItems: 'center' },
  title: { color: palette.text, fontFamily: fonts.display, fontSize: 28, lineHeight: 32, letterSpacing: 1.2, textAlign: 'center' },
  subtitle: { marginTop: 4, color: palette.textChampagne, fontFamily: fonts.display, fontSize: 11, letterSpacing: 1.1, textAlign: 'center' },
  tabs: {
    marginTop: 16,
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  tab: {
    minHeight: 34,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: palette.line,
    paddingHorizontal: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabOn: {
    borderColor: palette.champagne,
    backgroundColor: '#14120F',
    boxShadow: '0 0 14px rgba(232, 200, 142, 0.28)',
  },
  tabLabel: { color: palette.muted, fontFamily: fonts.display, fontSize: 11, letterSpacing: 0.8 },
  tabLabelOn: { color: palette.textChampagne },
  segments: {
    marginTop: 14,
    flexDirection: 'row',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: palette.lineStrong,
    backgroundColor: 'rgba(8, 8, 10, 0.72)',
    padding: 4,
    gap: 4,
  },
  segment: { flex: 1, minHeight: 34, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  segmentOn: { borderWidth: 1, borderColor: palette.champagne, backgroundColor: '#14120F', boxShadow: '0 0 14px rgba(232, 200, 142, 0.28)' },
  segmentLabel: { color: palette.muted, fontFamily: fonts.display, fontSize: 13, letterSpacing: 1.1 },
  segmentLabelOn: { color: palette.textChampagne },
  scopeRow: { marginTop: 10, flexDirection: 'row', gap: 8 },
  scopeChip: {
    flex: 1,
    minHeight: 34,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: palette.line,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scopeChipOn: { borderColor: palette.champagne, backgroundColor: '#14120F' },
  scopeLabel: { color: palette.muted, fontFamily: fonts.display, fontSize: 12, letterSpacing: 0.8 },
  scopeLabelOn: { color: palette.textChampagne },
  notice: { marginTop: 14, color: palette.muted, fontFamily: fonts.text, fontSize: 13, lineHeight: 18 },
  retry: { alignSelf: 'flex-start', minHeight: 36, justifyContent: 'center' },
  retryLabel: { color: palette.textChampagne, fontFamily: fonts.text, fontSize: 13 },
  empty: { marginTop: 18, color: palette.muted, fontFamily: fonts.text, fontSize: 14, lineHeight: 20 },
  block: { marginTop: 16, gap: 12 },
  recentCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(214, 181, 122, 0.28)',
    backgroundColor: '#09090B',
    paddingHorizontal: 12,
    paddingVertical: 12,
  },
  recentIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: palette.champagne,
    alignItems: 'center',
    justifyContent: 'center',
  },
  recentCopy: { flex: 1 },
  recentTitle: { color: palette.text, fontFamily: fonts.display, fontSize: 14, letterSpacing: 0.4 },
  recentSub: { marginTop: 2, color: palette.muted, fontFamily: fonts.text, fontSize: 12 },
  recentDate: { marginTop: 2, color: palette.faint, fontFamily: fonts.text, fontSize: 11 },
  recentMark: { alignItems: 'center', justifyContent: 'center' },
  provisional: { color: palette.textChampagne, fontFamily: fonts.display, fontSize: 9, letterSpacing: 0.5 },
  filterHint: { color: palette.faint, fontFamily: fonts.text, fontSize: 11, lineHeight: 15 },
  podiumTrophies: { flexDirection: 'row', alignItems: 'flex-end', gap: 8 },
  placeCard: {
    flex: 1,
    borderRadius: 16,
    borderWidth: 1,
    backgroundColor: 'rgba(9, 9, 11, 0.9)',
    alignItems: 'center',
    paddingVertical: 14,
    paddingHorizontal: 6,
    gap: 6,
  },
  placeCenter: { paddingVertical: 18, boxShadow: '0 0 18px rgba(232, 200, 142, 0.28)' },
  placeGold: { borderColor: metal.gold },
  placeSilver: { borderColor: metal.silver },
  placeBronze: { borderColor: metal.bronze },
  placeTitle: { fontFamily: fonts.display, fontSize: 11, letterSpacing: 0.6 },
  placeCount: { borderRadius: 999, borderWidth: 1, paddingHorizontal: 10, paddingVertical: 3 },
  placeCountLabel: { fontFamily: fonts.display, fontSize: 14, letterSpacing: 0.4 },
  totalCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: palette.lineStrong,
    backgroundColor: 'rgba(10, 10, 12, 0.9)',
    paddingHorizontal: 14,
    paddingVertical: 14,
  },
  totalCopy: { flex: 1 },
  totalLabel: { color: palette.muted, fontFamily: fonts.display, fontSize: 11, letterSpacing: 0.8 },
  totalValue: { color: palette.textChampagne, fontFamily: fonts.display, fontSize: 32, lineHeight: 36 },
  provisionalNote: { color: palette.faint, fontFamily: fonts.text, fontSize: 11, lineHeight: 15 },
  constancyCard: {
    flexDirection: 'row',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: palette.lineStrong,
    backgroundColor: 'rgba(10, 10, 12, 0.9)',
    paddingVertical: 14,
  },
  constancyHalf: { flex: 1, alignItems: 'center', gap: 4 },
  constancyDivider: { width: 1, backgroundColor: 'rgba(214, 181, 122, 0.2)' },
  constancyLabel: { color: palette.muted, fontFamily: fonts.display, fontSize: 10, letterSpacing: 0.8 },
  constancyValue: { color: palette.textChampagne, fontFamily: fonts.display, fontSize: 20, letterSpacing: 0.4 },
  statGrid: { flexDirection: 'row', gap: 8 },
  statCard: {
    flex: 1,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: palette.line,
    backgroundColor: '#09090B',
    paddingVertical: 14,
    alignItems: 'center',
  },
  statValue: { color: palette.textChampagne, fontFamily: fonts.display, fontSize: 28, lineHeight: 32 },
  statLabel: { marginTop: 2, color: palette.muted, fontFamily: fonts.display, fontSize: 10, letterSpacing: 0.8, textAlign: 'center' },
  evoHead: {
    flexDirection: 'row',
    gap: 12,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: palette.lineStrong,
    backgroundColor: 'rgba(10, 10, 12, 0.9)',
    padding: 14,
  },
  evoRank: { flex: 1 },
  evoRankValue: { marginTop: 4, color: palette.textChampagne, fontFamily: fonts.display, fontSize: 36, lineHeight: 40 },
  evoDelta: { flex: 1, alignItems: 'flex-start' },
  evoDeltaValue: { marginTop: 4, fontFamily: fonts.display, fontSize: 16, letterSpacing: 0.4 },
  mineEyebrow: { color: palette.muted, fontFamily: fonts.display, fontSize: 10, letterSpacing: 0.8 },
  podiumPill: {
    marginTop: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: palette.champagne,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  podiumPillLabel: { color: palette.textChampagne, fontFamily: fonts.display, fontSize: 10, letterSpacing: 0.6 },
  chartCard: {
    borderRadius: 16,
    borderWidth: 1,
    borderColor: palette.lineStrong,
    backgroundColor: 'rgba(8, 8, 10, 0.88)',
    paddingHorizontal: 10,
    paddingTop: 12,
    paddingBottom: 10,
    boxShadow: '0 0 16px rgba(232, 200, 142, 0.16)',
  },
  chartTitle: {
    marginBottom: 8,
    color: palette.text,
    fontFamily: fonts.display,
    fontSize: 12,
    letterSpacing: 1,
    textAlign: 'center',
  },
  deltaCards: { flexDirection: 'row', gap: 8 },
  deltaCard: {
    flex: 1,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: palette.line,
    backgroundColor: '#09090B',
    paddingVertical: 12,
    paddingHorizontal: 8,
    alignItems: 'center',
    gap: 4,
  },
  deltaCardTitle: { color: palette.muted, fontFamily: fonts.display, fontSize: 10, letterSpacing: 0.8 },
  deltaCardValue: { fontFamily: fonts.display, fontSize: 18 },
  deltaCardHint: { color: palette.faint, fontFamily: fonts.text, fontSize: 9, textAlign: 'center' },
});
