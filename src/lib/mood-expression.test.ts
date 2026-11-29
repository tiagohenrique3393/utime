import {
  moodExpressionFace,
  moodExpressionForLevel,
  moodExpressionLabel,
  sanitizeMoodInfluences,
} from '@/lib/mood-expression';

function assertEqual<T>(actual: T, expected: T, label: string) {
  if (actual !== expected) {
    throw new Error(`${label}: expected ${String(expected)}, got ${String(actual)}`);
  }
}

assertEqual(moodExpressionForLevel(0), 'bravo', '0 bravo');
assertEqual(moodExpressionForLevel(2), 'bravo', '2 bravo');
assertEqual(moodExpressionForLevel(3), 'triste', '3 triste');
assertEqual(moodExpressionForLevel(4), 'triste', '4 triste');
assertEqual(moodExpressionForLevel(5), 'neutro', '5 neutro');
assertEqual(moodExpressionForLevel(6), 'neutro', '6 neutro');
assertEqual(moodExpressionForLevel(7), 'bem', '7 bem');
assertEqual(moodExpressionForLevel(8), 'bem', '8 bem');
assertEqual(moodExpressionForLevel(9), 'feliz', '9 feliz');
assertEqual(moodExpressionForLevel(10), 'feliz', '10 feliz');
assertEqual(moodExpressionLabel('neutro'), 'NEUTRO', 'label');
assertEqual(moodExpressionFace('feliz'), '😄', 'face');
assertEqual(sanitizeMoodInfluences(['sono', 'x', 'treino', 'sono']).join(','), 'sono,treino', 'sanitize');

console.log('mood-expression-ok');
