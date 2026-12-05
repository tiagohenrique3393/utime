import { Redirect } from 'expo-router';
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
  evolutionVersusLabel,
  formatEvolutionDelta,
  formatEvolutionScore,
  lastAccumulatedEvolutionScore,
  type EvolutionComparison,
  type EvolutionPoint,
} from '@/lib/circle-evolution';
import { trajectoryBuckets } from '@/lib/circle-trajectory';
import { areDevPreviewsAllowed } from '@/lib/dev-preview';

const metal = {
  goldHot: '#F0D78C',
  up: '#5CFF9A',
  down: '#FF6B6B',
  neutral: '#A8A29A',
} as const;

/**
 * Semana referência:
 * Card período×período (+30) ≠ etiqueta do gráfico.
 * Sex conquistou 70, Sáb conquistou 40 → etiqueta Sáb = −30 (não +40).
 * Acumulados: 280 → 310 → 340 → 360 → 430 → 470 (último válido = card).
 */
const weekComparison = compareEvolutionPeriods(470, 440);
const weekPoints: EvolutionPoint[] = [
  { key: 'seg', label: 'SEG', asOf: '2026-11-30', rangeLabel: '30/11', score: 280, gain: 280, delta: null },
  { key: 'ter', label: 'TER', asOf: '2026-12-01', rangeLabel: '01/12', score: 310, gain: 30, delta: -250 },
  { key: 'qua', label: 'QUA', asOf: '2026-12-02', rangeLabel: '02/12', score: 340, gain: 30, delta: 0 },
  { key: 'qui', label: 'QUI', asOf: '2026-12-03', rangeLabel: '03/12', score: 360, gain: 20, delta: -10 },
  { key: 'sex', label: 'SEX', asOf: '2026-12-04', rangeLabel: '04/12', score: 430, gain: 70, delta: 50 },
  { key: 'sab', label: 'SÁB', asOf: '2026-12-05', rangeLabel: '05/12', score: 470, gain: 40, delta: -30 },
  { key: 'dom', label: 'DOM', asOf: '2026-12-06', rangeLabel: '06/12', score: null, gain: null, delta: null },
];

/**
 * Mês referência: ganhos 327.5 → 362.5 → 360 → 370
 * deltas internos: Semana inicial / +35 / −2.5 / +10
 */
const monthOfficial = 1420;
const monthPoints = buildEvolutionPoints({
  kind: 'mes',
  buckets: [
    { key: '2026-12-w1', label: 'SEM 1', asOf: '2026-12-07' },
    { key: '2026-12-w8', label: 'SEM 2', asOf: '2026-12-14' },
    { key: '2026-12-w15', label: 'SEM 3', asOf: '2026-12-21' },
    { key: '2026-12-w22', label: 'SEM 4', asOf: '2026-12-31' },
  ],
  series: [
    { key: '2026-12-w1', label: 'SEM 1', asOf: '2026-12-07', rank: 2, score: 327.5 },
    { key: '2026-12-w8', label: 'SEM 2', asOf: '2026-12-14', rank: 2, score: 690 },
    { key: '2026-12-w15', label: 'SEM 3', asOf: '2026-12-21', rank: 1, score: 1050 },
    { key: '2026-12-w22', label: 'SEM 4', asOf: '2026-12-31', rank: 1, score: 1420 },
  ],
  today: '2026-12-31',
  officialScore: monthOfficial,
});
const monthCardScore = lastAccumulatedEvolutionScore(monthPoints) ?? monthOfficial;
const monthComparison = compareEvolutionPeriods(monthCardScore, 1545);

/**
 * Mês com 1 ponto (dez/2026 parcial): trajetória visual 0→327,5 na Semana 1.
 * Etiqueta vs última semana de novembro (452,5 conquistados) → −125.
 * Card superior permanece vs mês anterior (independente).
 */
const singleMonthOfficial = 327.5;
const singleMonthPoints = buildEvolutionPoints({
  kind: 'mes',
  buckets: trajectoryBuckets('mes', '2026-12-01', '2026-12-04'),
  series: [{ key: '2026-12-w1', label: '1ª SEM', asOf: '2026-12-04', rank: 1, score: 327.5 }],
  today: '2026-12-04',
  officialScore: singleMonthOfficial,
  priorSubdivisionGain: 452.5,
});
const singleMonthComparison = compareEvolutionPeriods(singleMonthOfficial, 452.5);

/**
 * Ano: Nov ganhou 1200, Dez ganhou 327.5 → etiqueta −872.5 (não +327.5).
 * Meses sem histórico ficam em 0 até o primeiro score.
 */
const yearOfficial = 16220;
const yearPoints = buildEvolutionPoints({
  kind: 'ano',
  buckets: trajectoryBuckets('ano', '2026-01-01', '2026-12-04'),
  series: [
    { key: '2026-01-01', label: 'JAN', asOf: '2026-01-31', rank: 3, score: 0 },
    { key: '2026-02-01', label: 'FEV', asOf: '2026-02-28', rank: 2, score: 0 },
    { key: '2026-03-01', label: 'MAR', asOf: '2026-03-31', rank: 2, score: 0 },
    { key: '2026-04-01', label: 'ABR', asOf: '2026-04-30', rank: 1, score: 0 },
    { key: '2026-05-01', label: 'MAI', asOf: '2026-05-31', rank: 1, score: 0 },
    { key: '2026-06-01', label: 'JUN', asOf: '2026-06-30', rank: 1, score: 0 },
    { key: '2026-07-01', label: 'JUL', asOf: '2026-07-31', rank: 1, score: 0 },
    { key: '2026-08-01', label: 'AGO', asOf: '2026-08-31', rank: 1, score: 0 },
    { key: '2026-09-01', label: 'SET', asOf: '2026-09-30', rank: 1, score: 0 },
    { key: '2026-10-01', label: 'OUT', asOf: '2026-10-31', rank: 1, score: 14692.5 },
    { key: '2026-11-01', label: 'NOV', asOf: '2026-11-30', rank: 1, score: 15892.5 },
    { key: '2026-12-01', label: 'DEZ', asOf: '2026-12-04', rank: 1, score: 15892.5 },
  ],
  today: '2026-12-04',
  officialScore: yearOfficial,
});
const yearCardScore = lastAccumulatedEvolutionScore(yearPoints) ?? yearOfficial;
const yearComparison = compareEvolutionPeriods(yearCardScore, 15000);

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
              {comparison.previous === 0 ? 'Sem pontuação anterior' : 'Sem comparação'}
            </Text>
            <Text style={styles.versus}>{evolutionVersusLabel(kind)}</Text>
            <Text style={styles.meta}>
              {comparison.previous === 0 ? 'Sem comparação percentual' : 'Sem intervalo equivalente confiável'}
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
                        ? 'rgba(20,48,32,0.55)'
                        : comparison.trend === 'down'
                          ? 'rgba(48,20,20,0.55)'
                          : 'rgba(28,28,28,0.55)',
                  },
                ]}>
                <CircleMark name="chart" size={11} color={tone} />
                <Text style={[styles.capsuleLabel, { color: tone }]}>{capsule}</Text>
              </View>
            ) : null}
          </>
        )}
      </View>
    </View>
  );
}

function CirculoEvolucaoPreviewDev() {
  return (
    <AppScreen width="narrow" backgroundColor="#050505" backdrop={<CirclePlanet cinematic />}>
      <Text style={styles.title}>EVOLUÇÃO</Text>
      <Text style={styles.subtitle}>CÍRCULO · TRAJETÓRIA MENSAL DEFINITIVA</Text>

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

      <Text style={styles.sectionLabel}>SEMANA · Sex 70 / Sáb 40 → −30</Text>
      <ScoreCard kind="semana" score={470} comparison={weekComparison} />
      <View style={styles.chartCard}>
        <Text style={styles.chartTitle}>SUA EVOLUÇÃO DE PONTOS</Text>
        <CircleEvolutionPointsChart points={weekPoints} period="semana" />
      </View>

      <Text style={styles.sectionLabel}>MÊS · ganhos 327,5 / 362,5 / 360 / 370</Text>
      <ScoreCard kind="mes" score={monthCardScore} comparison={monthComparison} />
      <View style={styles.chartCard}>
        <Text style={styles.chartTitle}>SUA EVOLUÇÃO DE PONTOS</Text>
        <CircleEvolutionPointsChart points={monthPoints} period="mes" />
      </View>

      <Text style={styles.sectionLabel}>MÊS · 1 SEMANA (0→327,5 · etiqueta −125 vs sem. ant.)</Text>
      <ScoreCard kind="mes" score={singleMonthOfficial} comparison={singleMonthComparison} />
      <View style={styles.chartCard}>
        <Text style={styles.chartTitle}>SUA EVOLUÇÃO DE PONTOS</Text>
        <CircleEvolutionPointsChart points={singleMonthPoints} period="mes" />
      </View>

      <Text style={styles.sectionLabel}>ANO · Nov 1200 / Dez 327,5 → −872,5</Text>
      <ScoreCard kind="ano" score={yearCardScore} comparison={yearComparison} />
      <View style={styles.chartCard}>
        <Text style={styles.chartTitle}>SUA EVOLUÇÃO DE PONTOS</Text>
        <CircleEvolutionPointsChart points={yearPoints} period="ano" />
      </View>
    </AppScreen>
  );
}

export default function CirculoEvolucaoPreviewScreen() {
  if (!areDevPreviewsAllowed()) {
    return <Redirect href="/" />;
  }
  return <CirculoEvolucaoPreviewDev />;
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
  gain: { fontFamily: fonts.display, fontSize: 18, lineHeight: 22 },
  versus: { color: '#B8B0A4', fontFamily: fonts.text, fontSize: 11 },
  meta: { color: '#C4BEB6', fontFamily: fonts.text, fontSize: 11, lineHeight: 15 },
  capsule: {
    marginTop: 6,
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    borderRadius: 8,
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
    marginBottom: 8,
    color: '#F5F2ED',
    fontFamily: fonts.display,
    fontSize: 12,
    letterSpacing: 1.1,
    textAlign: 'center',
  },
});
