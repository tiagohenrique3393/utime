import {
  buildCircadianHistoryWindow,
  buildCircadianHistory,
  circadianIndicator,
  circadianStatus,
  circadianStatusLabel,
  formatSleepDuration,
  parseClockToMinutes,
  sleepDurationFromClock,
  sanitizeSleepDescriptors,
  toggleSleepDescriptor,
} from '@/lib/sleep-extras';
import { sleepScore } from '@/lib/sleep-score';

function assertEqual<T>(actual: T, expected: T, label: string) {
  if (actual !== expected) {
    throw new Error(`${label}: expected ${String(expected)}, got ${String(actual)}`);
  }
}

assertEqual(parseClockToMinutes('23:00'), 23 * 60, 'bed');
assertEqual(parseClockToMinutes('06:30'), 6 * 60 + 30, 'wake');
assertEqual(parseClockToMinutes('25:00'), null, 'invalid');
assertEqual(sleepDurationFromClock('00:30', '03:30'), 180, '00:30→03:30 = 3h');
assertEqual(sleepDurationFromClock('23:30', '07:00'), 450, '23:30→07:00 = 7h30');
assertEqual(sleepDurationFromClock('22:00', '06:00'), 480, '22:00→06:00 = 8h');
assertEqual(sleepDurationFromClock('06:00', '06:00'), 0, 'horários iguais = 0h');
assertEqual(formatSleepDuration(450), '7h 30min', 'formato 7h30');

const empty = circadianStatus({ bedtime: null, wakeTime: null, routineFit: null, morningLight: null });
assertEqual(empty.status, 'insuficiente', 'sem dados');
assertEqual(circadianStatusLabel(empty.status), 'DADOS INSUFICIENTES', 'label insuficiente');

const aligned = circadianStatus({
  bedtime: '23:00',
  wakeTime: '06:30',
  routineFit: 'sim',
  morningLight: 'sim',
});
assertEqual(aligned.status, 'alinhado', 'rotina ok');

const attention = circadianStatus({
  bedtime: '01:00',
  wakeTime: '09:00',
  routineFit: 'mais_tarde',
  morningLight: 'sim',
});
assertEqual(attention.status, 'atencao', 'fora da rotina');

const irregular = circadianStatus({
  bedtime: '02:00',
  wakeTime: '10:00',
  routineFit: 'mais_tarde',
  morningLight: 'nao',
});
assertEqual(irregular.status, 'irregular', 'rotina + sem luz');

const toggled = toggleSleepDescriptor(['acordei_disposto'], 'acordei_cansado');
assertEqual(toggled.selected.includes('acordei_cansado'), true, 'troca conflito');
assertEqual(toggled.selected.includes('acordei_disposto'), false, 'remove conflito');
assertEqual(sanitizeSleepDescriptors(['dormi_bem', 'sono_leve', 'sono_continuo', 'extra']).length, 3, 'max 3');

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
assertEqual(favorable.status, 'favoravel', 'indicador favorável');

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
assertEqual(severe.status, 'desfavoravel', 'indicador desfavorável');

const history = buildCircadianHistory(
  [
    { localDate: '2026-11-30', hours: 8, quality: 8, descriptors: ['sono_continuo'], wakeFeeling: 'bem', circadian: { bedtime: '23:00', wakeTime: '07:00', routineFit: 'sim', morningLight: 'sim' } },
    { localDate: '2026-12-01', hours: 7.5, quality: 7, descriptors: ['sono_continuo'], wakeFeeling: 'bem', circadian: { bedtime: '23:15', wakeTime: '06:45', routineFit: 'sim', morningLight: 'sim' } },
  ],
  8,
);
assertEqual(history.length, 2, 'histórico circadiano');

const windowed = buildCircadianHistoryWindow(
  [{ localDate: '2026-12-01', hours: 7.5, quality: 7, descriptors: ['sono_continuo'], wakeFeeling: 'bem', circadian: { bedtime: '23:15', wakeTime: '06:45', routineFit: 'sim', morningLight: 'sim' } }],
  8,
  '2026-12-03',
);
assertEqual(windowed.length, 7, 'janela fixa 7 dias');
assertEqual(windowed[4]?.localDate, '2026-12-01', 'preserva data real dentro da janela');
assertEqual(windowed[6]?.indicator.status, 'neutro', 'dia sem registro fica neutro');

assertEqual(sleepScore(6, 8, 8), 77.5, 'score base');
assertEqual(sleepScore(6.5, 8, 8), 80.63, 'score 6,5h');

console.log('sleep-extras-ok');
