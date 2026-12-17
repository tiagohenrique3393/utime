import { Redirect } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';

import { AppScreen } from '@/components/app-screen';
import { ProgressPlanet } from '@/components/progress-planet';
import { WellbeingChart } from '@/components/wellbeing-chart';
import { fonts, ui } from '@/constants/theme';
import { areDevPreviewsAllowed } from '@/lib/dev-preview';
import type { HabitEndLabelTone } from '@/lib/wellbeing-chart-visual';

/**
 * Harness visual SEMANA / MÊS / ANO — fidelidade às refs anexadas.
 * Séries = demonstração visual; etiqueta = card oficial da ref (vs META 70%).
 * Não altera cálculos de produção.
 */

type Fixture = {
  title: string;
  labels: string[];
  habits: (number | null)[];
  sleep: (number | null)[];
  mood: (number | null)[];
  endPercent: number;
  /** Tom da etiqueta final = % atual vs META 70% (não a comparação). */
  tone: HabitEndLabelTone;
  compare: string;
  /** Cor do texto de comparação do card (independente da etiqueta). */
  compareTone: HabitEndLabelTone;
};

const week: Fixture = {
  title: 'SEMANA',
  labels: ['SEG', 'TER', 'QUA', 'QUI', 'SEX', 'SÁB', 'DOM'],
  // Crescimento acumulado (soma/N); ponta = card; origem visual 0% no chart.
  habits: [10.8, 21.5, 32.3, 43.0, 53.8, 64.5, 75.32],
  sleep: [10.4, 20.9, 31.3, 41.7, 52.2, 62.6, 73.04],
  mood: [9.0, 18.1, 27.1, 36.2, 45.2, 54.3, 63.33],
  endPercent: 75.32,
  // Compare down; badge verde porque 75,32% ≥ META (refs).
  tone: 'up',
  compare: '↘ −6,5% vs. semana ant.',
  compareTone: 'down',
};

const month: Fixture = {
  title: 'MÊS',
  labels: ['1ª SEM', '2ª SEM', '3ª SEM', '4ª SEM'],
  habits: [18.9, 37.9, 56.8, 75.76],
  sleep: [18.3, 36.6, 54.8, 73.13],
  mood: [16.7, 33.3, 50.0, 66.67],
  endPercent: 75.76,
  tone: 'up',
  compare: '↗ +1,4% vs. mês ant.',
  compareTone: 'up',
};

const year: Fixture = {
  title: 'ANO',
  labels: ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'],
  // Nulls antes do 1º registro — sem fabricar crescimento precoce.
  habits: [5.9, 11.7, 17.6, 23.5, 29.3, 35.2, 41.1, 46.9, 52.8, 58.7, 64.5, 70.39],
  sleep: [6.1, 12.2, 18.3, 24.4, 30.5, 36.6, 42.7, 48.8, 54.9, 61.0, 67.1, 73.19],
  mood: [5.1, 10.2, 15.3, 20.4, 25.5, 30.6, 35.7, 40.8, 45.9, 51.0, 56.1, 61.17],
  endPercent: 70.39,
  // Card: SEM COMPARAÇÃO; badge verde porque 70,39% ≥ META.
  tone: 'up',
  compare: 'SEM COMPARAÇÃO',
  compareTone: 'neutral',
};

/** Regressão: consolidado 69,22% < META; ponta DEZ 75% > META — Y da etiqueta ≠ ponta. */
const yearLabelVsTip: Fixture = {
  title: 'ANO · etiqueta ≠ ponta',
  labels: ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'],
  habits: [null, null, null, null, null, null, null, null, 45, 55, 62, 75],
  sleep: [null, null, null, null, null, null, null, null, 50, 60, 70, 74],
  mood: [null, null, null, null, null, null, null, null, 48, 58, 65, 68],
  endPercent: 69.22,
  tone: 'down',
  compare: 'SEM COMPARAÇÃO',
  compareTone: 'neutral',
};

function ChartCard({ fixture }: { fixture: Fixture }) {
  return (
    <View style={styles.card}>
      <View style={styles.cardHead}>
        <Text style={styles.period}>{fixture.title}</Text>
        <Text
          style={[
            styles.compare,
            fixture.compareTone === 'up' && styles.up,
            fixture.compareTone === 'down' && styles.down,
          ]}>
          {fixture.compare}
        </Text>
      </View>
      <Text style={styles.ring}>{fixture.endPercent.toFixed(2).replace('.', ',')}% · card = ponta</Text>
      <WellbeingChart
        labels={fixture.labels}
        habits={fixture.habits}
        sleep={fixture.sleep}
        mood={fixture.mood}
        lineStyle="curve"
        habitEndLabel={{ percent: fixture.endPercent, tone: fixture.tone }}
      />
    </View>
  );
}

export default function ProgressoChartsPreviewScreen() {
  if (!areDevPreviewsAllowed()) {
    return <Redirect href="/" />;
  }

  return (
    <AppScreen>
      <ProgressPlanet />
      <View style={styles.wrap}>
        <Text style={styles.brand}>UTIME</Text>
        <Text style={styles.title}>PREVIEW · GRÁFICOS PROGRESSO</Text>
        <Text style={styles.sub}>Crescimento acumulado · fill verde · etiqueta vs META 70% · origem 0%</Text>
        <ChartCard fixture={week} />
        <ChartCard fixture={month} />
        <ChartCard fixture={year} />
        <ChartCard fixture={yearLabelVsTip} />
      </View>
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 18, paddingBottom: 48 },
  brand: {
    color: ui.textChampagne,
    fontFamily: fonts.display,
    fontSize: 12,
    letterSpacing: 2,
  },
  title: {
    color: ui.text,
    fontFamily: fonts.display,
    fontSize: 22,
    letterSpacing: 1.2,
  },
  sub: {
    color: ui.muted,
    fontFamily: fonts.text,
    fontSize: 13,
    lineHeight: 18,
    marginBottom: 4,
  },
  card: {
    borderWidth: 1,
    borderColor: 'rgba(232,201,155,0.45)',
    borderRadius: 14,
    padding: 14,
    gap: 10,
    backgroundColor: 'rgba(8,8,8,0.72)',
  },
  cardHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  period: {
    color: ui.textChampagne,
    fontFamily: fonts.display,
    fontSize: 13,
    letterSpacing: 1.2,
  },
  compare: { color: ui.faint, fontFamily: fonts.text, fontSize: 12 },
  up: { color: '#39FF73' },
  down: { color: '#FF3B4D' },
  ring: { color: '#39FF73', fontFamily: fonts.display, fontSize: 14, letterSpacing: 0.4 },
});
