import type { CircadianIndicatorStatus } from '@/lib/sleep-extras';

/**
 * Estados visuais do histórico de 7 dias.
 * O mapeamento usa só o status já calculado por `circadianIndicator`
 * / `buildCircadianHistoryWindow`. Não introduz regra clínica nova.
 */
export type SleepHistoryVisualState = 'favoravel' | 'fora_da_rotina' | 'em_atencao' | 'hoje' | 'sem_registro';

export const SLEEP_HISTORY_VISUAL_LEGEND: readonly { id: Exclude<SleepHistoryVisualState, 'sem_registro'>; label: string }[] = [
  { id: 'favoravel', label: 'Favorável' },
  { id: 'fora_da_rotina', label: 'Fora da rotina' },
  { id: 'em_atencao', label: 'Em atenção' },
  { id: 'hoje', label: 'Hoje' },
];

/** Converte o status existente do indicador para o estado visual do card. */
export function visualStateFromIndicatorStatus(status: CircadianIndicatorStatus): Exclude<SleepHistoryVisualState, 'hoje'> {
  if (status === 'favoravel') {
    return 'favoravel';
  }
  if (status === 'desfavoravel') {
    return 'fora_da_rotina';
  }
  if (status === 'atencao') {
    return 'em_atencao';
  }
  return 'sem_registro';
}

/**
 * Dia atual ainda sem check-in confirmado: círculo "Hoje".
 * Depois do registro, o card usa o resultado real da lógica existente.
 */
export function sleepHistoryVisualState(options: {
  localDate: string;
  today: string;
  status: CircadianIndicatorStatus;
  todayPending: boolean;
}): SleepHistoryVisualState {
  if (options.todayPending && options.localDate === options.today) {
    return 'hoje';
  }
  return visualStateFromIndicatorStatus(options.status);
}

export function circadianStatusHeadline(status: CircadianIndicatorStatus): string {
  if (status === 'favoravel') {
    return 'Rotina favorável';
  }
  if (status === 'desfavoravel') {
    return 'Rotina desfavorável';
  }
  if (status === 'atencao') {
    return 'Rotina em atenção';
  }
  return 'Sem dados suficientes';
}

export function parseGoalPercentLabel(label: string): number {
  const match = label.replace(',', '.').match(/-?\d+(?:\.\d+)?/);
  if (!match) {
    return 0;
  }
  const value = Number(match[0]);
  return Number.isFinite(value) ? Math.max(0, value) : 0;
}

export function historyDateLabel(localDate: string) {
  const [, month, day] = localDate.split('-');
  if (!month || !day) {
    return localDate;
  }
  return `${day}/${month}`;
}
