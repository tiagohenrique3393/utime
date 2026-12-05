import { Redirect } from 'expo-router';
import { createElement, useMemo, useState } from 'react';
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
import { fonts } from '@/constants/theme';
import type { CirclePeriod } from '@/lib/circle';
import {
  buildConstancyUnits,
  comparativeDeltaHint,
  comparativeDeltaLabel,
  constancyRateFromUnits,
  constancyRatePhrase,
  constancyRingTone,
  constancySequenceCaption,
  constancyUnitSummary,
  careerStreakUnitWord,
  constancyHistoryKind,
  evolutionPeriodTitle,
  evolutionStoryHint,
  intraPeriodEvolution,
  placeCounts,
  rankDelta,
  trajectoryBuckets,
  type ConstancyUnit,
  type TrajectoryPoint,
} from '@/lib/circle-trajectory';
import { areDevPreviewsAllowed } from '@/lib/dev-preview';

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

function queryParam(name: string) {
  if (typeof window === 'undefined') {
    return null;
  }
  return new URLSearchParams(window.location.search).get(name);
}

function fixtureHonors(kind: CirclePeriod) {
  if (kind === 'semana') {
    return [
      { position: 1, score: 40 },
      { position: 1, score: 38 },
      { position: 1, score: 42 },
      { position: 1, score: 35 },
      { position: 1, score: 44 },
      { position: 1, score: 41 },
      { position: 1, score: 39 },
      { position: 1, score: 43 },
    ];
  }
  if (kind === 'mes') {
    return [
      { position: 1, score: 120 },
      { position: 2, score: 100 },
      { position: 1, score: 130 },
    ];
  }
  return [
    { position: 1, score: 500 },
    { position: 3, score: 400 },
  ];
}

function fixtureTrajectory(kind: CirclePeriod, today: string, evo: 'up' | 'down' | 'neutral' = 'up'): TrajectoryPoint[] {
  const start = kind === 'semana' ? '2026-11-23' : kind === 'mes' ? '2026-11-01' : '2026-01-01';
  const buckets = trajectoryBuckets(kind, start, today);
  if (kind === 'semana') {
    const ranks =
      evo === 'down' ? [1, 1, 2, 2, 3, 4, null] : evo === 'neutral' ? [2, 2, 2, 2, 2, 2, null] : [4, 3, 3, 2, 2, 1, null];
    return buckets.map((bucket, index) => ({
      key: bucket.key,
      label: bucket.label,
      asOf: bucket.asOf,
      rank: ranks[index] ?? null,
    }));
  }
  if (kind === 'mes') {
    const ranks = evo === 'down' ? [1, 1, 3, null] : evo === 'neutral' ? [2, 2, 2, null] : [2, 1, 1, null];
    return buckets.map((bucket, index) => ({
      key: bucket.key,
      label: bucket.label,
      asOf: bucket.asOf,
      rank: ranks[index] ?? null,
    }));
  }
  const ranks =
    evo === 'down'
      ? [1, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, null]
      : evo === 'neutral'
        ? [2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, null]
        : [3, 2, 2, 1, 1, 1, 2, 1, 1, 1, 1, null];
  return buckets.map((bucket, index) => ({
    key: bucket.key,
    label: bucket.label,
    asOf: bucket.asOf,
    rank: ranks[index] ?? null,
  }));
}

function fixtureConstancy(kind: CirclePeriod, scenario: string, today: string): ConstancyUnit[] {
  const start = kind === 'semana' ? '2026-11-23' : kind === 'mes' ? '2026-11-01' : '2026-01-01';
  const buckets = trajectoryBuckets(kind, start, today);
  if (scenario === 'mix') {
    // Simulado: check / X / empty / provisional — rótulo na UI.
    const series =
      kind === 'semana'
        ? [
            { key: buckets[0]!.key, label: 'SEG', asOf: buckets[0]!.asOf, rank: 1, score: 20 },
            { key: buckets[1]!.key, label: 'TER', asOf: buckets[1]!.asOf, rank: 5, score: 10 },
            { key: buckets[2]!.key, label: 'QUA', asOf: buckets[2]!.asOf, rank: 2, score: 15 },
            { key: buckets[3]!.key, label: 'QUI', asOf: buckets[3]!.asOf, rank: 4, score: 8 },
          ]
        : kind === 'mes'
          ? [
              { key: buckets[0]!.key, label: 'SEM 1', asOf: buckets[0]!.asOf, rank: 1, score: 40 },
              { key: buckets[1]!.key, label: 'SEM 2', asOf: buckets[1]!.asOf, rank: 6, score: 12 },
              { key: buckets[2]!.key, label: 'SEM 3', asOf: '2026-11-21', rank: 2, score: 30 },
            ]
          : [
              { key: buckets[0]!.key, label: 'JAN', asOf: buckets[0]!.asOf, rank: 1, score: 40 },
              { key: buckets[1]!.key, label: 'FEV', asOf: buckets[1]!.asOf, rank: 8, score: 10 },
              { key: buckets[9]!.key, label: 'OUT', asOf: buckets[9]!.asOf, rank: 1, score: 50 },
              { key: buckets[10]!.key, label: 'NOV', asOf: buckets[10]!.asOf, rank: 1, score: 55 },
            ];
    return buildConstancyUnits({
      kind,
      buckets,
      series,
      today,
      joinedAt: kind === 'ano' ? '2026-03-01' : '2026-01-01',
      periodStartDay: start,
    });
  }
  // 100% closed podium (conceito)
  const series = buckets
    .filter((bucket) => bucket.asOf < today)
    .map((bucket) => ({
      key: bucket.key,
      label: bucket.label,
      asOf: bucket.asOf,
      rank: 1,
      score: 40,
    }));
  return buildConstancyUnits({
    kind,
    buckets,
    series,
    today,
    joinedAt: '2025-01-01',
    periodStartDay: start,
  });
}

/**
 * Harness visual (QA) — histórico PÓDIOS / CONSTÂNCIA / EVOLUÇÃO sem auth.
 * Query: ?tab=podios|constancia|evolucao&period=semana|mes|ano&scope=todos|amigos&scenario=mix&evo=up|down|neutral
 * Dados rotulados como simulados quando scenario=mix. Bloqueado em produção.
 */
function CircleHistoryPreviewDev() {
  const initialTab = (queryParam('tab') as HistoryTab | null) ?? 'podios';
  const initialPeriod = (queryParam('period') as CirclePeriod | null) ?? 'semana';
  const initialScope = queryParam('scope') === 'amigos' ? 'amigos' : 'todos';
  const scenario = queryParam('scenario') === 'mix' ? 'mix' : 'full';
  const evoParam = queryParam('evo');
  const evoScenario = evoParam === 'down' || evoParam === 'neutral' ? evoParam : 'up';
  const today = '2026-11-26';

  const [tab, setTab] = useState<HistoryTab>(initialTab);
  const [kind, setKind] = useState<CirclePeriod>(initialPeriod);
  const [scope, setScope] = useState<'todos' | 'amigos'>(initialScope);
  const [selectedUnit, setSelectedUnit] = useState<string | null>(null);

  const counts = useMemo(() => placeCounts(fixtureHonors(kind)), [kind]);
  const points = useMemo(() => fixtureTrajectory(kind, today, evoScenario), [kind, evoScenario]);
  const units = useMemo(() => fixtureConstancy(kind, scenario, today), [kind, scenario]);
  const rate = constancyRateFromUnits(units);
  const ringTone = constancyRingTone(rate.percent);
  const streakHonorKind = constancyHistoryKind(kind);
  const liveRank = evoScenario === 'down' ? 4 : evoScenario === 'neutral' ? 2 : 1;
  const evoDelta = intraPeriodEvolution(points, liveRank);
  const deltas = {
    semana: evoScenario === 'down' ? rankDelta(1, 3) : evoScenario === 'neutral' ? rankDelta(2, 2) : rankDelta(3, 1),
    mes: evoScenario === 'down' ? rankDelta(1, 2) : rankDelta(1, 1),
    ano: evoScenario === 'neutral' ? rankDelta(3, 3) : evoScenario === 'down' ? rankDelta(1, 4) : rankDelta(1, 3),
  };
  const selected = units.find((unit) => unit.key === selectedUnit) ?? null;

  return (
    <AppScreen width="narrow" backgroundColor={page} backdrop={<CirclePlanet cinematic />}>
      {Platform.OS === 'web' ? createElement('style', { dangerouslySetInnerHTML: { __html: historyMotionCss } }) : null}
      <View style={styles.banner}>
        <Text style={styles.bannerText}>
          {scenario === 'mix' ? 'PREVIEW · DADOS SIMULADOS (mix check/X/vazio)' : 'PREVIEW · FIXTURES QA'}
        </Text>
      </View>

      <View style={styles.head}>
        <View style={styles.back} />
        <View style={styles.headCopy}>
          <Text style={styles.title}>{tab === 'podios' ? 'PÓDIOS' : tab === 'constancia' ? 'CONSTÂNCIA' : 'EVOLUÇÃO'}</Text>
          <Text style={styles.subtitle}>RANKING DE HÁBITOS</Text>
        </View>
        <View style={styles.premium}>
          <Text style={styles.premiumLabel}>PREMIUM</Text>
        </View>
      </View>

      <View style={styles.tabs}>
        {(
          [
            ['podios', 'PÓDIOS'],
            ['constancia', 'CONSTÂNCIA'],
            ['evolucao', 'EVOLUÇÃO'],
          ] as const
        ).map(([id, label]) => (
          <Pressable key={id} onPress={() => setTab(id)} style={[styles.tab, tab === id && styles.tabOn]}>
            <Text style={[styles.tabLabel, tab === id && styles.tabLabelOn]}>{label}</Text>
          </Pressable>
        ))}
      </View>

      <View style={styles.segments}>
        {(
          [
            ['semana', 'SEMANA'],
            ['mes', 'MÊS'],
            ['ano', 'ANO'],
          ] as const
        ).map(([id, label]) => (
          <Pressable key={id} onPress={() => setKind(id)} style={[styles.segment, kind === id && styles.segmentOn]}>
            <Text style={[styles.segmentLabel, kind === id && styles.segmentLabelOn]}>{label}</Text>
          </Pressable>
        ))}
      </View>

      {tab === 'evolucao' ? (
        <View style={styles.scopeRow}>
          <Pressable onPress={() => setScope('todos')} style={[styles.scopeChip, scope === 'todos' && styles.scopeChipOn]}>
            <Text style={[styles.scopeLabel, scope === 'todos' && styles.scopeLabelOn]}>TODOS</Text>
          </Pressable>
          <Pressable onPress={() => setScope('amigos')} style={[styles.scopeChip, scope === 'amigos' && styles.scopeChipOn]}>
            <Text style={[styles.scopeLabel, scope === 'amigos' && styles.scopeLabelOn]}>AMIGOS</Text>
          </Pressable>
        </View>
      ) : null}

      {tab === 'podios' ? (
        <View style={styles.block}>
          <HistoryPodiumStage first={counts.first} second={counts.second} third={counts.third} reduced={false} />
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
            <View style={{ flex: 1 }}>
              <Text style={styles.totalLabel}>TOTAL DE PÓDIOS</Text>
              <Text style={styles.totalValue}>{String(counts.total)}</Text>
            </View>
          </View>
        </View>
      ) : null}

      {tab === 'constancia' ? (
        <View style={styles.block}>
          <View style={styles.constancyHero}>
            <ConstancyRing
              percent={rate.percent}
              subtitle={rate.percent == null ? 'SEM HISTÓRICO' : constancyRatePhrase(kind, rate)}
              showSubtitle={false}
              size={148}
              tone={ringTone}
            />
            <View style={styles.constancyCopy}>
              <Text style={styles.constancyTitle}>SUA CONSTÂNCIA NO RANKING</Text>
              <View style={styles.constancyMeta}>
                <CircleMark name="trophy" size={14} color={metal.goldHot} />
                <Text style={styles.constancyMetaText}>
                  {rate.percent == null ? 'SEM HISTÓRICO' : constancyRatePhrase(kind, rate)}
                </Text>
              </View>
            </View>
          </View>
          <View style={styles.seqCard}>
            <Text style={styles.sectionEyebrow}>SEQUÊNCIA NO PÓDIO</Text>
            <View style={[styles.seqRow, kind === 'ano' && styles.seqGridYear]}>
              {units.map((unit) => (
                <Pressable
                  key={unit.key}
                  onPress={() => setSelectedUnit(unit.key)}
                  style={[styles.seqItem, kind === 'ano' && styles.seqSlotYear]}>
                  <View
                    style={[
                      styles.seqDot,
                      {
                        borderColor:
                          unit.state === 'podium'
                            ? metal.up
                            : unit.state === 'miss'
                              ? metal.down
                              : unit.state === 'provisional'
                                ? metal.goldHot
                                : 'rgba(164,161,154,0.45)',
                        backgroundColor:
                          unit.state === 'podium' || unit.state === 'miss' || unit.state === 'provisional'
                            ? unit.state === 'podium'
                              ? metal.up
                              : unit.state === 'miss'
                                ? metal.down
                                : metal.goldHot
                            : 'transparent',
                      },
                    ]}>
                    {unit.state === 'podium' ? <Text style={styles.seqGlyph}>✓</Text> : null}
                    {unit.state === 'miss' ? <Text style={styles.seqGlyph}>✕</Text> : null}
                  </View>
                  <Text style={styles.seqLabel}>{unit.label}</Text>
                </Pressable>
              ))}
            </View>
            <Text style={styles.seqCaption}>{constancySequenceCaption(kind)}</Text>
            {selected ? <Text style={styles.seqSummary}>{constancyUnitSummary(selected)}</Text> : null}
          </View>
          <View style={styles.statGrid}>
            <View style={styles.statCard}>
              <CircleMark name="calendar" size={16} color={metal.gold} />
              <Text style={styles.statLabel}>SEQUÊNCIA ATUAL</Text>
              <Text style={styles.statValue}>{careerStreakUnitWord(streakHonorKind, 4)}</Text>
            </View>
            <View style={styles.statCard}>
              <CircleMark name="trophy" size={16} color={metal.goldHot} />
              <Text style={styles.statLabel}>MELHOR SEQUÊNCIA</Text>
              <Text style={styles.statValue}>{careerStreakUnitWord(streakHonorKind, 8)}</Text>
            </View>
            <View style={styles.statCard}>
              <CircleMark name="clock" size={16} color={metal.gold} />
              <Text style={styles.statLabel}>TEMPO NO PÓDIO</Text>
              <Text style={styles.statValue}>{careerStreakUnitWord(streakHonorKind, 8)}</Text>
            </View>
          </View>
          <View style={styles.infoCard}>
            <Text style={styles.infoTitle}>O QUE É CONSTÂNCIA?</Text>
            <Text style={styles.infoBody}>Regularidade no pódio competitivo — não é constância de hábitos.</Text>
          </View>
        </View>
      ) : null}

      {tab === 'evolucao' ? (
        <View style={styles.block}>
          <View style={styles.evoHead}>
            <View style={{ flex: 1, paddingHorizontal: 12 }}>
              <Text style={styles.mineEyebrow}>SUA POSIÇÃO ATUAL</Text>
              <Text style={styles.evoRankValue}>{`${liveRank}º`}</Text>
            </View>
            <View style={styles.evoDivider} />
            <View style={{ flex: 1.2, paddingHorizontal: 12 }}>
              <Text style={styles.mineEyebrow}>{evolutionPeriodTitle(kind)}</Text>
              <Text
                style={[
                  styles.evoDeltaValue,
                  {
                    color:
                      evoDelta.kind === 'up'
                        ? metal.up
                        : evoDelta.kind === 'down'
                          ? metal.down
                          : metal.goldHot,
                  },
                ]}>
                {comparativeDeltaLabel(evoDelta)}
              </Text>
              <Text style={styles.evoDeltaHint}>{evolutionStoryHint(evoDelta)}</Text>
              <Text style={styles.evoDeltaHint}>Variação dentro deste período (não é o comparativo abaixo).</Text>
            </View>
          </View>
          <View style={styles.chartCard}>
            <Text style={styles.chartTitle}>SUA TRAJETÓRIA NO RANKING</Text>
            <CircleTrajectoryChart points={points} period={kind} fillArea />
          </View>
          <Text style={styles.deltaSectionLabel}>COMPARATIVO COM O PERÍODO ANTERIOR ENCERRADO</Text>
          <View style={styles.deltaCards}>
            {(
              [
                ['semana', deltas.semana],
                ['mes', deltas.mes],
                ['ano', deltas.ano],
              ] as const
            ).map(([id, delta]) => (
              <View key={id} style={styles.deltaCard}>
                <Text style={styles.deltaCardTitle}>{id === 'semana' ? 'SEMANA' : id === 'mes' ? 'MÊS' : 'ANO'}</Text>
                <Text
                  style={[
                    styles.deltaCardValue,
                    {
                      color: delta.kind === 'up' ? metal.up : delta.kind === 'down' ? metal.down : metal.goldHot,
                    },
                  ]}>
                  {comparativeDeltaLabel(delta)}
                </Text>
                <Text style={styles.deltaCardHint}>{comparativeDeltaHint(delta)}</Text>
              </View>
            ))}
          </View>
          <View style={styles.infoCard}>
            <Text style={styles.infoTitle}>O QUE É EVOLUÇÃO?</Text>
            <Text style={styles.infoBody}>Como sua posição muda no ranking. Menor número = melhor.</Text>
          </View>
        </View>
      ) : null}

      <View style={styles.bottomPad} />
    </AppScreen>
  );
}

export default function CircleHistoryPreview() {
  if (!areDevPreviewsAllowed()) {
    return <Redirect href="/" />;
  }
  return <CircleHistoryPreviewDev />;
}

const styles = StyleSheet.create({
  banner: {
    alignSelf: 'center',
    borderRadius: 999,
    borderWidth: 1,
    borderColor: 'rgba(232,200,142,0.45)',
    paddingHorizontal: 12,
    paddingVertical: 4,
    marginBottom: 8,
  },
  bannerText: { color: metal.goldHot, fontFamily: fonts.display, fontSize: 10, letterSpacing: 0.6 },
  head: { flexDirection: 'row', alignItems: 'flex-start' },
  back: { width: 36, height: 36 },
  headCopy: { flex: 1, alignItems: 'center' },
  title: { color: palette.text, fontFamily: fonts.display, fontSize: 28, letterSpacing: 1.2 },
  subtitle: { marginTop: 4, color: palette.textChampagne, fontFamily: fonts.display, fontSize: 11, letterSpacing: 1.1 },
  premium: {
    minHeight: 26,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: palette.champagne,
    paddingHorizontal: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  premiumLabel: { color: palette.textChampagne, fontFamily: fonts.display, fontSize: 11, letterSpacing: 0.6 },
  tabs: { marginTop: 14, flexDirection: 'row', gap: 8 },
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
  tabOn: { borderColor: palette.champagne, backgroundColor: '#16130F' },
  tabLabel: { color: palette.muted, fontFamily: fonts.display, fontSize: 11, letterSpacing: 0.8, textAlign: 'center' },
  tabLabelOn: { color: palette.textChampagne },
  segments: { marginTop: 12, flexDirection: 'row', gap: 8 },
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
  segmentOn: { borderColor: palette.champagne, backgroundColor: '#16130F' },
  segmentLabel: { color: palette.muted, fontFamily: fonts.display, fontSize: 13, letterSpacing: 1 },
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
  scopeChipOn: { borderColor: palette.champagne, backgroundColor: '#16130F' },
  scopeLabel: { color: palette.muted, fontFamily: fonts.display, fontSize: 12 },
  scopeLabelOn: { color: palette.textChampagne },
  block: { marginTop: 14, gap: 12 },
  sectionEyebrow: { color: '#C4BEB6', fontFamily: fonts.display, fontSize: 11, letterSpacing: 1, textAlign: 'center' },
  resumoCard: {
    borderRadius: 16,
    borderWidth: 1,
    borderColor: palette.lineStrong,
    backgroundColor: 'rgba(10,10,12,0.92)',
    paddingTop: 12,
    paddingBottom: 4,
    gap: 10,
  },
  resumoRow: { flexDirection: 'row', alignItems: 'stretch', paddingVertical: 12, paddingHorizontal: 4 },
  resumoCol: { flex: 1, alignItems: 'center', gap: 6 },
  resumoDivider: { width: StyleSheet.hairlineWidth, alignSelf: 'stretch', backgroundColor: 'rgba(232,200,142,0.28)', marginVertical: 4 },
  resumoValue: { fontFamily: fonts.display, fontSize: 28 },
  resumoLabel: { fontFamily: fonts.display, fontSize: 10, letterSpacing: 0.7 },
  totalCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(240,215,140,0.55)',
    padding: 16,
    backgroundColor: 'rgba(10,10,12,0.94)',
    boxShadow: '0 0 22px rgba(232,200,142,0.28)',
  },
  totalLabel: { color: palette.muted, fontFamily: fonts.display, fontSize: 11, letterSpacing: 0.8 },
  totalValue: { color: palette.textChampagne, fontFamily: fonts.display, fontSize: 36 },
  constancyHero: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: palette.lineStrong,
    paddingVertical: 14,
    paddingHorizontal: 12,
    backgroundColor: 'rgba(10,10,12,0.92)',
    gap: 14,
    overflow: 'visible',
  },
  constancyCopy: { flex: 1, gap: 8 },
  constancyTitle: { color: palette.text, fontFamily: fonts.display, fontSize: 15, letterSpacing: 0.9, lineHeight: 20 },
  constancyMeta: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  constancyMetaText: { flex: 1, color: palette.textChampagne, fontFamily: fonts.text, fontSize: 13, lineHeight: 18 },
  seqCard: {
    borderRadius: 16,
    borderWidth: 1,
    borderColor: palette.lineStrong,
    backgroundColor: 'rgba(10,10,12,0.9)',
    paddingVertical: 14,
    paddingHorizontal: 10,
    gap: 10,
  },
  seqRow: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', gap: 4 },
  seqGridYear: { rowGap: 10 },
  seqItem: { alignItems: 'center', gap: 6, minWidth: 36, flex: 1 },
  seqSlotYear: { flexBasis: '16%', flexGrow: 0, maxWidth: '16.6%' },
  seqDot: { width: 32, height: 32, borderRadius: 999, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  seqGlyph: { color: '#050505', fontFamily: fonts.display, fontSize: 14 },
  seqLabel: { color: '#C4BEB6', fontFamily: fonts.display, fontSize: 10 },
  seqCaption: { color: '#A8A29A', fontFamily: fonts.text, fontSize: 11, textAlign: 'center' },
  seqSummary: { color: palette.textChampagne, fontFamily: fonts.text, fontSize: 12, textAlign: 'center' },
  statGrid: { flexDirection: 'row', gap: 8 },
  statCard: {
    flex: 1,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: palette.lineStrong,
    backgroundColor: '#09090B',
    paddingVertical: 12,
    paddingHorizontal: 4,
    alignItems: 'center',
    gap: 6,
  },
  statLabel: { color: palette.muted, fontFamily: fonts.display, fontSize: 9, letterSpacing: 0.5, textAlign: 'center' },
  statValue: { color: palette.textChampagne, fontFamily: fonts.display, fontSize: 14, textAlign: 'center' },
  infoCard: { borderRadius: 16, borderWidth: 1, borderColor: palette.line, padding: 14, gap: 6, backgroundColor: 'rgba(10,10,12,0.88)' },
  infoTitle: { color: palette.textChampagne, fontFamily: fonts.display, fontSize: 12, letterSpacing: 0.8 },
  infoBody: { color: '#C4BEB6', fontFamily: fonts.text, fontSize: 12, lineHeight: 18 },
  evoHead: {
    flexDirection: 'row',
    alignItems: 'stretch',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: palette.lineStrong,
    paddingVertical: 14,
    paddingHorizontal: 4,
    backgroundColor: 'rgba(10,10,12,0.9)',
  },
  evoDivider: { width: StyleSheet.hairlineWidth, alignSelf: 'stretch', backgroundColor: 'rgba(232,200,142,0.3)', marginVertical: 2 },
  mineEyebrow: { color: palette.muted, fontFamily: fonts.display, fontSize: 10, letterSpacing: 0.8 },
  evoRankValue: { marginTop: 4, color: palette.textChampagne, fontFamily: fonts.display, fontSize: 36 },
  evoDeltaValue: { marginTop: 4, fontFamily: fonts.display, fontSize: 15 },
  evoDeltaHint: { marginTop: 4, color: '#C4BEB6', fontFamily: fonts.text, fontSize: 11 },
  chartCard: { borderRadius: 16, borderWidth: 1, borderColor: palette.lineStrong, padding: 10, backgroundColor: 'rgba(4,4,6,0.94)' },
  chartTitle: { marginBottom: 8, color: palette.text, fontFamily: fonts.display, fontSize: 12, letterSpacing: 1, textAlign: 'center' },
  deltaSectionLabel: { color: '#C4BEB6', fontFamily: fonts.display, fontSize: 10, letterSpacing: 0.8, textAlign: 'center' },
  deltaCards: { flexDirection: 'row', gap: 8 },
  deltaCard: { flex: 1, borderRadius: 14, borderWidth: 1, borderColor: palette.lineStrong, backgroundColor: '#09090B', paddingVertical: 12, paddingHorizontal: 6, alignItems: 'center', gap: 4 },
  deltaCardTitle: { color: palette.muted, fontFamily: fonts.display, fontSize: 10, letterSpacing: 0.8 },
  deltaCardValue: { fontFamily: fonts.display, fontSize: 12, textAlign: 'center' },
  deltaCardHint: { color: '#A8A29A', fontFamily: fonts.text, fontSize: 10, textAlign: 'center' },
  bottomPad: { height: 88 },
});
