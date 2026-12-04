/** Campos complementares do check-in de sono (não alteram o score principal). */

export const SLEEP_DESCRIPTORS = [
  { id: 'acordei_disposto', label: 'Acordei disposto' },
  { id: 'sono_continuo', label: 'Sono contínuo' },
  { id: 'sono_leve', label: 'Sono leve' },
  { id: 'sono_interrompido', label: 'Sono interrompido' },
  { id: 'acordei_cansado', label: 'Acordei cansado' },
  { id: 'dormi_bem', label: 'Dormi bem' },
] as const;

export type SleepDescriptorId = (typeof SLEEP_DESCRIPTORS)[number]['id'];

const contradictoryPairs: readonly [SleepDescriptorId, SleepDescriptorId][] = [
  ['acordei_disposto', 'acordei_cansado'],
  ['sono_continuo', 'sono_interrompido'],
  ['dormi_bem', 'acordei_cansado'],
];

export function sanitizeSleepDescriptors(values: readonly string[] | null | undefined): SleepDescriptorId[] {
  const allowed = new Set(SLEEP_DESCRIPTORS.map((item) => item.id));
  const out: SleepDescriptorId[] = [];
  for (const value of values ?? []) {
    if (!allowed.has(value as SleepDescriptorId)) {
      continue;
    }
    if (out.includes(value as SleepDescriptorId)) {
      continue;
    }
    if (out.length >= 3) {
      break;
    }
    out.push(value as SleepDescriptorId);
  }
  return out;
}

/** Remove pares claramente contraditórios ao adicionar uma opção. */
export function toggleSleepDescriptor(
  current: readonly SleepDescriptorId[],
  nextId: SleepDescriptorId,
): { selected: SleepDescriptorId[]; notice: string } {
  if (current.includes(nextId)) {
    return { selected: current.filter((id) => id !== nextId), notice: '' };
  }
  if (current.length >= 3) {
    return { selected: [...current], notice: 'Escolha até 3 opções.' };
  }
  let selected = [...current, nextId];
  let notice = '';
  for (const [a, b] of contradictoryPairs) {
    if (selected.includes(a) && selected.includes(b)) {
      const drop = nextId === a ? b : a;
      selected = selected.filter((id) => id !== drop);
      notice = 'Opções conflitantes foram ajustadas.';
    }
  }
  return { selected: sanitizeSleepDescriptors(selected), notice };
}

export const SLEEP_WAKE_FEELINGS = [
  { id: 'muito_cansado', label: 'Muito cansado', face: '😫' },
  { id: 'cansado', label: 'Cansado', face: '😕' },
  { id: 'neutro', label: 'Neutro', face: '😐' },
  { id: 'bem', label: 'Bem', face: '🙂' },
  { id: 'muito_bem', label: 'Muito bem', face: '😄' },
] as const;

export type SleepWakeFeelingId = (typeof SLEEP_WAKE_FEELINGS)[number]['id'];

export function sanitizeWakeFeeling(value: string | null | undefined): SleepWakeFeelingId | null {
  return SLEEP_WAKE_FEELINGS.some((item) => item.id === value) ? (value as SleepWakeFeelingId) : null;
}

export type CircadianRoutineFit = 'sim' | 'mais_cedo' | 'mais_tarde' | null;
export type CircadianMorningLight = 'sim' | 'nao' | null;
export type SleepYesNo = 'sim' | 'nao' | null;

export type CircadianInput = {
  bedtime: string | null;
  wakeTime: string | null;
  routineFit: CircadianRoutineFit;
  morningLight: CircadianMorningLight;
  daylightExposure?: SleepYesNo;
  intenseLightBeforeSleep?: SleepYesNo;
  nightShiftOrJetLag?: SleepYesNo;
  daytimeSleepiness?: SleepYesNo;
  estimatedHours?: number | null;
  manualOverrideHours?: number | null;
  version?: number | null;
};

export type CircadianStatus = 'alinhado' | 'atencao' | 'irregular' | 'insuficiente';
export type CircadianIndicatorStatus = 'favoravel' | 'atencao' | 'desfavoravel' | 'neutro';

export type CircadianHistoryEntry = {
  localDate: string;
  hours: number;
  quality: number;
  descriptors: readonly SleepDescriptorId[];
  wakeFeeling: SleepWakeFeelingId | null;
  circadian: CircadianInput;
};

export type CircadianCardState = {
  label: string;
  value: string;
  tone: CircadianIndicatorStatus;
};

export type CircadianIndicator = {
  status: CircadianIndicatorStatus;
  title: string;
  message: string;
  favorableDays: number | null;
  cards: {
    duration: CircadianCardState;
    goal: CircadianCardState;
    schedule: CircadianCardState;
    quality: CircadianCardState;
  };
};

type CircadianHistoryResult = {
  localDate: string;
  indicator: CircadianIndicator;
};

export function parseClockToMinutes(value: string | null | undefined): number | null {
  if (!value || !/^\d{1,2}:\d{2}$/.test(value)) {
    return null;
  }
  const [h, m] = value.split(':').map(Number);
  if (!Number.isFinite(h) || !Number.isFinite(m) || h < 0 || h > 23 || m < 0 || m > 59) {
    return null;
  }
  return h * 60 + m;
}

export function sleepDurationFromClock(bedtime: string | null | undefined, wakeTime: string | null | undefined) {
  const bed = parseClockToMinutes(bedtime);
  const wake = parseClockToMinutes(wakeTime);
  if (bed == null || wake == null) {
    return null;
  }
  if (bed === wake) {
    return 0;
  }
  if (wake > bed) {
    return wake - bed;
  }
  return 24 * 60 - bed + wake;
}

export function formatSleepDuration(minutes: number | null | undefined) {
  if (minutes == null || !Number.isFinite(minutes)) {
    return '—';
  }
  const safe = Math.max(0, Math.round(minutes));
  const hours = Math.floor(safe / 60);
  const mins = safe % 60;
  return `${hours}h ${String(mins).padStart(2, '0')}min`;
}

function median(values: readonly number[]) {
  if (values.length === 0) {
    return null;
  }
  const sorted = [...values].sort((left, right) => left - right);
  const center = Math.floor(sorted.length / 2);
  if (sorted.length % 2 === 1) {
    return sorted[center] ?? null;
  }
  return Math.round(((sorted[center - 1] ?? 0) + (sorted[center] ?? 0)) / 2);
}

function circularClockDistance(a: number, b: number) {
  const diff = Math.abs(a - b);
  return Math.min(diff, 24 * 60 - diff);
}

function scheduleTone(input: CircadianInput, history: readonly CircadianHistoryEntry[]) {
  const bed = parseClockToMinutes(input.bedtime);
  const wake = parseClockToMinutes(input.wakeTime);
  if (bed == null || wake == null) {
    return {
      tone: 'neutro' as CircadianIndicatorStatus,
      label: 'Pouco histórico',
      message: 'Ainda faltam horários suficientes para comparar sua rotina.',
    };
  }
  const previous = history
    .map((row) => ({
      bed: parseClockToMinutes(row.circadian.bedtime),
      wake: parseClockToMinutes(row.circadian.wakeTime),
    }))
    .filter((row): row is { bed: number; wake: number } => row.bed != null && row.wake != null)
    .slice(-7);
  if (previous.length < 3) {
    return {
      tone: 'neutro' as CircadianIndicatorStatus,
      label: 'Histórico curto',
      message: 'Com mais alguns registros fica possível medir a regularidade dos horários.',
    };
  }
  const bedMedian = median(previous.map((row) => row.bed));
  const wakeMedian = median(previous.map((row) => row.wake));
  if (bedMedian == null || wakeMedian == null) {
    return {
      tone: 'neutro' as CircadianIndicatorStatus,
      label: 'Pouco histórico',
      message: 'Ainda faltam horários suficientes para comparar sua rotina.',
    };
  }
  const bedDrift = circularClockDistance(bed, bedMedian);
  const wakeDrift = circularClockDistance(wake, wakeMedian);
  const maxDrift = Math.max(bedDrift, wakeDrift);
  if (maxDrift <= 90) {
    return {
      tone: 'favoravel' as CircadianIndicatorStatus,
      label: 'Dentro da rotina',
      message: 'Seus horários ficaram próximos da sua rotina recente.',
    };
  }
  if (maxDrift <= 150) {
    return {
      tone: 'atencao' as CircadianIndicatorStatus,
      label: 'Leve variação',
      message: 'Seu horário saiu um pouco do padrão recente.',
    };
  }
  return {
    tone: 'desfavoravel' as CircadianIndicatorStatus,
    label: 'Fora da rotina',
    message: 'Os horários de dormir e acordar ficaram bem fora do seu padrão recente.',
  };
}

function deriveRecordedHours(input: CircadianInput, fallbackHours: number) {
  if (input.manualOverrideHours != null && Number.isFinite(input.manualOverrideHours)) {
    return input.manualOverrideHours;
  }
  if (input.estimatedHours != null && Number.isFinite(input.estimatedHours)) {
    return input.estimatedHours;
  }
  return fallbackHours;
}

function qualityTone(
  quality: number,
  descriptors: readonly SleepDescriptorId[],
  wakeFeeling: SleepWakeFeelingId | null,
) {
  const interrupted = descriptors.includes('sono_interrompido');
  const continuous = descriptors.includes('sono_continuo') || descriptors.includes('dormi_bem');
  const tired = wakeFeeling === 'muito_cansado' || wakeFeeling === 'cansado' || descriptors.includes('acordei_cansado');
  const good = wakeFeeling === 'bem' || wakeFeeling === 'muito_bem' || descriptors.includes('acordei_disposto');
  if (quality <= 3 || (interrupted && tired)) {
    return { tone: 'desfavoravel' as CircadianIndicatorStatus, label: 'Sono interrompido', message: 'Seu sono foi percebido como leve ou fragmentado.' };
  }
  if (quality >= 8 && continuous && good) {
    return { tone: 'favoravel' as CircadianIndicatorStatus, label: 'Sono estável', message: 'A qualidade percebida do sono foi boa e consistente.' };
  }
  if (quality >= 6 && !tired) {
    return { tone: 'atencao' as CircadianIndicatorStatus, label: 'Sono regular', message: 'A qualidade do sono ficou aceitável, mas ainda com espaço para melhorar.' };
  }
  return { tone: 'atencao' as CircadianIndicatorStatus, label: 'Qualidade em atenção', message: 'A forma como você acordou sugere observar a qualidade do descanso.' };
}

export function circadianIndicator(input: {
  hours: number;
  goalHours: number;
  quality: number;
  descriptors: readonly SleepDescriptorId[];
  wakeFeeling: SleepWakeFeelingId | null;
  circadian: CircadianInput;
  history?: readonly CircadianHistoryEntry[];
}) {
  const history = input.history ?? [];
  const recordedHours = deriveRecordedHours(input.circadian, input.hours);
  const durationTone =
    recordedHours < 4
      ? ('desfavoravel' as CircadianIndicatorStatus)
      : recordedHours < Math.max(6, input.goalHours * 0.75)
        ? ('atencao' as CircadianIndicatorStatus)
        : ('favoravel' as CircadianIndicatorStatus);
  const goalPercent = input.goalHours > 0 ? Math.round((recordedHours / input.goalHours) * 100) : 0;
  const schedule = scheduleTone(input.circadian, history);
  const quality = qualityTone(input.quality, input.descriptors, input.wakeFeeling);
  const daylightExposure = input.circadian.daylightExposure ?? input.circadian.morningLight ?? null;
  const adverse = [
    daylightExposure === 'nao',
    input.circadian.intenseLightBeforeSleep === 'sim',
    input.circadian.nightShiftOrJetLag === 'sim',
    input.circadian.daytimeSleepiness === 'sim',
  ].filter(Boolean).length;

  const knownSignals =
    Number.isFinite(recordedHours) ||
    input.quality > 0 ||
    daylightExposure != null ||
    input.circadian.intenseLightBeforeSleep != null ||
    input.circadian.nightShiftOrJetLag != null ||
    input.circadian.daytimeSleepiness != null ||
    parseClockToMinutes(input.circadian.bedtime) != null ||
    parseClockToMinutes(input.circadian.wakeTime) != null;

  let status: CircadianIndicatorStatus = 'neutro';
  let title = 'Sem dados suficientes';
  let message = 'Complete mais registros para enxergar um padrão dos seus hábitos de sono.';
  if (knownSignals) {
    if (durationTone === 'desfavoravel' || (schedule.tone === 'desfavoravel' && adverse >= 1) || adverse >= 3) {
      status = 'desfavoravel';
      title = 'Rotina desfavorável';
      message = `Você dormiu ${formatSleepDuration(Math.round(recordedHours * 60))}. Priorize recuperar seu sono.`;
    } else if (
      durationTone === 'favoravel' &&
      quality.tone !== 'desfavoravel' &&
      schedule.tone !== 'desfavoravel' &&
      adverse === 0
    ) {
      status = 'favoravel';
      title = 'Rotina favorável';
      message = 'Seu registro mostra um conjunto de hábitos mais alinhados para a noite de hoje.';
    } else {
      status = 'atencao';
      title = 'Rotina em atenção';
      message = 'Há sinais comportamentais para observar no próximo sono, sem caráter diagnóstico.';
    }
  }

  return {
    status,
    title,
    message,
    favorableDays: null,
    cards: {
      duration: {
        label: 'Duração',
        value: `${new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 1, minimumFractionDigits: Number.isInteger(recordedHours) ? 0 : 1 }).format(recordedHours)}h`,
        tone: durationTone,
      },
      goal: {
        label: 'Meta de sono',
        value: `${Math.max(0, goalPercent)}%`,
        tone: durationTone,
      },
      schedule: {
        label: 'Horários',
        value: schedule.label,
        tone: schedule.tone,
      },
      quality: {
        label: 'Qualidade',
        value: quality.label,
        tone: quality.tone,
      },
    },
  } satisfies CircadianIndicator;
}

export function buildCircadianHistory(rows: readonly CircadianHistoryEntry[], goalHours: number) {
  const ordered = [...rows].sort((left, right) => (left.localDate < right.localDate ? -1 : left.localDate > right.localDate ? 1 : 0));
  return ordered.map((row, index) => {
    const history = ordered.slice(Math.max(0, index - 7), index);
    const indicator = circadianIndicator({
      hours: row.hours,
      goalHours,
      quality: row.quality,
      descriptors: row.descriptors,
      wakeFeeling: row.wakeFeeling,
      circadian: row.circadian,
      history,
    });
    return { localDate: row.localDate, indicator };
  });
}

function shiftDate(dateKey: string, deltaDays: number) {
  const [year, month, day] = dateKey.split('-').map(Number);
  const next = new Date(Date.UTC(year, month - 1, day + deltaDays));
  return `${next.getUTCFullYear()}-${String(next.getUTCMonth() + 1).padStart(2, '0')}-${String(next.getUTCDate()).padStart(2, '0')}`;
}

export function buildCircadianHistoryWindow(rows: readonly CircadianHistoryEntry[], goalHours: number, endDate: string): CircadianHistoryResult[] {
  const ordered = [...rows].sort((left, right) => (left.localDate < right.localDate ? -1 : left.localDate > right.localDate ? 1 : 0));
  const byDate = new Map(ordered.map((row) => [row.localDate, row]));
  const out: CircadianHistoryResult[] = [];
  const priorRecorded: CircadianHistoryEntry[] = [];
  for (let offset = 6; offset >= 0; offset -= 1) {
    const localDate = shiftDate(endDate, -offset);
    const row = byDate.get(localDate);
    if (!row) {
      out.push({
        localDate,
        indicator: {
          status: 'neutro',
          title: 'Sem registro',
          message: 'Não houve registro confiável de sono neste dia.',
          favorableDays: null,
          cards: {
            duration: { label: 'Duração', value: '—', tone: 'neutro' },
            goal: { label: 'Meta de sono', value: '—', tone: 'neutro' },
            schedule: { label: 'Horários', value: 'Sem registro', tone: 'neutro' },
            quality: { label: 'Qualidade', value: 'Sem registro', tone: 'neutro' },
          },
        },
      });
      continue;
    }
    const indicator = circadianIndicator({
      hours: row.hours,
      goalHours,
      quality: row.quality,
      descriptors: row.descriptors,
      wakeFeeling: row.wakeFeeling,
      circadian: row.circadian,
      history: priorRecorded.slice(-7),
    });
    out.push({ localDate, indicator });
    priorRecorded.push(row);
  }
  return out;
}

/** Estimativa comportamental — não é medição fisiológica. */
export function circadianStatus(input: CircadianInput): { status: CircadianStatus; message: string } {
  const bed = parseClockToMinutes(input.bedtime);
  const wake = parseClockToMinutes(input.wakeTime);
  const hasTimes = bed != null && wake != null;
  const hasRoutine = input.routineFit != null;
  if (!hasTimes && !hasRoutine) {
    return {
      status: 'insuficiente',
      message: 'Continue registrando seu sono para conhecer melhor sua rotina.',
    };
  }
  if (input.routineFit === 'mais_tarde' || input.routineFit === 'mais_cedo') {
    if (input.routineFit === 'mais_tarde' && input.morningLight === 'nao') {
      return {
        status: 'irregular',
        message: 'Seus horários saíram da rotina habitual. Tente recuperar a regularidade nos próximos dias.',
      };
    }
    return {
      status: 'atencao',
      message: 'Seu horário ficou fora da rotina habitual. Observe se isso se repete.',
    };
  }
  if (input.routineFit === 'sim' || hasTimes) {
    return {
      status: 'alinhado',
      message: 'Seus horários estiveram próximos da sua rotina habitual.',
    };
  }
  return {
    status: 'insuficiente',
    message: 'Continue registrando seu sono para conhecer melhor sua rotina.',
  };
}

export function circadianStatusLabel(status: CircadianStatus) {
  switch (status) {
    case 'alinhado':
      return 'ALINHADO';
    case 'atencao':
      return 'ATENÇÃO';
    case 'irregular':
      return 'ROTINA IRREGULAR';
    case 'insuficiente':
      return 'DADOS INSUFICIENTES';
  }
}

export type SleepExtras = {
  descriptors: SleepDescriptorId[];
  wakeFeeling: SleepWakeFeelingId | null;
  circadian: CircadianInput;
};

export function emptySleepExtras(): SleepExtras {
  return {
    descriptors: [],
    wakeFeeling: null,
    circadian: {
      bedtime: null,
      wakeTime: null,
      routineFit: null,
      morningLight: null,
      daylightExposure: null,
      intenseLightBeforeSleep: null,
      nightShiftOrJetLag: null,
      daytimeSleepiness: null,
      estimatedHours: null,
      manualOverrideHours: null,
      version: 2,
    },
  };
}
