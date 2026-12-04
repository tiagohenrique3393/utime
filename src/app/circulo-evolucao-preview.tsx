import { StyleSheet, Text, View } from 'react-native';

import { AppScreen } from '@/components/app-screen';
import { CircleEvolutionPointsChart } from '@/components/circle-evolution-points-chart';
import { CirclePlanet } from '@/components/circle-planet';
import { fonts } from '@/constants/theme';
import {
  buildEvolutionPoints,
  compareEvolutionPeriods,
  formatEvolutionDelta,
  formatEvolutionScore,
  lastAccumulatedEvolutionScore,
} from '@/lib/circle-evolution';
import { trajectoryBuckets } from '@/lib/circle-trajectory';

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

export default function CirculoEvolucaoPreviewScreen() {
  return (
    <AppScreen width="narrow" backgroundColor="#050505" backdrop={<CirclePlanet cinematic />}>
      <Text style={styles.title}>Evolução</Text>
      <Text style={styles.subtitle}>Correção pontual · card = último ponto</Text>

      <View style={styles.topCard}>
        <View style={styles.topColumn}>
          <Text style={styles.kicker}>Sua pontuação atual</Text>
          <Text style={styles.value}>{formatEvolutionScore(yearCardScore)}</Text>
          <Text style={styles.valueSuffix}>pontos</Text>
        </View>
        <View style={styles.divider} />
        <View style={styles.topColumnWide}>
          <Text style={styles.kicker}>Evolução no ano</Text>
          <Text style={styles.gain}>{`${formatEvolutionDelta(yearComparison.delta)} pontos`}</Text>
          <Text style={styles.meta}>
            {`${yearComparison.percent! > 0 ? '+' : ''}${new Intl.NumberFormat('pt-BR', {
              minimumFractionDigits: 1,
              maximumFractionDigits: 1,
            }).format(yearComparison.percent ?? 0)}% no mesmo intervalo`}
          </Text>
        </View>
      </View>

      <View style={styles.chartCard}>
        <Text style={styles.chartTitle}>Ano · card e último ponto = {formatEvolutionScore(yearCardScore)}</Text>
        <CircleEvolutionPointsChart comparison={yearComparison} points={yearPoints} period="ano" />
      </View>

      <View style={styles.topCard}>
        <View style={styles.topColumn}>
          <Text style={styles.kicker}>Sua pontuação atual</Text>
          <Text style={styles.value}>{formatEvolutionScore(monthCardScore)}</Text>
          <Text style={styles.valueSuffix}>pontos</Text>
        </View>
        <View style={styles.divider} />
        <View style={styles.topColumnWide}>
          <Text style={styles.kicker}>Evolução no mês</Text>
          <Text style={[styles.gain, { color: '#E8D4AA' }]}>Sem pontuação anterior</Text>
          <Text style={styles.meta}>Dezembro parcial · 1 ponto válido em S1</Text>
        </View>
      </View>

      <View style={styles.chartCard}>
        <Text style={styles.chartTitle}>Mês · S1 = {formatEvolutionScore(monthCardScore)} · S2–S4 vazias</Text>
        <CircleEvolutionPointsChart comparison={monthComparison} points={monthPoints} period="mes" />
      </View>

      <View style={styles.chartCard}>
        <Text style={styles.chartTitle}>Semana · referência de curva</Text>
        <CircleEvolutionPointsChart comparison={weekComparison} points={weekPoints} period="semana" />
      </View>

      <Text style={styles.sectionLabel}>Comparação com o período anterior</Text>
      <View style={styles.cardRow}>
        {(
          [
            ['semana', weekComparison],
            ['mes', monthComparison],
            ['ano', yearComparison],
          ] as const
        ).map(([key, item]) => (
          <View key={key} style={styles.smallCard}>
            <Text style={styles.smallLabel}>{key.toUpperCase()}</Text>
            <Text style={[styles.smallValue, item.percent == null ? { color: '#E8D4AA' } : null]}>
              {item.percent == null
                ? item.previous === 0
                  ? 'Sem pontuação anterior'
                  : 'Sem comparação'
                : `${formatEvolutionDelta(item.delta)} pontos`}
            </Text>
            <Text style={styles.smallMeta}>
              {item.percent == null
                ? 'Sem comparação'
                : `${item.percent > 0 ? '+' : ''}${new Intl.NumberFormat('pt-BR', {
                    minimumFractionDigits: 1,
                    maximumFractionDigits: 1,
                  }).format(item.percent)}%`}
            </Text>
          </View>
        ))}
      </View>
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  title: { color: '#F6F0E6', fontFamily: fonts.display, fontSize: 34, lineHeight: 38, textAlign: 'center', letterSpacing: 1.2 },
  subtitle: { marginTop: 4, color: '#D1B56C', fontFamily: fonts.display, fontSize: 12, letterSpacing: 1, textAlign: 'center', textTransform: 'uppercase' },
  topCard: {
    marginTop: 18,
    flexDirection: 'row',
    alignItems: 'stretch',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: 'rgba(232,200,142,0.48)',
    backgroundColor: 'rgba(10,10,12,0.92)',
    paddingVertical: 16,
  },
  topColumn: { flex: 1, paddingHorizontal: 16 },
  topColumnWide: { flex: 1.2, paddingHorizontal: 16 },
  divider: { width: StyleSheet.hairlineWidth, backgroundColor: 'rgba(232,200,142,0.3)' },
  kicker: { color: '#D3C4A5', fontFamily: fonts.display, fontSize: 11, letterSpacing: 0.8, textTransform: 'uppercase' },
  value: { marginTop: 6, color: '#F8E6A8', fontFamily: fonts.display, fontSize: 44, lineHeight: 48 },
  valueSuffix: { color: '#FFFFFF', fontFamily: fonts.text, fontSize: 14 },
  gain: { marginTop: 8, color: '#4AF588', fontFamily: fonts.display, fontSize: 24, lineHeight: 28 },
  meta: { marginTop: 6, color: '#E7E1D2', fontFamily: fonts.text, fontSize: 12, lineHeight: 16 },
  chartCard: {
    marginTop: 18,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: 'rgba(232,200,142,0.48)',
    backgroundColor: 'rgba(6,6,8,0.92)',
    paddingHorizontal: 12,
    paddingVertical: 14,
  },
  chartTitle: { color: '#F5E8C8', fontFamily: fonts.display, fontSize: 13, letterSpacing: 1, textAlign: 'center', textTransform: 'uppercase' },
  sectionLabel: { marginTop: 18, color: '#D3C4A5', fontFamily: fonts.display, fontSize: 11, letterSpacing: 0.8, textAlign: 'center', textTransform: 'uppercase' },
  cardRow: { marginTop: 10, flexDirection: 'row', gap: 8 },
  smallCard: {
    flex: 1,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(232,200,142,0.34)',
    backgroundColor: 'rgba(8,8,10,0.92)',
    paddingVertical: 12,
    paddingHorizontal: 8,
    alignItems: 'center',
    gap: 6,
  },
  smallLabel: { color: '#D3C4A5', fontFamily: fonts.display, fontSize: 11, letterSpacing: 0.7 },
  smallValue: { color: '#4AF588', fontFamily: fonts.display, fontSize: 15, lineHeight: 18, textAlign: 'center' },
  smallMeta: { color: '#FFFFFF', fontFamily: fonts.text, fontSize: 11, lineHeight: 14, textAlign: 'center' },
});
