import { StyleSheet, Text, View } from 'react-native';

import { AppScreen } from '@/components/app-screen';
import { CircleEvolutionPointsChart } from '@/components/circle-evolution-points-chart';
import { CirclePlanet } from '@/components/circle-planet';
import { fonts } from '@/constants/theme';
import type { CirclePeriod } from '@/lib/circle';
import {
  buildEvolutionPoints,
  compareEvolutionPeriods,
  evolutionGrowthCapsuleLabel,
  evolutionPeriodHeadline,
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

/** Card período×período (+30) ≠ gráfico subdivisão (último ganho +12) — devem poder divergir. */
const weekComparison = compareEvolutionPeriods(430, 400);
const weekPoints = [
  { key: 'seg', label: 'SEG', asOf: '2026-11-30', rangeLabel: '30/11', score: 280, gain: 280 },
  { key: 'ter', label: 'TER', asOf: '2026-12-01', rangeLabel: '01/12', score: 310, gain: 30 },
  { key: 'qua', label: 'QUA', asOf: '2026-12-02', rangeLabel: '02/12', score: 340, gain: 30 },
  { key: 'qui', label: 'QUI', asOf: '2026-12-03', rangeLabel: '03/12', score: 365, gain: 25 },
  { key: 'sex', label: 'SEX', asOf: '2026-12-04', rangeLabel: '04/12', score: 390, gain: 25 },
  { key: 'sab', label: 'SÁB', asOf: '2026-12-05', rangeLabel: '05/12', score: 410, gain: 20 },
  { key: 'dom', label: 'DOM', asOf: '2026-12-06', rangeLabel: '06/12', score: 430, gain: 20 },
] as const;

const monthOfficial = 1550;
const monthPoints = buildEvolutionPoints({
  kind: 'mes',
  buckets: [
    { key: '2026-11-w1', label: 'SEM 1', asOf: '2026-11-07' },
    { key: '2026-11-w8', label: 'SEM 2', asOf: '2026-11-14' },
    { key: '2026-11-w15', label: 'SEM 3', asOf: '2026-11-21' },
    { key: '2026-11-w22', label: 'SEM 4', asOf: '2026-11-30' },
  ],
  series: [
    { key: '2026-11-w1', label: 'SEM 1', asOf: '2026-11-07', rank: 2, score: 400 },
    { key: '2026-11-w8', label: 'SEM 2', asOf: '2026-11-14', rank: 2, score: 820 },
    { key: '2026-11-w15', label: 'SEM 3', asOf: '2026-11-21', rank: 1, score: 1180 },
    { key: '2026-11-w22', label: 'SEM 4', asOf: '2026-11-30', rank: 1, score: 1550 },
  ],
  today: '2026-11-30',
  officialScore: monthOfficial,
});
const monthCardScore = lastAccumulatedEvolutionScore(monthPoints) ?? monthOfficial;
const monthComparison = compareEvolutionPeriods(monthCardScore, 1675);

const yearOfficial = 14200;
const yearPoints = buildEvolutionPoints({
  kind: 'ano',
  buckets: trajectoryBuckets('ano', '2026-01-01', '2026-12-04'),
  series: [
    { key: '2026-01-01', label: 'JAN', asOf: '2026-01-31', rank: 3, score: 900 },
    { key: '2026-02-01', label: 'FEV', asOf: '2026-02-28', rank: 2, score: 1800 },
    { key: '2026-03-01', label: 'MAR', asOf: '2026-03-31', rank: 2, score: 2900 },
    { key: '2026-04-01', label: 'ABR', asOf: '2026-04-30', rank: 1, score: 4100 },
    { key: '2026-05-01', label: 'MAI', asOf: '2026-05-31', rank: 1, score: 5400 },
    { key: '2026-06-01', label: 'JUN', asOf: '2026-06-30', rank: 1, score: 6800 },
    { key: '2026-07-01', label: 'JUL', asOf: '2026-07-31', rank: 1, score: 8200 },
    { key: '2026-08-01', label: 'AGO', asOf: '2026-08-31', rank: 1, score: 9700 },
    { key: '2026-09-01', label: 'SET', asOf: '2026-09-30', rank: 1, score: 11100 },
    { key: '2026-10-01', label: 'OUT', asOf: '2026-10-31', rank: 1, score: 12400 },
    { key: '2026-11-01', label: 'NOV', asOf: '2026-11-30', rank: 1, score: 13600 },
    { key: '2026-12-01', label: 'DEZ', asOf: '2026-12-04', rank: 1, score: 13600 },
  ],
  today: '2026-12-04',
  officialScore: yearOfficial,
});
const yearCardScore = lastAccumulatedEvolutionScore(yearPoints) ?? yearOfficial;
const yearComparison = compareEvolutionPeriods(yearCardScore, 15450);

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
            <Text style={styles.meta}>
              {comparison.previous === 0 ? 'Base zero · variação % indisponível' : 'Sem intervalo equivalente confiável'}
            </Text>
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
                <Text style={[styles.capsuleLabel, { color: tone }]}>
                  {`${comparison.trend === 'up' ? '📈' : comparison.trend === 'down' ? '📉' : '↔'} ${capsule}`}
                </Text>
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
      <Text style={styles.subtitle}>CÍRCULO · FIDELIDADE VISUAL DEFINITIVA</Text>

      <View style={styles.periodBar}>
        {(['SEMANA', 'MÊS', 'ANO'] as const).map((label, index) => (
          <View key={label} style={[styles.periodChip, index === 0 && styles.periodChipOn]}>
            <Text style={[styles.periodChipLabel, index === 0 && styles.periodChipLabelOn]}>{label}</Text>
          </View>
        ))}
      </View>
      <Text style={styles.rangeLabel}>30 NOV A 6 DEZ · 2026</Text>
      <View style={styles.scopeRow}>
        {(['TODOS', 'AMIGOS'] as const).map((label, index) => (
          <View key={label} style={[styles.scopeChip, index === 0 && styles.scopeChipOn]}>
            <Text style={[styles.scopeChipLabel, index === 0 && styles.scopeChipLabelOn]}>{label}</Text>
          </View>
        ))}
      </View>

      <Text style={styles.sectionLabel}>SEMANA</Text>
      <ScoreCard kind="semana" score={430} comparison={weekComparison} />
      <View style={styles.chartCard}>
        <Text style={styles.chartTitle}>SUA EVOLUÇÃO DE PONTOS</Text>
        <CircleEvolutionPointsChart points={weekPoints} period="semana" />
      </View>

      <Text style={styles.sectionLabel}>MÊS</Text>
      <ScoreCard kind="mes" score={monthCardScore} comparison={monthComparison} />
      <View style={styles.chartCard}>
        <Text style={styles.chartTitle}>SUA EVOLUÇÃO DE PONTOS</Text>
        <CircleEvolutionPointsChart points={monthPoints} period="mes" />
      </View>

      <Text style={styles.sectionLabel}>ANO</Text>
      <ScoreCard kind="ano" score={yearCardScore} comparison={yearComparison} />
      <View style={styles.chartCard}>
        <Text style={styles.chartTitle}>SUA EVOLUÇÃO DE PONTOS</Text>
        <CircleEvolutionPointsChart points={yearPoints} period="ano" />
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
  periodBar: { marginTop: 14, flexDirection: 'row', gap: 8 },
  periodChip: {
    flex: 1,
    minHeight: 38,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: 'rgba(164,161,154,0.34)',
    backgroundColor: 'rgba(6,6,8,0.88)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  periodChipOn: {
    borderColor: 'rgba(232,200,142,0.92)',
    backgroundColor: '#1A150F',
  },
  periodChipLabel: { color: '#A6A19A', fontFamily: fonts.display, fontSize: 12, letterSpacing: 1 },
  periodChipLabelOn: { color: metal.goldHot },
  rangeLabel: {
    marginTop: 12,
    color: metal.goldHot,
    fontFamily: fonts.display,
    fontSize: 13,
    letterSpacing: 0.85,
    textAlign: 'center',
  },
  scopeRow: { marginTop: 10, flexDirection: 'row', gap: 8 },
  scopeChip: {
    flex: 1,
    minHeight: 36,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: 'rgba(164,161,154,0.34)',
    backgroundColor: 'rgba(6,6,8,0.88)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  scopeChipOn: {
    borderColor: 'rgba(232,200,142,0.92)',
    backgroundColor: '#17140F',
  },
  scopeChipLabel: { color: '#A6A19A', fontFamily: fonts.display, fontSize: 12, letterSpacing: 0.8 },
  scopeChipLabelOn: { color: metal.goldHot },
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
  kicker: { color: '#F2EDE4', fontFamily: fonts.display, fontSize: 10, letterSpacing: 0.8 },
  value: {
    marginTop: 6,
    color: metal.goldHot,
    fontFamily: fonts.display,
    fontSize: 40,
    lineHeight: 42,
    textShadowColor: 'rgba(240,215,140,0.45)',
    textShadowRadius: 14,
  },
  valueSuffix: { color: metal.goldHot, fontFamily: fonts.text, fontSize: 12 },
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
