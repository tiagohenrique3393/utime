import { StyleSheet, Text, View } from 'react-native';

import { AppScreen } from '@/components/app-screen';
import { CircleEvolutionPointsChart } from '@/components/circle-evolution-points-chart';
import { CircleMark } from '@/components/circle-icons';
import { CirclePlanet } from '@/components/circle-planet';
import { fonts } from '@/constants/theme';
import type { CirclePeriod } from '@/lib/circle';
import {
  buildEvolutionPoints,
  compareEvolutionPeriods,
  evolutionGrowthCapsuleLabel,
  evolutionPeriodHeadline,
  evolutionStoryCopy,
  evolutionVersusLabel,
  formatEvolutionDelta,
  formatEvolutionScore,
  lastAccumulatedEvolutionScore,
  type EvolutionComparison,
} from '@/lib/circle-evolution';
import { trajectoryBuckets } from '@/lib/circle-trajectory';

const metal = {
  goldHot: '#F0D78C',
  up: '#5CFF9A',
  down: '#FF6B6B',
  neutral: '#A8A29A',
} as const;

const weekComparison = compareEvolutionPeriods(1284, 1272);
const yearOfficial = 3295;
const yearPoints = buildEvolutionPoints({
  kind: 'ano',
  buckets: trajectoryBuckets('ano', '2026-01-01', '2026-12-04'),
  series: [
    { key: '2026-01-01', label: 'JAN', asOf: '2026-01-31', rank: 3, score: 400 },
    { key: '2026-11-01', label: 'NOV', asOf: '2026-11-30', rank: 1, score: 3146 },
    { key: '2026-12-01', label: 'DEZ', asOf: '2026-12-04', rank: 1, score: 3146 },
  ],
  today: '2026-12-04',
  officialScore: yearOfficial,
});
const yearCardScore = lastAccumulatedEvolutionScore(yearPoints) ?? yearOfficial;
const yearComparison = compareEvolutionPeriods(yearCardScore, 3085);

const monthOfficial = 265;
const monthPoints = buildEvolutionPoints({
  kind: 'mes',
  buckets: trajectoryBuckets('mes', '2026-12-01', '2026-12-04'),
  series: [{ key: '2026-12-w1', label: '1ª SEM', asOf: '2026-12-04', rank: 1, score: 200 }],
  today: '2026-12-04',
  officialScore: monthOfficial,
});
const monthCardScore = lastAccumulatedEvolutionScore(monthPoints) ?? monthOfficial;
const monthComparison = compareEvolutionPeriods(monthCardScore, 0);

const weekPoints = [
  { key: 'seg', label: 'SEG', asOf: '2026-11-30', rangeLabel: '30/11', score: 1218, gain: 1218 },
  { key: 'ter', label: 'TER', asOf: '2026-12-01', rangeLabel: '01/12', score: 1226, gain: 8 },
  { key: 'qua', label: 'QUA', asOf: '2026-12-02', rangeLabel: '02/12', score: 1241, gain: 15 },
  { key: 'qui', label: 'QUI', asOf: '2026-12-03', rangeLabel: '03/12', score: 1247, gain: 6 },
  { key: 'sex', label: 'SEX', asOf: '2026-12-04', rangeLabel: '04/12', score: 1260, gain: 13 },
  { key: 'sab', label: 'SÁB', asOf: '2026-12-05', rangeLabel: '05/12', score: 1272, gain: 12 },
  { key: 'dom', label: 'DOM', asOf: '2026-12-06', rangeLabel: '06/12', score: 1284, gain: 12 },
] as const;

function ScoreCard({
  kind,
  score,
  comparison,
}: {
  kind: CirclePeriod;
  score: number;
  comparison: EvolutionComparison;
}) {
  const capsule = evolutionGrowthCapsuleLabel(comparison);
  const tone =
    comparison.percent == null
      ? '#E8D4AA'
      : comparison.trend === 'up'
        ? metal.up
        : comparison.trend === 'down'
          ? metal.down
          : metal.neutral;
  return (
    <View style={styles.topCard}>
      <View style={styles.topColumn}>
        <Text style={styles.kicker}>SUA PONTUAÇÃO ATUAL</Text>
        <Text style={styles.value}>{formatEvolutionScore(score)}</Text>
        <Text style={styles.valueSuffix}>pontos</Text>
        <View style={styles.scoreFlare} />
      </View>
      <View style={styles.divider} />
      <View style={styles.topColumnWide}>
        <Text style={styles.kicker}>{evolutionPeriodHeadline(kind)}</Text>
        {comparison.percent == null ? (
          <>
            <Text style={[styles.gain, { color: tone }]}>
              {comparison.previous === 0 ? 'SEM PONTUAÇÃO ANTERIOR' : 'SEM COMPARAÇÃO'}
            </Text>
            <Text style={styles.versus}>{evolutionVersusLabel(kind)}</Text>
            <Text style={styles.meta}>{evolutionStoryCopy(kind, comparison)}</Text>
          </>
        ) : (
          <>
            <View style={styles.gainRow}>
              <Text style={[styles.arrow, { color: tone }]}>
                {comparison.trend === 'up' ? '↗' : comparison.trend === 'down' ? '↘' : '→'}
              </Text>
              <Text style={[styles.gain, { color: tone }]}>{`${formatEvolutionDelta(comparison.delta)} pontos`}</Text>
            </View>
            <Text style={styles.versus}>{evolutionVersusLabel(kind)}</Text>
            <Text style={styles.meta}>{evolutionStoryCopy(kind, comparison)}</Text>
            {capsule ? (
              <View
                style={[
                  styles.capsule,
                  {
                    borderColor: `${tone}88`,
                    backgroundColor:
                      comparison.trend === 'up'
                        ? 'rgba(20,48,32,0.92)'
                        : comparison.trend === 'down'
                          ? 'rgba(48,20,20,0.92)'
                          : 'rgba(28,28,28,0.92)',
                  },
                ]}>
                <CircleMark name="chart" size={12} color={tone} />
                <Text style={[styles.capsuleLabel, { color: tone }]}>{capsule}</Text>
              </View>
            ) : null}
          </>
        )}
      </View>
    </View>
  );
}

export default function CirculoEvolucaoPreviewScreen() {
  return (
    <AppScreen width="narrow" backgroundColor="#050505" backdrop={<CirclePlanet cinematic />}>
      <Text style={styles.title}>EVOLUÇÃO</Text>
      <Text style={styles.subtitle}>RANKING DE HÁBITOS · LAPIDAÇÃO VISUAL</Text>

      <Text style={styles.sectionLabel}>SEMANA</Text>
      <ScoreCard kind="semana" score={1284} comparison={weekComparison} />
      <View style={styles.chartCard}>
        <Text style={styles.chartTitle}>SUA EVOLUÇÃO DE PONTOS</Text>
        <CircleEvolutionPointsChart comparison={weekComparison} points={weekPoints} period="semana" />
      </View>

      <Text style={styles.sectionLabel}>MÊS</Text>
      <ScoreCard kind="mes" score={monthCardScore} comparison={monthComparison} />
      <View style={styles.chartCard}>
        <Text style={styles.chartTitle}>SUA EVOLUÇÃO DE PONTOS</Text>
        <CircleEvolutionPointsChart comparison={monthComparison} points={monthPoints} period="mes" />
      </View>

      <Text style={styles.sectionLabel}>ANO</Text>
      <ScoreCard kind="ano" score={yearCardScore} comparison={yearComparison} />
      <View style={styles.chartCard}>
        <Text style={styles.chartTitle}>SUA EVOLUÇÃO DE PONTOS</Text>
        <CircleEvolutionPointsChart comparison={yearComparison} points={yearPoints} period="ano" />
      </View>

      <Text style={styles.sectionLabel}>COMPARAÇÃO COM O PERÍODO ANTERIOR</Text>
      <View style={styles.cardRow}>
        {(
          [
            ['semana', weekComparison],
            ['mes', monthComparison],
            ['ano', yearComparison],
          ] as const
        ).map(([key, item]) => {
          const tone =
            item.percent == null
              ? '#E8D4AA'
              : item.trend === 'up'
                ? metal.up
                : item.trend === 'down'
                  ? metal.down
                  : metal.neutral;
          return (
            <View key={key} style={styles.smallCard}>
              <Text style={styles.smallLabel}>{key.toUpperCase()}</Text>
              <View style={styles.smallValueRow}>
                {item.percent != null ? (
                  <Text style={[styles.arrowSmall, { color: tone }]}>
                    {item.trend === 'up' ? '↗' : item.trend === 'down' ? '↘' : '→'}
                  </Text>
                ) : null}
                <Text style={[styles.smallValue, { color: tone }]}>
                  {item.percent == null
                    ? item.previous === 0
                      ? 'Sem pontuação anterior'
                      : 'Sem comparação'
                    : `${formatEvolutionDelta(item.delta)} pontos`}
                </Text>
              </View>
              <Text style={styles.smallMeta}>
                {item.percent == null ? 'Sem comparação' : evolutionVersusLabel(key)}
              </Text>
            </View>
          );
        })}
      </View>
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  title: {
    color: '#F6F0E6',
    fontFamily: fonts.display,
    fontSize: 34,
    lineHeight: 38,
    textAlign: 'center',
    letterSpacing: 1.2,
  },
  subtitle: {
    marginTop: 4,
    color: '#D1B56C',
    fontFamily: fonts.display,
    fontSize: 11,
    letterSpacing: 1,
    textAlign: 'center',
    textTransform: 'uppercase',
  },
  sectionLabel: {
    marginTop: 18,
    color: '#D8D0C4',
    fontFamily: fonts.display,
    fontSize: 11,
    letterSpacing: 1,
    textAlign: 'center',
  },
  topCard: {
    marginTop: 10,
    flexDirection: 'row',
    alignItems: 'stretch',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: 'rgba(232,200,142,0.62)',
    backgroundColor: 'rgba(8,8,10,0.94)',
    paddingVertical: 16,
    boxShadow: '0 0 22px rgba(232,200,142,0.18)',
  },
  topColumn: { flex: 1, paddingHorizontal: 12, justifyContent: 'center' },
  topColumnWide: { flex: 1.25, paddingHorizontal: 12, gap: 4 },
  divider: {
    width: StyleSheet.hairlineWidth,
    alignSelf: 'stretch',
    backgroundColor: 'rgba(232,200,142,0.38)',
    marginVertical: 4,
  },
  kicker: { color: '#A6A19A', fontFamily: fonts.display, fontSize: 10, letterSpacing: 0.8 },
  value: {
    marginTop: 6,
    color: metal.goldHot,
    fontFamily: fonts.display,
    fontSize: 40,
    lineHeight: 42,
    textShadowColor: 'rgba(240,215,140,0.45)',
    textShadowRadius: 14,
  },
  valueSuffix: { color: '#E8E0D0', fontFamily: fonts.text, fontSize: 12 },
  scoreFlare: {
    marginTop: 10,
    height: 2,
    width: '78%',
    borderRadius: 999,
    backgroundColor: 'rgba(255,220,120,0.55)',
    boxShadow: '0 0 18px rgba(255,220,120,0.55)',
  },
  gainRow: { marginTop: 4, flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' },
  arrow: { fontFamily: fonts.display, fontSize: 18, lineHeight: 20 },
  arrowSmall: { fontFamily: fonts.display, fontSize: 13, lineHeight: 15 },
  gain: { fontFamily: fonts.display, fontSize: 18, lineHeight: 22 },
  versus: { color: '#B8B0A4', fontFamily: fonts.text, fontSize: 11 },
  meta: { color: '#C4BEB6', fontFamily: fonts.text, fontSize: 11, lineHeight: 15 },
  capsule: {
    marginTop: 6,
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    borderRadius: 999,
    borderWidth: 1,
    paddingHorizontal: 9,
    paddingVertical: 4,
  },
  capsuleLabel: { fontFamily: fonts.display, fontSize: 10, letterSpacing: 0.55 },
  chartCard: {
    marginTop: 10,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: 'rgba(232,200,142,0.62)',
    backgroundColor: 'rgba(4,4,6,0.96)',
    paddingHorizontal: 10,
    paddingTop: 14,
    paddingBottom: 12,
    boxShadow: '0 0 20px rgba(232,200,142,0.2)',
  },
  chartTitle: {
    marginBottom: 10,
    color: '#F5F2ED',
    fontFamily: fonts.display,
    fontSize: 12,
    letterSpacing: 1.1,
    textAlign: 'center',
  },
  cardRow: { marginTop: 10, flexDirection: 'row', gap: 8 },
  smallCard: {
    flex: 1,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(232,200,142,0.55)',
    backgroundColor: '#09090B',
    paddingVertical: 12,
    paddingHorizontal: 6,
    alignItems: 'center',
    gap: 5,
  },
  smallLabel: { color: '#A6A19A', fontFamily: fonts.display, fontSize: 10, letterSpacing: 0.8 },
  smallValueRow: { flexDirection: 'row', alignItems: 'center', gap: 3, flexWrap: 'wrap', justifyContent: 'center' },
  smallValue: { fontFamily: fonts.display, fontSize: 12, textAlign: 'center', lineHeight: 15 },
  smallMeta: { color: '#A8A29A', fontFamily: fonts.text, fontSize: 10, textAlign: 'center' },
});
