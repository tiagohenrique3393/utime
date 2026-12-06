/** Helpers puros do gráfico SEMANA/MÊS/ANO (sem React). */

export type HabitEndLabelTone = 'up' | 'down' | 'neutral';

/** Meta oficial do gráfico (mesma linha vermelha META 70%). */
export const HABIT_END_LABEL_GOAL = 70;

/**
 * SEMANA/MÊS/ANO: origem visual 0% em padX; bucket i em padX + step*(i+1).
 * Não inventa valores — só desloca X para o lead-in de acumulação.
 */
export function cumulativeBucketX(index: number, count: number, width: number, padX: number) {
  if (count <= 0) {
    return padX;
  }
  const span = width - padX * 2;
  const step = span / count;
  return padX + step * (index + 1);
}

/** Etiqueta final permanente: sempre 2 casas com vírgula (refs SEMANA/MÊS/ANO). */
export function formatHabitEndPercent(value: number) {
  return `${new Intl.NumberFormat('pt-BR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value)}%`;
}

/**
 * Tom da etiqueta final = % atual vs META 70% (não o delta da comparação).
 * Refs: SEMANA −6,5% ainda com badge verde porque 75,32% ≥ meta;
 * ANO sem comparação ainda verde porque 70,39% ≥ meta.
 */
export function habitEndLabelTone(
  percent: number | null | undefined,
  goal: number = HABIT_END_LABEL_GOAL,
): HabitEndLabelTone {
  if (percent == null || !Number.isFinite(percent)) {
    return 'neutral';
  }
  if (percent > goal) {
    return 'up';
  }
  if (percent < goal) {
    return 'down';
  }
  return 'neutral';
}
