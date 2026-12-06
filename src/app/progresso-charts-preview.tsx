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
 * Séries = trajetórias acumuladas de demonstração; ponta = card oficial da ref.
 * Não altera cálculos de produção.
 */

type Fixture = {
  title: string;
  labels: string[];
  habits: (number | null)[];
  sleep: (number | null)[];
  mood: (number | null)[];
  endPercent: number;
  /** Tom da etiqueta final = % vs META 70%. */
  tone: HabitEndLabelTone;
  compare: string;
  /** Cor do texto de comparação do card (independente da etiqueta). */
  compareTone: HabitEndLabelTone;
};

const week: Fixture = {
  title: 'SEMANA',
  labels: ['SEG', 'TER', 'QUA', 'QUI', 'SEX', 'SÁB', 'DOM'],
  habits: [72.1, 73.4, 74.0, 74.8, 75.1, 75.2, 75.32],
  sleep: [74.2, 73.8, 73.5, 73.3, 73.2, 73.1, 73.04],
  mood: [55.0, 57.2, 58.8, 60.1, 61.5, 62.4, 63.33],
  endPercent: 75.32,
  // Compare down; badge verde porque 75,32% ≥ META (refs).
  tone: 'up',
  compare: '↘ −6,5% vs. semana ant.',
  compareTone: 'down',
};

const month: Fixture = {
  title: 'MÊS',
  labels: ['1ª SEM', '2ª SEM', '3ª SEM', '4ª SEM'],
  habits: [74.2, 74.9, 75.4, 75.76],
  sleep: [73.4, 73.3, 73.2, 73.13],
  mood: [52.0, 58.5, 63.0, 66.67],
  endPercent: 75.76,
  tone: 'up',
  compare: '↗ +1,4% vs. mês ant.',
  compareTone: 'up',
};

const year: Fixture = {
  title: 'ANO',
  labels: ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'],
  habits: [62.0, 64.2, 65.5, 66.8, 67.5, 68.0, 68.6, 69.0, 69.4, 69.8, 70.1, 70.39],
  sleep: [70.0, 70.8, 71.4, 71.9, 72.2, 72.5, 72.7, 72.9, 73.0, 73.1, 73.15, 73.19],
  mood: [48.0, 50.5, 52.8, 54.5, 56.0, 57.2, 58.0, 58.8, 59.5, 60.2, 60.7, 61.17],
  endPercent: 70.39,
  // Card: SEM COMPARAÇÃO; badge verde porque 70,39% ≥ META.
  tone: 'up',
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
        <Text style={styles.sub}>Origem visual 0% · etiqueta final hábitos · META 70%</Text>
        <ChartCard fixture={week} />
        <ChartCard fixture={month} />
        <ChartCard fixture={year} />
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
