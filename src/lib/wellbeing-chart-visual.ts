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

/**
 * Fecha um path de curva (já com M inicial) em polígono de preenchimento
 * da linha até a base Y=0% do gráfico. Acompanha a extensão real da curva
 * (origem visual → ponta), inclusive quando o 1º sólido não está em padX.
 */
export function closeStrokeAsArea(strokePath: string, baseY: number, endX: number) {
  const trimmed = strokePath.trim();
  if (!trimmed || !Number.isFinite(endX)) {
    return null;
  }
  const move = trimmed.match(/^M\s+([-\d.]+)\s+([-\d.]+)/);
  if (!move) {
    return null;
  }
  const startX = Number(move[1]);
  const startY = Number(move[2]);
  if (!Number.isFinite(startX) || !Number.isFinite(startY)) {
    return null;
  }
  const afterMove = trimmed.replace(/^M\s+[-\d.]+\s+[-\d.]+/, '').trim();
  // Sobe da base até o 1º ponto (origem visual 0% ou 1º registro), segue a curva, desce à base.
  if (!afterMove) {
    return `M ${startX} ${baseY} L ${startX} ${startY} L ${endX} ${baseY} Z`;
  }
  return `M ${startX} ${baseY} L ${startX} ${startY} ${afterMove} L ${endX} ${baseY} Z`;
}

/**
 * Y do rótulo META 70%: só move o texto (linha permanece em goalY).
 * Evita sobrepor a etiqueta final de hábitos e a curva de humor à direita.
 */
export function metaLabelOffsetY(options: {
  goalY: number;
  habitLastY: number | null;
  moodLastY: number | null;
  habitLastX: number | null;
  width: number;
  showEndLabel: boolean;
  /** Top da badge da etiqueta (quando já calculado) — prioriza afastamento real. */
  endLabelTop?: number | null;
  endLabelHeight?: number;
}) {
  const {
    goalY,
    habitLastY,
    moodLastY,
    habitLastX,
    width,
    showEndLabel,
    endLabelTop = null,
    endLabelHeight = 18,
  } = options;
  const nearRight = habitLastX != null && habitLastX > width - 130;
  const tipConflict =
    showEndLabel && habitLastY != null && nearRight && Math.abs(habitLastY - goalY) < 28;
  const badgeBottom = endLabelTop != null ? endLabelTop + endLabelHeight : null;
  const badgeConflict =
    showEndLabel &&
    nearRight &&
    badgeBottom != null &&
    badgeBottom + 4 > goalY - 14 &&
    endLabelTop != null &&
    endLabelTop < goalY + 20;
  const habitConflict = tipConflict || badgeConflict;
  const moodConflict = moodLastY != null && Math.abs(moodLastY - goalY) < 16;
  if (habitConflict && moodConflict) {
    // Hábitos na ponta + humor perto de 70%: sobe o texto (acima da META e da badge).
    return Math.min(goalY - 14, (endLabelTop ?? goalY) - 12);
  }
  if (habitConflict) {
    // Cede para baixo da linha / abaixo da badge, longe do rótulo da ponta.
    const belowBadge = badgeBottom != null ? badgeBottom + 12 : goalY + 18;
    return Math.max(goalY + 18, belowBadge);
  }
  if (moodConflict) {
    // Humor perto de 70%: sobe para não cruzar a tracejada amarela.
    return goalY - 12;
  }
  // Padrão: ligeiramente acima da linha, sem colar nela.
  return goalY - 10;
}

/**
 * Y no gráfico para um percentual 0–100 (mesma escala da META e das curvas).
 * Proporcional — sem offset arbitrário.
 */
export function percentToChartY(percent: number, height: number, padY: number) {
  const clamped = Math.max(0, Math.min(100, percent));
  return height - padY - (clamped / 100) * (height - padY * 2);
}

/**
 * Posição da etiqueta final: Y = % consolidado do período (não a ponta da curva).
 * X permanece na ponta (direita). Lado vs META segue o valor real:
 * - <70%: referência abaixo da META (badge vermelha)
 * - =70%: alinhada à META (verde)
 * - >70%: referência acima da META (verde)
 * Preferência visual: badge logo acima da referência; se isso cruzar a META
 * do lado errado, cede para o lado correto. Evita overlap com o texto META.
 */
export function endLabelPlacement(options: {
  tipX: number;
  /** Y do % consolidado do período (via percentToChartY). */
  valueY: number;
  /** Percentual consolidado — decide o lado da META (não o Y da ponta). */
  percent: number;
  goalY: number;
  width: number;
  height: number;
  labelW?: number;
  labelH?: number;
  goalPercent?: number;
}): { left: number; top: number } {
  const labelW = options.labelW ?? 56;
  const labelH = options.labelH ?? 18;
  const goalPercent = options.goalPercent ?? HABIT_END_LABEL_GOAL;
  const { tipX, valueY, percent, goalY, width, height } = options;
  let left = tipX - labelW / 2 + 4;
  left = Math.max(2, Math.min(width - labelW - 2, left));

  const clampTop = (top: number) => Math.max(2, Math.min(height - labelH - 2, top));
  const metaGap = 4;
  const preferAbove = valueY - labelH - 3;
  const preferBelow = valueY + 4;

  let top: number;
  if (percent < goalPercent) {
    // Abaixo da META: badge inteira deve ficar abaixo da linha.
    if (preferAbove + labelH <= goalY - metaGap && preferAbove >= 2) {
      top = preferAbove;
    } else {
      top = Math.max(preferBelow, goalY + metaGap);
    }
  } else if (percent > goalPercent) {
    // Acima da META: badge inteira deve ficar acima da linha.
    if (preferAbove + labelH <= goalY - metaGap && preferAbove >= 2) {
      top = preferAbove;
    } else {
      top = Math.min(preferAbove, goalY - labelH - metaGap);
    }
  } else {
    // Exato 70%: centro da badge na linha META.
    top = goalY - labelH / 2;
  }

  // Colisão horizontal com o texto META à direita → desloca a badge.
  const mid = top + labelH / 2;
  if (left + labelW > width - 72 && Math.abs(mid - goalY) < 22) {
    left = Math.max(2, width - labelW - 72);
  }

  return { left, top: clampTop(top) };
}

/** Etiqueta final permanente: sempre 2 casas com vírgula (refs SEMANA/MÊS/ANO). */
export function formatHabitEndPercent(value: number) {
  return `${new Intl.NumberFormat('pt-BR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value)}%`;
}

/**
 * Tom da etiqueta final = % atual vs META 70% (não o delta da COMPARAÇÃO).
 * Refs: SEMANA −6,5% ainda com badge verde porque 75,32% ≥ meta;
 * ANO sem comparação ainda verde porque 70,39% ≥ meta.
 * Regra FINAL: >= 70% → verde; < 70% → vermelho.
 */
export function habitEndLabelTone(
  percent: number | null | undefined,
  goal: number = HABIT_END_LABEL_GOAL,
): HabitEndLabelTone {
  if (percent == null || !Number.isFinite(percent)) {
    return 'neutral';
  }
  return percent >= goal ? 'up' : 'down';
}
