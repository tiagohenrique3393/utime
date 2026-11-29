import {
  circadianStatus,
  circadianStatusLabel,
  parseClockToMinutes,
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

assertEqual(sleepScore(6, 8, 8), 77.5, 'score base');
assertEqual(sleepScore(6.5, 8, 8), 80.63, 'score 6,5h');

console.log('sleep-extras-ok');
