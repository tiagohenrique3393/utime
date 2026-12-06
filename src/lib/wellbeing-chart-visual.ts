/** Helpers puros do gráfico SEMANA/MÊS/ANO (sem React). */

export type HabitEndLabelTone = 'up' | 'down' | 'neutral';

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

export function habitEndLabelTone(delta: number | null | undefined): HabitEndLabelTone {
  if (delta == null || !Number.isFinite(delta) || delta === 0) {
    return 'neutral';
  }
  return delta > 0 ? 'up' : 'down';
}
