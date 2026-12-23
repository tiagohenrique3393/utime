import { buildCircadianHistoryWindow, circadianIndicator } from '@/lib/sleep-extras';
import {
  circadianStatusHeadline,
  parseGoalPercentLabel,
  sleepHistoryVisualState,
  visualStateFromIndicatorStatus,
} from '@/lib/sleep-checkin-visual';
import { sleepScore } from '@/lib/sleep-score';

function assertEqual<T>(actual: T, expected: T, label: string) {
  if (actual !== expected) {
    throw new Error(`${label}: expected ${String(expected)}, got ${String(actual)}`);
  }
}

assertEqual(visualStateFromIndicatorStatus('favoravel'), 'favoravel', 'favorável mapeia favorável');
assertEqual(visualStateFromIndicatorStatus('desfavoravel'), 'fora_da_rotina', 'desfavorável mapeia fora da rotina');
assertEqual(visualStateFromIndicatorStatus('atencao'), 'em_atencao', 'atenção mapeia em atenção');
assertEqual(visualStateFromIndicatorStatus('neutro'), 'sem_registro', 'neutro não vira fora da rotina');

assertEqual(
  sleepHistoryVisualState({ localDate: '2026-12-23', today: '2026-12-23', status: 'neutro', todayPending: true }),
  'hoje',
  'hoje pendente usa círculo',
);
assertEqual(
  sleepHistoryVisualState({ localDate: '2026-12-23', today: '2026-12-23', status: 'atencao', todayPending: false }),
  'em_atencao',
  'hoje salvo usa resultado real',
);
assertEqual(
  sleepHistoryVisualState({ localDate: '2026-12-22', today: '2026-12-23', status: 'neutro', todayPending: true }),
  'sem_registro',
  'dia passado sem registro permanece neutro',
);

assertEqual(circadianStatusHeadline('atencao'), 'Rotina em atenção', 'título atenção');
assertEqual(parseGoalPercentLabel('63%'), 63, 'percentual da meta');

const favorable = circadianIndicator({
  hours: 8,
  goalHours: 8,
  quality: 8,
  descriptors: ['sono_continuo'],
  wakeFeeling: 'bem',
  circadian: {
    bedtime: '23:00',
    wakeTime: '07:00',
    routineFit: 'sim',
    morningLight: 'sim',
    daylightExposure: 'sim',
    intenseLightBeforeSleep: 'nao',
    nightShiftOrJetLag: 'nao',
    daytimeSleepiness: 'nao',
    estimatedHours: 8,
    manualOverrideHours: null,
    version: 2,
  },
  history: [
    { localDate: '2026-11-29', hours: 8, quality: 8, descriptors: ['sono_continuo'], wakeFeeling: 'bem', circadian: { bedtime: '23:10', wakeTime: '07:00', routineFit: 'sim', morningLight: 'sim' } },
    { localDate: '2026-11-30', hours: 8, quality: 8, descriptors: ['sono_continuo'], wakeFeeling: 'bem', circadian: { bedtime: '22:55', wakeTime: '07:05', routineFit: 'sim', morningLight: 'sim' } },
    { localDate: '2026-12-01', hours: 8, quality: 8, descriptors: ['sono_continuo'], wakeFeeling: 'bem', circadian: { bedtime: '23:05', wakeTime: '06:55', routineFit: 'sim', morningLight: 'sim' } },
  ],
});
assertEqual(favorable.status, 'favoravel', 'cálculo favorável intacto');
assertEqual(visualStateFromIndicatorStatus(favorable.status), 'favoravel', 'visual segue cálculo favorável');
assertEqual(favorable.cards.goal.value, '100%', 'percentual da meta intacto');

const severe = circadianIndicator({
  hours: 3,
  goalHours: 8,
  quality: 3,
  descriptors: ['sono_interrompido'],
  wakeFeeling: 'muito_cansado',
  circadian: {
    bedtime: '00:30',
    wakeTime: '03:30',
    routineFit: 'mais_tarde',
    morningLight: 'nao',
    daylightExposure: 'nao',
    intenseLightBeforeSleep: 'sim',
    nightShiftOrJetLag: 'nao',
    daytimeSleepiness: 'sim',
    estimatedHours: 3,
    manualOverrideHours: null,
    version: 2,
  },
  history: [],
});
assertEqual(severe.status, 'desfavoravel', 'cálculo desfavorável intacto');
assertEqual(visualStateFromIndicatorStatus(severe.status), 'fora_da_rotina', 'visual segue cálculo desfavorável');
assertEqual(severe.cards.goal.value, '38%', '3h/8h continua 38%');

const attention = circadianIndicator({
  hours: 5,
  goalHours: 8,
  quality: 6,
  descriptors: ['sono_leve'],
  wakeFeeling: 'neutro',
  circadian: {
    bedtime: '02:00',
    wakeTime: '07:00',
    routineFit: null,
    morningLight: 'sim',
    daylightExposure: 'sim',
    intenseLightBeforeSleep: 'nao',
    nightShiftOrJetLag: 'nao',
    daytimeSleepiness: 'nao',
    estimatedHours: 5,
    manualOverrideHours: null,
    version: 2,
  },
  history: [
    { localDate: '2026-12-17', hours: 8, quality: 8, descriptors: ['sono_continuo'], wakeFeeling: 'bem', circadian: { bedtime: '23:00', wakeTime: '07:00', routineFit: 'sim', morningLight: 'sim' } },
    { localDate: '2026-12-18', hours: 7.5, quality: 7, descriptors: ['sono_continuo'], wakeFeeling: 'bem', circadian: { bedtime: '23:15', wakeTime: '06:45', routineFit: 'sim', morningLight: 'sim' } },
    { localDate: '2026-12-19', hours: 8, quality: 8, descriptors: ['sono_continuo'], wakeFeeling: 'bem', circadian: { bedtime: '22:50', wakeTime: '06:50', routineFit: 'sim', morningLight: 'sim' } },
  ],
});
assertEqual(attention.status, 'atencao', 'cálculo atenção intacto');
assertEqual(attention.cards.goal.value, '63%', '5h/8h continua 63%');
assertEqual(attention.cards.quality.value, 'Sono regular', 'qualidade regular intacta');
assertEqual(attention.cards.schedule.value, 'Fora da rotina', 'horários fora da rotina intactos');
assertEqual(visualStateFromIndicatorStatus(attention.status), 'em_atencao', 'visual segue cálculo atenção');

const windowed = buildCircadianHistoryWindow(
  [{ localDate: '2026-12-01', hours: 7.5, quality: 7, descriptors: ['sono_continuo'], wakeFeeling: 'bem', circadian: { bedtime: '23:15', wakeTime: '06:45', routineFit: 'sim', morningLight: 'sim' } }],
  8,
  '2026-12-03',
);
assertEqual(windowed[6]?.indicator.status, 'neutro', 'dia sem registro continua neutro');
assertEqual(visualStateFromIndicatorStatus(windowed[6]!.indicator.status), 'sem_registro', 'sem registro não classifica fora da rotina');

assertEqual(sleepScore(6, 8, 8), 77.5, 'score base intacto');
assertEqual(sleepScore(6.5, 8, 8), 80.63, 'score 6,5h intacto');

console.log('sleep-checkin-visual-ok');
