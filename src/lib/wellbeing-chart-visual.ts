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

/**
 * X da origem visual 0%: um passo à esquerda do 1º ponto sólido.
 * Evita atravessar buckets vazios (ex.: Jan–Out sem registro no ANO).
 */
export function visualOriginX(firstSolidX: number, count: number, width: number, padX: number) {
  if (count <= 0) {
    return padX;
  }
  const step = (width - padX * 2) / count;
  return Math.max(padX, firstSolidX - step);
}

/** Etiqueta final permanente: sempre 2 casas com vírgula (refs SEMANA/MÊS/ANO). */
export function formatHabitEndPercent(value: number) {
  return `${new Intl.NumberFormat('pt-BR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value)}%`;
}

/**
 * Tom da etiqueta final = mesmo delta do cartão COMPARAÇÃO (período anterior).
 * Positivo → verde; negativo → vermelho; sem comparação / igualdade → neutro.
 */
export function habitEndLabelTone(delta: number | null | undefined): HabitEndLabelTone {
  if (delta == null || !Number.isFinite(delta) || delta === 0) {
    return 'neutral';
  }
  return delta > 0 ? 'up' : 'down';
}
