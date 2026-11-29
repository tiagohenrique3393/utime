/** Expressões visuais do humor (0–10). Não são diagnósticos. */

export type MoodExpression = 'bravo' | 'triste' | 'neutro' | 'bem' | 'feliz';

export function moodExpressionForLevel(level: number): MoodExpression {
  const value = Math.round(level);
  if (value <= 2) {
    return 'bravo';
  }
  if (value <= 4) {
    return 'triste';
  }
  if (value <= 6) {
    return 'neutro';
  }
  if (value <= 8) {
    return 'bem';
  }
  return 'feliz';
}

export function moodExpressionLabel(expression: MoodExpression) {
  switch (expression) {
    case 'bravo':
      return 'BRAVO';
    case 'triste':
      return 'TRISTE';
    case 'neutro':
      return 'NEUTRO';
    case 'bem':
      return 'BEM';
    case 'feliz':
      return 'FELIZ';
  }
}

/** Rosto convencional (emoji), sem planetas. */
export function moodExpressionFace(expression: MoodExpression) {
  switch (expression) {
    case 'bravo':
      return '😠';
    case 'triste':
      return '😔';
    case 'neutro':
      return '😐';
    case 'bem':
      return '🙂';
    case 'feliz':
      return '😄';
  }
}

export function moodExpressionHint(expression: MoodExpression) {
  switch (expression) {
    case 'bravo':
      return 'Seu humor está tenso. Um registro honesto já é um passo.';
    case 'triste':
      return 'Seu humor está mais baixo hoje. Observe o que pode ajudar ao longo do dia.';
    case 'neutro':
      return 'Seu humor está equilibrado, com espaço para evoluir ao longo do dia.';
    case 'bem':
      return 'Seu humor está positivo. Mantenha o ritmo com constância.';
    case 'feliz':
      return 'Seu humor está elevado. Aproveite e preserve essa energia.';
  }
}

export const MOOD_INFLUENCE_FACTORS = [
  { id: 'sono', label: 'Sono' },
  { id: 'energia', label: 'Energia' },
  { id: 'treino', label: 'Treino' },
  { id: 'familia', label: 'Família' },
  { id: 'trabalho', label: 'Trabalho' },
  { id: 'foco', label: 'Foco' },
] as const;

export type MoodInfluenceId = (typeof MOOD_INFLUENCE_FACTORS)[number]['id'];

export function sanitizeMoodInfluences(values: readonly string[] | null | undefined): MoodInfluenceId[] {
  const allowed = new Set(MOOD_INFLUENCE_FACTORS.map((item) => item.id));
  const out: MoodInfluenceId[] = [];
  for (const value of values ?? []) {
    if (allowed.has(value as MoodInfluenceId) && !out.includes(value as MoodInfluenceId)) {
      out.push(value as MoodInfluenceId);
    }
  }
  return out;
}
