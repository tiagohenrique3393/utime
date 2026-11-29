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

export type CircadianInput = {
  bedtime: string | null;
  wakeTime: string | null;
  routineFit: CircadianRoutineFit;
  morningLight: CircadianMorningLight;
};

export type CircadianStatus = 'alinhado' | 'atencao' | 'irregular' | 'insuficiente';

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
    circadian: { bedtime: null, wakeTime: null, routineFit: null, morningLight: null },
  };
}
