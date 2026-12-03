import { router, useFocusEffect, type Href } from 'expo-router';
import { createElement, useCallback, useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';

import { AppScreen } from '@/components/app-screen';
import {
  ConstancyRing,
  HistoryMiniTrophy,
  HistoryPodiumStage,
  HistoryTotalTrophy,
  historyMotionCss,
} from '@/components/circle-history-art';
import { CircleMark } from '@/components/circle-icons';
import { circlePalette as palette } from '@/components/circle-palette';
import { CirclePlanet } from '@/components/circle-planet';
import { CircleTrajectoryChart } from '@/components/circle-trajectory-chart';
import { useReducedMotion } from '@/components/motion';
import { fonts } from '@/constants/theme';
import { useAccountPlan } from '@/lib/account-plan';
import { getSessionUserId } from '@/lib/accounts';
import { periodLabel, periodStart, shiftPeriod, type CirclePeriod } from '@/lib/circle';
import {
  circleErrorMessage,
  fetchCircleBoard,
  fetchCircleHistoryAll,
  fetchCircleState,
  fetchCircleTrajectory,
  type CircleHonor,
} from '@/lib/circle-api';
import { ordinalPlace } from '@/lib/circle-rank';
import {
  alignTrajectoryToAxis,
  bestPodiumStreak,
  buildConstancyUnits,
  circleTenureCopy,
  comparativeDeltaHint,
  comparativeDeltaLabel,
  constancyHistoryKind,
  constancyRateFromUnits,
  constancyRatePhrase,
  careerStreakUnitWord,
  constancyRingTone,
  constancySequenceCaption,
  constancyUnitSummary,
  currentPodiumStreak,
  earliestHonorStart,
  effectiveParticipationStart,
  evolutionPeriodTitle,
  evolutionStoryHint,
  intraPeriodEvolution,
  onPodium,
  placeCounts,
  previousPeriodStart,
  rankDelta,
  syncTrajectoryLastPoint,
  totalPodiumWeeks,
  trajectoryBuckets,
  verifiedRank,
  type ConstancyUnit,
  type TrajectoryPoint,
} from '@/lib/circle-trajectory';
import { todayKey } from '@/lib/habit-day';
import { useRequireSession } from '@/lib/require-session';

const page = '#050505';
const metal = {
  gold: '#E8C88E',
  goldHot: '#F0D78C',
  silver: '#C5C8CE',
  bronze: '#C48A5A',
  up: '#3DDC84',
  down: '#E07A7A',
} as const;

type HistoryTab = 'podios' | 'constancia' | 'evolucao';

const tabs: { id: HistoryTab; label: string }[] = [
  { id: 'podios', label: 'PÓDIOS' },
  { id: 'constancia', label: 'CONSTÂNCIA' },
  { id: 'evolucao', label: 'EVOLUÇÃO' },
];

const periods: { id: CirclePeriod; label: string }[] = [
  { id: 'semana', label: 'SEMANA' },
  { id: 'mes', label: 'MÊS' },
  { id: 'ano', label: 'ANO' },
];

function titleForTab(tab: HistoryTab) {
  if (tab === 'constancia') {
    return 'CONSTÂNCIA';
  }
  if (tab === 'evolucao') {
    return 'EVOLUÇÃO';
  }
  return 'PÓDIOS';
}

function SequenceDot({
  unit,
  selected,
  onPress,
}: {
  unit: ConstancyUnit;
  selected: boolean;
  onPress: () => void;
}) {
  const tone =
    unit.state === 'podium'
      ? metal.up
      : unit.state === 'miss'
        ? metal.down
        : unit.state === 'provisional'
          ? metal.goldHot
          : 'rgba(164,161,154,0.45)';
  const filled = unit.state === 'podium' || unit.state === 'miss' || unit.state === 'provisional';
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={constancyUnitSummary(unit)}
      onPress={onPress}
      style={styles.seqItem}>
      <View
        style={[
          styles.seqDot,
          { borderColor: tone, backgroundColor: filled ? tone : 'transparent' },
          selected && styles.seqDotSelected,
          unit.state === 'provisional' && styles.seqDotProvisional,
        ]}>
        {unit.state === 'podium' ? <CircleMark name="check" size={14} color="#050505" /> : null}
        {unit.state === 'miss' ? <Text style={styles.seqX}>✕</Text> : null}
      </View>
      <Text style={[styles.seqLabel, selected && styles.seqLabelOn]}>{unit.label}</Text>
    </Pressable>
  );
}

function InfoCard({ title, body }: { title: string; body: string }) {
  const [open, setOpen] = useState(false);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ expanded: open }}
      onPress={() => setOpen((value) => !value)}
      style={styles.infoCard}>
      <View style={styles.infoHead}>
        <CircleMark name="info" size={16} color={metal.gold} />
        <Text style={styles.infoTitle}>{title}</Text>
        <Text style={styles.infoToggle}>{open ? '−' : '+'}</Text>
      </View>
      {open ? <Text style={styles.infoBody}>{body}</Text> : null}
    </Pressable>
  );
}

export default function CircleHistoryScreen() {
  const signedIn = useRequireSession();
  const access = useAccountPlan();
  const reduced = useReducedMotion();
  const [tab, setTab] = useState<HistoryTab>('podios');
  const [kind, setKind] = useState<CirclePeriod>('semana');
  const [start, setStart] = useState(() => periodStart('semana', todayKey()));
  const [scope, setScope] = useState<'todos' | 'amigos'>('todos');
  const [history, setHistory] = useState<CircleHonor[]>([]);
  const [points, setPoints] = useState<TrajectoryPoint[]>([]);
  const [constancyUnits, setConstancyUnits] = useState<ConstancyUnit[]>([]);
  const [joinedAt, setJoinedAt] = useState<string | null>(null);
  const [building, setBuilding] = useState(false);
  const [liveRank, setLiveRank] = useState<number | null>(null);
  const [liveScore, setLiveScore] = useState(0);
  const [selectedUnit, setSelectedUnit] = useState<string | null>(null);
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
    const selectedStart = start || periodStart(kind, today);
    try {
      // History + state sempre (PÓDIOS / streaks). Cache curto no circle-api.
      const [all, state] = await Promise.all([fetchCircleHistoryAll(), fetchCircleState()]);
      setHistory(all);
      setJoinedAt(state.joinedAt);
      setNotice('');
      const participationSince = effectiveParticipationStart(state.joinedAt, earliestHonorStart(all));

      const deltas: Record<CirclePeriod, ReturnType<typeof rankDelta>> = {
        semana: rankDelta(null, null),
        mes: rankDelta(null, null),
        ano: rankDelta(null, null),
      };

      if (tab === 'podios') {
        // Honors pessoais agregados; board só do período corrente (nota provisória).
        const currentStart = periodStart(kind, today);
        try {
          const board = await fetchCircleBoard(kind, currentStart, 'todos');
          const mine = board.find((entry) => entry.userId === uid);
          setLiveRank(verifiedRank(mine?.position, mine?.score));
          setLiveScore(mine?.score ?? 0);
        } catch {
          setLiveRank(null);
          setLiveScore(0);
        }
        setPeriodDeltas(deltas);
        setLoading(false);
        return;
      }

      let liveBoardPosition: number | null = null;
      let liveBoardScore = 0;

      if (tab === 'evolucao') {
        // Comparativos VS: board do período + anterior no MESMO scope (ativo = cursor navegável).
        await Promise.all(
          (['semana', 'mes', 'ano'] as CirclePeriod[]).map(async (period) => {
            const periodBegin = period === kind ? selectedStart : periodStart(period, today);
            const priorBegin = previousPeriodStart(period, periodBegin);
            try {
              const [currentBoard, priorBoard] = await Promise.all([
                fetchCircleBoard(period, periodBegin, scope),
                fetchCircleBoard(period, priorBegin, scope).catch(() => null),
              ]);
              const mine = currentBoard.find((entry) => entry.userId === uid);
              const prior = priorBoard?.find((entry) => entry.userId === uid);
              deltas[period] = rankDelta(
                verifiedRank(prior?.position, prior?.score),
                verifiedRank(mine?.position, mine?.score),
              );
              if (period === kind) {
                liveBoardScore = mine?.score ?? 0;
                liveBoardPosition = verifiedRank(mine?.position, liveBoardScore);
                setLiveRank(liveBoardPosition);
                setLiveScore(liveBoardScore);
              }
            } catch {
              deltas[period] = rankDelta(null, null);
            }
          }),
        );
        setPeriodDeltas(deltas);
      } else {
        // Constância: honors pessoais nos cards; anel/trajetória no período selecionado.
        setPeriodDeltas(deltas);
        try {
          const board = await fetchCircleBoard(kind, selectedStart, 'todos');
          const mine = board.find((entry) => entry.userId === uid);
          liveBoardScore = mine?.score ?? 0;
          liveBoardPosition = verifiedRank(mine?.position, liveBoardScore);
          setLiveRank(liveBoardPosition);
          setLiveScore(liveBoardScore);
        } catch {
          setLiveRank(null);
          setLiveScore(0);
        }
      }

      const buckets = trajectoryBuckets(kind, selectedStart, today);
      const trajScope = tab === 'evolucao' ? scope : 'todos';
      try {
        const series = await fetchCircleTrajectory(kind, selectedStart, trajScope);
        const seriesMapped = series.map((row) => ({
          key: row.key,
          label: row.label,
          asOf: row.asOf,
          rank: row.rank,
          score: row.score,
        }));

        if (tab === 'constancia') {
          setConstancyUnits(
            buildConstancyUnits({
              kind,
              buckets,
              series: seriesMapped,
              today,
              joinedAt: participationSince,
              periodStartDay: selectedStart,
            }),
          );
          setSelectedUnit(null);
        }

        if (tab === 'evolucao') {
          const aligned = alignTrajectoryToAxis(buckets, seriesMapped, today);
          const lastLiveIndex = (() => {
            for (let index = aligned.length - 1; index >= 0; index -= 1) {
              if (aligned[index] && aligned[index]!.asOf <= today) {
                return index;
              }
            }
            return -1;
          })();
          const official = verifiedRank(liveBoardPosition, liveBoardScore);
          const synced =
            lastLiveIndex >= 0
              ? aligned.map((point, index) =>
                  index === lastLiveIndex ? syncTrajectoryLastPoint([point], official)[0]! : point,
                )
              : aligned;
          setPoints(synced);
          setBuilding(synced.every((point) => point.rank == null));
        }
      } catch {
        if (tab === 'constancia') {
          setConstancyUnits(
            buildConstancyUnits({
              kind,
              buckets,
              series: [],
              today,
              joinedAt: participationSince,
              periodStartDay: selectedStart,
            }),
          );
        }
        if (tab === 'evolucao') {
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
  }, [kind, scope, start, tab]);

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
  const historyKind = constancyHistoryKind(kind);
  const streakSource = history
    .filter((row) => row.kind === historyKind)
    .sort((left, right) => (left.start < right.start ? 1 : left.start > right.start ? -1 : 0));
  const streakNow = currentPodiumStreak(streakSource.map((row) => ({ position: row.position, score: row.score })));
  const streakBest = bestPodiumStreak(
    [...streakSource].reverse().map((row) => ({ position: row.position, score: row.score })),
  );
  const periodsOnPodium = totalPodiumWeeks(streakSource.map((row) => ({ position: row.position, score: row.score })));
  const constancyRate = constancyRateFromUnits(constancyUnits);
  const ringTone = constancyRingTone(constancyRate.percent);
  const evoDelta = intraPeriodEvolution(points, liveRank);
  const selected = constancyUnits.find((unit) => unit.key === selectedUnit) ?? null;
  const todayStart = periodStart(kind, todayKey());
  const atCurrent = start === todayStart;
  const showPeriodNav = tab === 'constancia' || tab === 'evolucao';
  const careerStart = earliestHonorStart(history);
  const tenure = circleTenureCopy(joinedAt, careerStart);

  const yearGrid = kind === 'ano' && tab === 'constancia';

  return (
    <AppScreen width="narrow" backgroundColor={page} backdrop={<CirclePlanet cinematic />}>
      {Platform.OS === 'web' ? createElement('style', { dangerouslySetInnerHTML: { __html: historyMotionCss } }) : null}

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
        {Platform.OS === 'web' ? (
          createElement(
            'div',
            { className: 'utime-hist-tab-on', style: { borderRadius: 999, minHeight: 26, padding: '0 10px', display: 'flex', alignItems: 'center' } },
            createElement('span', { style: { color: '#E8C88E', fontFamily: 'Barlow Semi Condensed, sans-serif', fontSize: 11, letterSpacing: 0.6 } }, 'PREMIUM'),
          )
        ) : (
          <View accessibilityLabel="Plano Premium" style={styles.premium}>
            <Text style={styles.premiumLabel}>PREMIUM</Text>
          </View>
        )}
      </View>

      <View style={styles.tabs}>
        {tabs.map((item) => {
          const selectedTab = item.id === tab;
          return (
            <Pressable
              key={item.id}
              accessibilityRole="button"
              accessibilityState={{ selected: selectedTab }}
              onPress={() => setTab(item.id)}
              style={[styles.tab, selectedTab && styles.tabOn]}>
              <Text style={[styles.tabLabel, selectedTab && styles.tabLabelOn]} numberOfLines={1}>
                {item.label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      <View style={styles.segments}>
        {periods.map((item) => {
          const selectedPeriod = item.id === kind;
          return (
            <Pressable
              key={item.id}
              accessibilityRole="button"
              accessibilityState={{ selected: selectedPeriod }}
              onPress={() => {
                setKind(item.id);
                setStart(periodStart(item.id, todayKey()));
              }}
              style={[styles.segment, selectedPeriod && styles.segmentOn]}>
              <Text style={[styles.segmentLabel, selectedPeriod && styles.segmentLabelOn]} numberOfLines={1}>
                {item.label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {showPeriodNav ? (
        <View style={styles.range}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Período anterior"
            onPress={() => setStart((current) => shiftPeriod(kind, current, -1))}
            style={styles.arrow}>
            <CircleMark name="chevronLeft" size={18} />
          </Pressable>
          <Text style={styles.rangeLabel}>{periodLabel(kind, start)}</Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Próximo período"
            accessibilityState={{ disabled: atCurrent }}
            disabled={atCurrent}
            onPress={() => {
              if (atCurrent) {
                return;
              }
              setStart((current) => shiftPeriod(kind, current, 1));
            }}
            style={styles.arrow}>
            <CircleMark name="chevron" size={18} color={atCurrent ? palette.faint : palette.champagne} />
          </Pressable>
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

      {loading ? <Text style={styles.notice}>Carregando histórico do ranking.</Text> : null}
      {notice ? (
        <View>
          <Text style={styles.notice}>{notice}</Text>
          <Pressable accessibilityRole="button" onPress={() => void load()} style={styles.retry}>
            <Text style={styles.retryLabel}>Tentar de novo</Text>
          </Pressable>
        </View>
      ) : null}

      {!loading && !notice && tab === 'podios' ? (
        <View style={styles.block}>
          <HistoryPodiumStage first={counts.first} second={counts.second} third={counts.third} reduced={reduced} />

          <View style={styles.resumoCard}>
            <Text style={styles.sectionEyebrow}>RESUMO DE PÓDIOS NO PERÍODO</Text>
            <View style={styles.resumoRow}>
              <View style={styles.resumoCol}>
                <HistoryMiniTrophy tone="gold" />
                <Text style={[styles.resumoLabel, { color: metal.gold }]}>1º LUGAR</Text>
                <Text style={[styles.resumoValue, { color: metal.goldHot }]}>{String(counts.first)}</Text>
              </View>
              <View style={styles.resumoDivider} />
              <View style={styles.resumoCol}>
                <HistoryMiniTrophy tone="silver" />
                <Text style={[styles.resumoLabel, { color: metal.silver }]}>2º LUGAR</Text>
                <Text style={[styles.resumoValue, { color: metal.silver }]}>{String(counts.second)}</Text>
              </View>
              <View style={styles.resumoDivider} />
              <View style={styles.resumoCol}>
                <HistoryMiniTrophy tone="bronze" />
                <Text style={[styles.resumoLabel, { color: metal.bronze }]}>3º LUGAR</Text>
                <Text style={[styles.resumoValue, { color: metal.bronze }]}>{String(counts.third)}</Text>
              </View>
            </View>
          </View>

          <View style={styles.totalCard}>
            <HistoryTotalTrophy />
            <View style={styles.totalCopy}>
              <Text style={styles.totalLabel}>TOTAL DE PÓDIOS</Text>
              <Text style={styles.totalValue}>{String(counts.total)}</Text>
            </View>
          </View>

          <Text style={styles.filterHint}>
            {`Totais de ${kind === 'semana' ? 'conquistas semanais' : kind === 'mes' ? 'conquistas mensais' : 'conquistas anuais'} já encerradas · ranking geral`}
          </Text>
          {liveRank != null && onPodium(liveRank, liveScore) ? (
            <Text style={styles.provisionalNote}>O período atual no pódio ainda é provisório e não entra no total.</Text>
          ) : null}
        </View>
      ) : null}

      {!loading && !notice && tab === 'constancia' ? (
        <View style={styles.block}>
          <View style={styles.constancyHero}>
            <ConstancyRing
              percent={constancyRate.percent}
              subtitle={
                constancyRate.percent == null
                  ? 'SEM HISTÓRICO'
                  : constancyRatePhrase(kind, constancyRate)
              }
              showSubtitle={false}
              size={148}
              tone={ringTone}
            />
            <View style={styles.constancyCopy}>
              <Text style={styles.constancyTitle}>SUA CONSTÂNCIA NO RANKING</Text>
              <View style={styles.constancyMeta}>
                <CircleMark name="trophy" size={14} color={metal.goldHot} />
                <Text style={styles.constancyMetaText}>
                  {constancyRate.percent == null
                    ? 'SEM HISTÓRICO'
                    : constancyRatePhrase(kind, constancyRate)}
                </Text>
              </View>
              {liveRank != null ? (
                <Text style={styles.constancyPosition}>{`Posição atual · ${ordinalPlace(liveRank)}`}</Text>
              ) : null}
            </View>
          </View>

          <View style={styles.seqCard}>
            <Text style={styles.sectionEyebrow}>SEQUÊNCIA NO PÓDIO</Text>
            <View style={[styles.seqRow, yearGrid && styles.seqGridYear]}>
              {constancyUnits.map((unit, index) => (
                <View key={unit.key} style={[styles.seqSlot, yearGrid && styles.seqSlotYear]}>
                  {index > 0 && !yearGrid ? (
                    <View
                      style={[
                        styles.seqLine,
                        {
                          backgroundColor:
                            unit.state === 'podium' && constancyUnits[index - 1]?.state === 'podium'
                              ? metal.up
                              : 'rgba(232,200,142,0.35)',
                        },
                      ]}
                    />
                  ) : null}
                  <SequenceDot
                    unit={unit}
                    selected={selectedUnit === unit.key}
                    onPress={() => {
                      if (unit.state === 'future' || unit.state === 'prejoin' || unit.state === 'unknown') {
                        if (unit.state === 'unknown' || unit.state === 'prejoin') {
                          setSelectedUnit(unit.key);
                        }
                        return;
                      }
                      setSelectedUnit(unit.key);
                    }}
                  />
                </View>
              ))}
            </View>
            <Text style={styles.seqCaption}>{constancySequenceCaption(kind)}</Text>
            {selected ? <Text style={styles.seqSummary}>{constancyUnitSummary(selected)}</Text> : null}
          </View>

          <View style={styles.statGrid}>
            <View style={styles.statCard}>
              <CircleMark name="calendar" size={16} color={metal.gold} />
              <Text style={styles.statLabel}>SEQUÊNCIA ATUAL</Text>
              <Text style={styles.statValue}>{streakSource.length > 0 ? careerStreakUnitWord(historyKind, streakNow) : '—'}</Text>
            </View>
            <View style={styles.statCard}>
              <CircleMark name="trophy" size={16} color={metal.goldHot} />
              <Text style={styles.statLabel}>MELHOR SEQUÊNCIA</Text>
              <Text style={styles.statValue}>{streakSource.length > 0 ? careerStreakUnitWord(historyKind, streakBest) : '—'}</Text>
            </View>
            <View style={styles.statCard}>
              <CircleMark name="clock" size={16} color={metal.gold} />
              <Text style={styles.statLabel}>TEMPO NO PÓDIO</Text>
              <Text style={styles.statValue}>{streakSource.length > 0 ? careerStreakUnitWord(historyKind, periodsOnPodium) : '—'}</Text>
            </View>
          </View>
          <Text style={styles.statCaption}>
            {kind === 'ano'
              ? 'Sequência e tempo no pódio: meses acumulados em toda a participação'
              : 'Sequência e tempo no pódio: semanas acumuladas em toda a participação'}
          </Text>

          <InfoCard
            title="O QUE É CONSTÂNCIA?"
            body="É a regularidade com que você fecha períodos no pódio (1º–3º com pontuação). Não mede conclusão de hábitos — só presença competitiva em períodos elegíveis já encerrados."
          />
          {tenure.primary ? <Text style={styles.filterHint}>{tenure.primary}</Text> : null}
          {tenure.detail ? <Text style={styles.filterHint}>{tenure.detail}</Text> : null}
          <Text style={styles.filterHint}>{`Taxa do período · ${periodLabel(kind, start)}`}</Text>
        </View>
      ) : null}

      {!loading && !notice && tab === 'evolucao' ? (
        <View style={styles.block}>
          <View style={styles.evoHead}>
            <View style={styles.evoRank}>
              <Text style={styles.mineEyebrow}>SUA POSIÇÃO ATUAL</Text>
              <Text style={styles.evoRankValue}>{liveRank != null ? ordinalPlace(liveRank) : '—'}</Text>
            </View>
            <View style={styles.evoDivider} />
            <View style={styles.evoDelta}>
              <Text style={styles.mineEyebrow}>{evolutionPeriodTitle(kind)}</Text>
              <Text
                style={[
                  styles.evoDeltaValue,
                  {
                    color:
                      evoDelta.kind === 'up' ? metal.up : evoDelta.kind === 'down' ? metal.down : palette.textChampagne,
                  },
                ]}>
                {comparativeDeltaLabel(evoDelta)}
              </Text>
              <Text style={styles.evoDeltaHint}>{evolutionStoryHint(evoDelta)}</Text>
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
            <CircleTrajectoryChart points={points} building={building} period={kind} fillArea />
          </View>

          <Text style={styles.deltaSectionLabel}>VS PERÍODO ANTERIOR ENCERRADO</Text>
          <View style={styles.deltaCards}>
            {periods.map((item) => {
              const delta = periodDeltas[item.id];
              const tone =
                delta.kind === 'up' ? metal.up : delta.kind === 'down' ? metal.down : delta.kind === 'same' ? '#A8A29A' : palette.textChampagne;
              return (
                <View key={item.id} style={styles.deltaCard}>
                  <Text style={styles.deltaCardTitle}>{item.label}</Text>
                  <Text style={[styles.deltaCardValue, { color: tone }]}>{comparativeDeltaLabel(delta)}</Text>
                  <Text style={styles.deltaCardHint}>{comparativeDeltaHint(delta)}</Text>
                </View>
              );
            })}
          </View>

          <InfoCard
            title="O QUE É EVOLUÇÃO?"
            body="Mostra como sua posição no ranking muda ao longo do período. Menor número é melhor: subir de 4º para 1º conta como +3 posições. Comparativos usam o período anterior já fechado."
          />
          <Text style={styles.filterHint}>{`${periodLabel(kind, start)} · ${scope === 'amigos' ? 'AMIGOS' : 'TODOS'}`}</Text>
        </View>
      ) : null}

      <View style={styles.bottomPad} />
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
  title: {
    color: palette.text,
    fontFamily: fonts.display,
    fontSize: 28,
    lineHeight: 32,
    letterSpacing: 1.2,
    textAlign: 'center',
    textShadowColor: 'rgba(232,200,142,0.35)',
    textShadowRadius: 12,
  },
  subtitle: { marginTop: 4, color: palette.textChampagne, fontFamily: fonts.display, fontSize: 11, letterSpacing: 1.1, textAlign: 'center' },
  range: { marginTop: 12, flexDirection: 'row', alignItems: 'center', gap: 8 },
  arrow: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
  rangeLabel: {
    flex: 1,
    color: palette.textChampagne,
    fontFamily: fonts.display,
    fontSize: 13,
    letterSpacing: 0.8,
    textAlign: 'center',
  },
  tabs: { marginTop: 16, flexDirection: 'row', gap: 8 },
  tab: {
    flex: 1,
    minHeight: 38,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(164,161,154,0.34)',
    backgroundColor: 'rgba(6,6,8,0.88)',
    paddingHorizontal: 6,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  tabOn: {
    borderColor: palette.champagne,
    backgroundColor: '#16130F',
  },
  tabLabel: {
    color: palette.muted,
    fontFamily: fonts.display,
    fontSize: 11,
    letterSpacing: 0.8,
    textAlign: 'center',
    includeFontPadding: false,
  },
  tabLabelOn: { color: palette.textChampagne },
  segments: {
    marginTop: 12,
    flexDirection: 'row',
    gap: 8,
  },
  segment: {
    flex: 1,
    minHeight: 36,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: 'rgba(164,161,154,0.34)',
    backgroundColor: 'rgba(6,6,8,0.88)',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  segmentOn: {
    borderColor: palette.champagne,
    backgroundColor: '#16130F',
  },
  segmentLabel: {
    color: palette.muted,
    fontFamily: fonts.display,
    fontSize: 12,
    letterSpacing: 1,
    textAlign: 'center',
    includeFontPadding: false,
  },
  segmentLabelOn: { color: palette.textChampagne },
  scopeRow: { marginTop: 10, flexDirection: 'row', gap: 8 },
  scopeChip: {
    flex: 1,
    minHeight: 34,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: 'rgba(164,161,154,0.34)',
    backgroundColor: 'rgba(6,6,8,0.88)',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  scopeChipOn: {
    borderColor: palette.champagne,
    backgroundColor: '#16130F',
  },
  scopeLabel: { color: palette.muted, fontFamily: fonts.display, fontSize: 12, letterSpacing: 0.8 },
  scopeLabelOn: { color: palette.textChampagne },
  notice: { marginTop: 14, color: palette.muted, fontFamily: fonts.text, fontSize: 13, lineHeight: 18 },
  retry: { alignSelf: 'flex-start', minHeight: 36, justifyContent: 'center' },
  retryLabel: { color: palette.textChampagne, fontFamily: fonts.text, fontSize: 13 },
  block: { marginTop: 16, gap: 14 },
  filterHint: { color: '#C4BEB6', fontFamily: fonts.text, fontSize: 11, lineHeight: 15 },
  provisionalNote: { color: '#C4BEB6', fontFamily: fonts.text, fontSize: 11, lineHeight: 15 },
  sectionEyebrow: {
    color: '#C4BEB6',
    fontFamily: fonts.display,
    fontSize: 11,
    letterSpacing: 1,
    textAlign: 'center',
  },
  resumoCard: {
    borderRadius: 16,
    borderWidth: 1,
    borderColor: palette.lineStrong,
    backgroundColor: 'rgba(10,10,12,0.92)',
    paddingTop: 12,
    paddingBottom: 4,
    gap: 10,
    boxShadow: '0 0 18px rgba(232,200,142,0.14)',
  },
  resumoRow: {
    flexDirection: 'row',
    alignItems: 'stretch',
    paddingVertical: 12,
    paddingHorizontal: 4,
  },
  resumoCol: { flex: 1, alignItems: 'center', gap: 6 },
  resumoDivider: {
    width: StyleSheet.hairlineWidth,
    alignSelf: 'stretch',
    backgroundColor: 'rgba(232,200,142,0.28)',
    marginVertical: 4,
  },
  resumoValue: { fontFamily: fonts.display, fontSize: 28, lineHeight: 32 },
  resumoLabel: { fontFamily: fonts.display, fontSize: 10, letterSpacing: 0.7 },
  totalCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(240,215,140,0.55)',
    backgroundColor: 'rgba(10, 10, 12, 0.94)',
    paddingHorizontal: 16,
    paddingVertical: 16,
    boxShadow: '0 0 22px rgba(232,200,142,0.28)',
  },
  totalCopy: { flex: 1 },
  totalLabel: { color: palette.muted, fontFamily: fonts.display, fontSize: 11, letterSpacing: 0.8 },
  totalValue: {
    color: palette.textChampagne,
    fontFamily: fonts.display,
    fontSize: 36,
    lineHeight: 40,
    textShadowColor: 'rgba(240,215,140,0.4)',
    textShadowRadius: 10,
  },
  constancyHero: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: palette.lineStrong,
    backgroundColor: 'rgba(10,10,12,0.92)',
    paddingVertical: 14,
    paddingHorizontal: 12,
    gap: 14,
    boxShadow: '0 0 20px rgba(232,200,142,0.18)',
    overflow: 'visible',
  },
  constancyCopy: { flex: 1, gap: 8, paddingRight: 4 },
  constancyTitle: {
    color: palette.text,
    fontFamily: fonts.display,
    fontSize: 15,
    letterSpacing: 0.9,
    lineHeight: 20,
  },
  constancyMeta: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  constancyMetaText: {
    flex: 1,
    color: palette.textChampagne,
    fontFamily: fonts.text,
    fontSize: 13,
    lineHeight: 18,
  },
  constancyPosition: {
    color: '#A8A29A',
    fontFamily: fonts.text,
    fontSize: 11,
    lineHeight: 15,
  },
  seqCard: {
    borderRadius: 16,
    borderWidth: 1,
    borderColor: palette.lineStrong,
    backgroundColor: 'rgba(10,10,12,0.9)',
    paddingVertical: 14,
    paddingHorizontal: 10,
    gap: 10,
  },
  seqRow: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 2 },
  seqGridYear: { flexWrap: 'wrap', rowGap: 12 },
  seqSlot: { flex: 1, position: 'relative', alignItems: 'center' },
  seqSlotYear: { flexBasis: '16%', flexGrow: 0, flexShrink: 0, maxWidth: '16.6%' },
  seqLine: {
    position: 'absolute',
    left: -12,
    top: 15,
    width: 24,
    height: 2,
    borderRadius: 2,
  },
  seqItem: { alignItems: 'center', gap: 6, minWidth: 36 },
  seqDot: {
    width: 32,
    height: 32,
    borderRadius: 999,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  seqDotSelected: { boxShadow: '0 0 12px rgba(232,200,142,0.45)' },
  seqDotProvisional: { boxShadow: '0 0 14px rgba(240,215,140,0.55)' },
  seqX: { color: '#050505', fontFamily: fonts.display, fontSize: 14, lineHeight: 16 },
  seqLabel: { color: '#C4BEB6', fontFamily: fonts.display, fontSize: 10, letterSpacing: 0.4 },
  seqLabelOn: { color: metal.goldHot },
  seqCaption: {
    color: '#A8A29A',
    fontFamily: fonts.text,
    fontSize: 11,
    textAlign: 'center',
  },
  seqSummary: {
    color: palette.textChampagne,
    fontFamily: fonts.text,
    fontSize: 12,
    textAlign: 'center',
  },
  statGrid: { flexDirection: 'row', gap: 8 },
  statCard: {
    flex: 1,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: palette.lineStrong,
    backgroundColor: '#09090B',
    paddingVertical: 14,
    paddingHorizontal: 6,
    alignItems: 'center',
    gap: 6,
    boxShadow: '0 0 12px rgba(232,200,142,0.12)',
  },
  statValue: { color: palette.textChampagne, fontFamily: fonts.display, fontSize: 15, lineHeight: 18, textAlign: 'center' },
  statLabel: { color: palette.muted, fontFamily: fonts.display, fontSize: 9, letterSpacing: 0.6, textAlign: 'center' },
  statCaption: {
    color: '#A8A29A',
    fontFamily: fonts.text,
    fontSize: 11,
    lineHeight: 15,
    textAlign: 'center',
  },
  infoCard: {
    borderRadius: 16,
    borderWidth: 1,
    borderColor: palette.line,
    backgroundColor: 'rgba(10,10,12,0.88)',
    padding: 14,
    gap: 8,
  },
  infoHead: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  infoTitle: { flex: 1, color: palette.textChampagne, fontFamily: fonts.display, fontSize: 12, letterSpacing: 0.8 },
  infoToggle: { color: palette.champagne, fontFamily: fonts.display, fontSize: 18, lineHeight: 20 },
  infoBody: { color: '#C4BEB6', fontFamily: fonts.text, fontSize: 12, lineHeight: 18 },
  evoHead: {
    flexDirection: 'row',
    alignItems: 'stretch',
    gap: 0,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: palette.lineStrong,
    backgroundColor: 'rgba(10, 10, 12, 0.9)',
    paddingVertical: 14,
    paddingHorizontal: 4,
  },
  evoRank: { flex: 1, paddingHorizontal: 12 },
  evoDivider: {
    width: StyleSheet.hairlineWidth,
    alignSelf: 'stretch',
    backgroundColor: 'rgba(232,200,142,0.3)',
    marginVertical: 2,
  },
  evoRankValue: { marginTop: 4, color: palette.textChampagne, fontFamily: fonts.display, fontSize: 36, lineHeight: 40 },
  evoDelta: { flex: 1.2, alignItems: 'flex-start', paddingHorizontal: 12 },
  evoDeltaValue: { marginTop: 4, fontFamily: fonts.display, fontSize: 15, letterSpacing: 0.4 },
  evoDeltaHint: { marginTop: 4, color: '#C4BEB6', fontFamily: fonts.text, fontSize: 11, lineHeight: 15 },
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
    backgroundColor: 'rgba(4, 4, 6, 0.94)',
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
  deltaSectionLabel: {
    color: '#C4BEB6',
    fontFamily: fonts.display,
    fontSize: 10,
    letterSpacing: 0.8,
    textAlign: 'center',
  },
  deltaCards: { flexDirection: 'row', gap: 8 },
  deltaCard: {
    flex: 1,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: palette.lineStrong,
    backgroundColor: '#09090B',
    paddingVertical: 12,
    paddingHorizontal: 6,
    alignItems: 'center',
    gap: 6,
  },
  deltaCardTitle: { color: palette.muted, fontFamily: fonts.display, fontSize: 10, letterSpacing: 0.8 },
  deltaCardValue: { fontFamily: fonts.display, fontSize: 12, textAlign: 'center', lineHeight: 15 },
  deltaCardHint: { color: '#A8A29A', fontFamily: fonts.text, fontSize: 10, textAlign: 'center', lineHeight: 13 },
  bottomPad: { height: 88 },
});
