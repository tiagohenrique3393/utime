import { useMemo, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { CheckinGoldSlider } from '@/components/checkin-gold-slider';
import { PercentRing } from '@/components/progress-charts';
import { fonts, ui } from '@/constants/theme';
import { useModalGate } from '@/lib/modal-gate';
import {
  SLEEP_DESCRIPTORS,
  SLEEP_WAKE_FEELINGS,
  circadianStatus,
  circadianStatusLabel,
  parseClockToMinutes,
  toggleSleepDescriptor,
  type CircadianMorningLight,
  type CircadianRoutineFit,
  type SleepDescriptorId,
  type SleepExtras,
  type SleepWakeFeelingId,
} from '@/lib/sleep-extras';
import {
  DEFAULT_SLEEP_GOAL_HOURS,
  SLEEP_HOURS_MAX,
  SLEEP_HOURS_MIN,
  SLEEP_HOURS_STEP,
  SLEEP_QUALITY_MAX,
  SLEEP_QUALITY_MIN,
  clampSleepHours,
  formatSleepHours,
  sleepScore,
} from '@/lib/sleep-score';

const qualities = Array.from({ length: SLEEP_QUALITY_MAX - SLEEP_QUALITY_MIN + 1 }, (_, i) => i);
const hourMarks = [0, 2, 4, 6, 8, 10, 12] as const;

const circadianTone: Record<ReturnType<typeof circadianStatus>['status'], string> = {
  alinhado: '#3DDC84',
  atencao: '#E6C14A',
  irregular: '#E25B5B',
  insuficiente: '#8A8680',
};

function normalizeClock(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) {
    return null;
  }
  if (parseClockToMinutes(trimmed) == null) {
    return null;
  }
  const [h, m] = trimmed.split(':');
  return `${h.padStart(2, '0')}:${m.padStart(2, '0')}`;
}

export function SleepCheckinModal({
  visible,
  busy,
  notice,
  initialHours = 7.5,
  initialQuality = 8,
  initialNote = '',
  initialExtras,
  goalHours = DEFAULT_SLEEP_GOAL_HOURS,
  compareLabels,
  onSave,
  onDismiss,
  onGoalChange,
}: {
  visible: boolean;
  busy: boolean;
  notice: string;
  initialHours?: number;
  initialQuality?: number;
  initialNote?: string;
  initialExtras?: SleepExtras | null;
  goalHours?: number;
  /** Comparativos Free/Premium já calculados. */
  compareLabels?: readonly string[];
  onSave: (hours: number, quality: number, note: string, extras: SleepExtras) => void;
  onDismiss: () => void;
  onGoalChange?: (hours: number) => void;
}) {
  useModalGate(visible);
  const insets = useSafeAreaInsets();

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onDismiss} statusBarTranslucent>
      <View style={[styles.scrim, { paddingTop: Math.max(insets.top, 12), paddingBottom: Math.max(insets.bottom, 12) }]}>
        {visible ? (
          <SleepCheckinForm
            key={`${initialHours}-${initialQuality}-${goalHours}-${initialNote}`}
            busy={busy}
            notice={notice}
            initialHours={initialHours}
            initialQuality={initialQuality}
            initialNote={initialNote}
            initialExtras={initialExtras}
            goalHours={goalHours}
            compareLabels={compareLabels}
            onSave={onSave}
            onDismiss={onDismiss}
            onGoalChange={onGoalChange}
          />
        ) : null}
      </View>
    </Modal>
  );
}

function SleepCheckinForm({
  busy,
  notice,
  initialHours,
  initialQuality,
  initialNote,
  initialExtras,
  goalHours,
  compareLabels,
  onSave,
  onDismiss,
  onGoalChange,
}: {
  busy: boolean;
  notice: string;
  initialHours: number;
  initialQuality: number;
  initialNote: string;
  initialExtras?: SleepExtras | null;
  goalHours: number;
  compareLabels?: readonly string[];
  onSave: (hours: number, quality: number, note: string, extras: SleepExtras) => void;
  onDismiss: () => void;
  onGoalChange?: (hours: number) => void;
}) {
  const seededExtras = initialExtras ?? {
    descriptors: [],
    wakeFeeling: null,
    circadian: { bedtime: null, wakeTime: null, routineFit: null, morningLight: null },
  };
  const [hours, setHours] = useState(() => clampSleepHours(initialHours));
  const [quality, setQuality] = useState<number | null>(initialQuality);
  const [note, setNote] = useState(initialNote);
  const [goal, setGoal] = useState(() => clampSleepHours(goalHours || DEFAULT_SLEEP_GOAL_HOURS));
  const [editingGoal, setEditingGoal] = useState(false);
  const [draftGoal, setDraftGoal] = useState(() => clampSleepHours(goalHours || DEFAULT_SLEEP_GOAL_HOURS));
  const [descriptors, setDescriptors] = useState<SleepDescriptorId[]>(() => [...seededExtras.descriptors]);
  const [wakeFeeling, setWakeFeeling] = useState<SleepWakeFeelingId | null>(seededExtras.wakeFeeling);
  const [descriptorNotice, setDescriptorNotice] = useState('');
  const [circadianOpen, setCircadianOpen] = useState(false);
  const [bedtime, setBedtime] = useState(seededExtras.circadian.bedtime ?? '');
  const [wakeTime, setWakeTime] = useState(seededExtras.circadian.wakeTime ?? '');
  const [routineFit, setRoutineFit] = useState<CircadianRoutineFit>(seededExtras.circadian.routineFit);
  const [morningLight, setMorningLight] = useState<CircadianMorningLight>(seededExtras.circadian.morningLight);

  const previewScore = useMemo(
    () => (quality == null ? null : sleepScore(hours, quality, goal)),
    [goal, hours, quality],
  );

  const circadian = useMemo(
    () =>
      circadianStatus({
        bedtime: normalizeClock(bedtime),
        wakeTime: normalizeClock(wakeTime),
        routineFit,
        morningLight,
      }),
    [bedtime, morningLight, routineFit, wakeTime],
  );

  function commitGoal() {
    const next = clampSleepHours(draftGoal);
    if (next <= 0) {
      return;
    }
    setGoal(next);
    onGoalChange?.(next);
    setEditingGoal(false);
  }

  function onToggleDescriptor(id: SleepDescriptorId) {
    const result = toggleSleepDescriptor(descriptors, id);
    setDescriptors(result.selected);
    setDescriptorNotice(result.notice);
  }

  function buildExtras(): SleepExtras {
    return {
      descriptors,
      wakeFeeling,
      circadian: {
        bedtime: normalizeClock(bedtime),
        wakeTime: normalizeClock(wakeTime),
        routineFit,
        morningLight,
      },
    };
  }

  return (
    <View accessibilityViewIsModal style={styles.card}>
      <View style={styles.head}>
        <View style={styles.headCopy}>
          <Text style={styles.kicker}>Check-in inteligente do sono</Text>
          <Text style={styles.sub}>Registre seu sono e mantenha seu score em dia.</Text>
        </View>
        <Pressable accessibilityRole="button" accessibilityLabel="Fechar" onPress={onDismiss} style={styles.close}>
          <Text style={styles.closeLabel}>×</Text>
        </Pressable>
      </View>

      <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">
        <View style={styles.topMetrics}>
          <PercentRing percent={previewScore} size={96} caption="Score do sono" />
          <View style={styles.topMeta}>
            {(compareLabels && compareLabels.length > 0 ? compareLabels : ['Sem comparação']).map((label) => (
              <Text key={label} style={styles.topMetaCompare}>
                {label}
              </Text>
            ))}
          </View>
        </View>

        <View style={styles.metricsRow}>
          <View style={styles.hoursCard}>
            <Text style={styles.metricLabel}>Horas dormidas</Text>
            <Text style={styles.metricValue}>{formatSleepHours(hours)} h</Text>
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Editar meta diária de sono"
            onPress={() => {
              setDraftGoal(goal);
              setEditingGoal(true);
            }}
            style={styles.goalCard}>
            <Text style={styles.metricLabel}>Meta diária ◎</Text>
            <View style={styles.goalValueRow}>
              <Text style={styles.metricValue}>{formatSleepHours(goal)} h</Text>
              <Text style={styles.pencil}>✎</Text>
            </View>
          </Pressable>
        </View>

        <CheckinGoldSlider
          value={hours}
          min={SLEEP_HOURS_MIN}
          max={SLEEP_HOURS_MAX}
          step={SLEEP_HOURS_STEP}
          marks={hourMarks}
          formatMark={(value) => `${value}`}
          onChange={setHours}
          accessibilityLabel="Barra de horas dormidas de 0 a 12"
        />

        <Text style={styles.label}>Qualidade do seu sono?</Text>
        <View style={styles.qualityRow}>
          {qualities.map((value) => {
            const on = quality === value;
            return (
              <Pressable
                key={value}
                accessibilityRole="button"
                accessibilityState={{ selected: on }}
                onPress={() => setQuality(value)}
                style={[styles.quality, on && styles.qualityOn]}>
                <Text style={[styles.qualityLabel, on && styles.qualityLabelOn]}>{value}</Text>
              </Pressable>
            );
          })}
        </View>
        {previewScore != null ? (
          <Text style={styles.preview}>Prévia do score: {previewScore.toFixed(2).replace('.', ',')}%</Text>
        ) : null}

        <Text style={styles.label}>Como você descreveu seu sono hoje?</Text>
        <Text style={styles.help}>Até 3 opções.</Text>
        <View style={styles.tags}>
          {SLEEP_DESCRIPTORS.map((item) => {
            const on = descriptors.includes(item.id);
            return (
              <Pressable
                key={item.id}
                accessibilityRole="button"
                accessibilityState={{ selected: on }}
                onPress={() => onToggleDescriptor(item.id)}
                style={[styles.tag, on && styles.tagOn]}>
                <Text style={[styles.tagLabel, on && styles.tagLabelOn]}>{item.label}</Text>
              </Pressable>
            );
          })}
        </View>
        {descriptorNotice ? <Text style={styles.softNotice}>{descriptorNotice}</Text> : null}

        <Text style={styles.label}>Como você se sentiu ao acordar?</Text>
        <View style={styles.wakeRow}>
          {SLEEP_WAKE_FEELINGS.map((item) => {
            const on = wakeFeeling === item.id;
            return (
              <Pressable
                key={item.id}
                accessibilityRole="button"
                accessibilityState={{ selected: on }}
                onPress={() => setWakeFeeling(on ? null : item.id)}
                style={[styles.wakeCard, on && styles.wakeCardOn]}>
                <Text style={styles.wakeFace}>{item.face}</Text>
                <Text style={[styles.wakeLabel, on && styles.wakeLabelOn]}>{item.label}</Text>
              </Pressable>
            );
          })}
        </View>

        <Pressable
          accessibilityRole="button"
          accessibilityState={{ expanded: circadianOpen }}
          onPress={() => setCircadianOpen((open) => !open)}
          style={styles.circadianHead}>
          <View style={styles.circadianHeadCopy}>
            <Text style={styles.circadianTitle}>◷ Ritmo circadiano</Text>
            <Text style={styles.circadianHint}>Entenda a regularidade dos seus horários e do seu relógio biológico.</Text>
          </View>
          <View style={styles.circadianMeta}>
            <View style={[styles.statusPill, { borderColor: circadianTone[circadian.status] }]}>
              <Text style={[styles.statusPillLabel, { color: circadianTone[circadian.status] }]}>
                {circadianStatusLabel(circadian.status)}
              </Text>
            </View>
            <Text style={styles.chevron}>{circadianOpen ? '▲' : '▼'}</Text>
          </View>
        </Pressable>

        {circadianOpen ? (
          <View style={styles.circadianBody}>
            <Text style={styles.circadianExplain}>
              O ritmo circadiano é o relógio biológico do corpo, com duração aproximada de 24 horas. Horários regulares e a
              exposição à luz natural ajudam a sincronizar esse ritmo.
            </Text>

            <Text style={styles.fieldLabel}>Que horas você foi dormir?</Text>
            <TextInput
              value={bedtime}
              onChangeText={setBedtime}
              placeholder="23:00"
              placeholderTextColor="#6F6A62"
              style={styles.timeInput}
              keyboardType="numbers-and-punctuation"
              maxLength={5}
            />

            <Text style={styles.fieldLabel}>Que horas você acordou?</Text>
            <TextInput
              value={wakeTime}
              onChangeText={setWakeTime}
              placeholder="06:30"
              placeholderTextColor="#6F6A62"
              style={styles.timeInput}
              keyboardType="numbers-and-punctuation"
              maxLength={5}
            />

            <Text style={styles.fieldLabel}>Seu horário hoje ficou dentro da sua rotina?</Text>
            <View style={styles.choiceRow}>
              {(
                [
                  { id: 'sim' as const, label: 'Sim' },
                  { id: 'mais_cedo' as const, label: 'Mais cedo' },
                  { id: 'mais_tarde' as const, label: 'Mais tarde' },
                ] as const
              ).map((item) => {
                const on = routineFit === item.id;
                return (
                  <Pressable
                    key={item.id}
                    accessibilityRole="button"
                    accessibilityState={{ selected: on }}
                    onPress={() => setRoutineFit(on ? null : item.id)}
                    style={[styles.choice, on && styles.choiceOn]}>
                    <Text style={[styles.choiceLabel, on && styles.choiceLabelOn]}>
                      {on ? '✓ ' : ''}
                      {item.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <Text style={styles.fieldLabel}>Pegou luz natural pela manhã?</Text>
            <View style={styles.choiceRow}>
              {(
                [
                  { id: 'sim' as const, label: 'Sim' },
                  { id: 'nao' as const, label: 'Não' },
                ] as const
              ).map((item) => {
                const on = morningLight === item.id;
                return (
                  <Pressable
                    key={item.id}
                    accessibilityRole="button"
                    accessibilityState={{ selected: on }}
                    onPress={() => setMorningLight(on ? null : item.id)}
                    style={[styles.choice, on && styles.choiceOn]}>
                    <Text style={[styles.choiceLabel, on && styles.choiceLabelOn]}>
                      {on ? '✓ ' : ''}
                      {item.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <View style={styles.resultCard}>
              <Text style={styles.resultTitle}>Resultado do ritmo circadiano</Text>
              <View style={[styles.statusPill, { borderColor: circadianTone[circadian.status], alignSelf: 'flex-start' }]}>
                <Text style={[styles.statusPillLabel, { color: circadianTone[circadian.status] }]}>
                  {circadianStatusLabel(circadian.status)}
                </Text>
              </View>
              <Text style={styles.resultMessage}>{circadian.message}</Text>
            </View>
          </View>
        ) : null}

        <Text style={styles.label}>Observação (opcional)</Text>
        <TextInput
          value={note}
          onChangeText={setNote}
          placeholder="Ex.: dormi bem, acordei disposto, etc."
          placeholderTextColor="#6F6A62"
          style={styles.note}
          multiline
          maxLength={500}
        />

        {notice ? <Text style={styles.notice}>{notice}</Text> : null}
      </ScrollView>

      <Pressable
        accessibilityRole="button"
        accessibilityState={{ disabled: busy || quality == null }}
        disabled={busy || quality == null}
        onPress={() => quality != null && onSave(hours, quality, note, buildExtras())}
        style={[styles.primary, quality == null && styles.disabled]}>
        <Text style={styles.primaryLabel}>{busy ? 'Salvando' : 'Salvar check-in →'}</Text>
      </Pressable>
      <Pressable accessibilityRole="button" onPress={onDismiss} style={styles.secondary}>
        <Text style={styles.secondaryLabel}>Agora não</Text>
      </Pressable>

      <Modal visible={editingGoal} transparent animationType="fade" onRequestClose={() => setEditingGoal(false)}>
        <View style={styles.goalScrim}>
          <View style={styles.goalModal}>
            <Text style={styles.goalModalTitle}>Editar meta diária de sono</Text>
            <Text style={styles.help}>Meta atual: {formatSleepHours(goal)} h</Text>
            <CheckinGoldSlider
              value={draftGoal}
              min={SLEEP_HOURS_STEP}
              max={SLEEP_HOURS_MAX}
              step={SLEEP_HOURS_STEP}
              marks={[1, 4, 6, 8, 10, 12]}
              formatMark={(value) => `${value}`}
              onChange={setDraftGoal}
              accessibilityLabel="Nova meta diária de sono"
            />
            <Text style={styles.metricValue}>Novo valor: {formatSleepHours(draftGoal)} h</Text>
            <Pressable accessibilityRole="button" onPress={commitGoal} style={styles.primary}>
              <Text style={styles.primaryLabel}>Salvar meta</Text>
            </Pressable>
            <Pressable accessibilityRole="button" onPress={() => setEditingGoal(false)} style={styles.secondary}>
              <Text style={styles.secondaryLabel}>Cancelar</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  scrim: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.82)',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 14,
  },
  card: {
    width: '100%',
    maxWidth: 440,
    maxHeight: '94%',
    borderRadius: 22,
    borderWidth: 1,
    borderColor: '#E8C99B',
    backgroundColor: '#070707',
    paddingBottom: 12,
    paddingHorizontal: 14,
  },
  head: { flexDirection: 'row', alignItems: 'flex-start', paddingTop: 14, gap: 8 },
  headCopy: { flex: 1, minWidth: 0 },
  kicker: {
    color: '#FFFFFF',
    fontFamily: fonts.display,
    fontSize: 16,
    letterSpacing: 0.7,
    textTransform: 'uppercase',
  },
  sub: {
    marginTop: 4,
    color: ui.champagne,
    fontFamily: fonts.text,
    fontSize: 12,
    lineHeight: 16,
  },
  close: { width: 32, height: 32, alignItems: 'center', justifyContent: 'center' },
  closeLabel: { color: '#FFFFFF', fontSize: 22, lineHeight: 24 },
  scroll: { marginTop: 8 },
  scrollContent: { paddingBottom: 8 },
  topMetrics: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 4 },
  topMeta: { flex: 1, minWidth: 0, gap: 4 },
  topMetaCompare: {
    color: '#3DDC84',
    fontFamily: fonts.display,
    fontSize: 12,
    letterSpacing: 0.4,
    textTransform: 'uppercase',
  },
  metricsRow: { flexDirection: 'row', gap: 8, marginTop: 12 },
  hoursCard: {
    flex: 1,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(232,201,155,0.35)',
    backgroundColor: 'rgba(10,10,10,0.92)',
    paddingHorizontal: 12,
    paddingVertical: 10,
    gap: 4,
  },
  goalCard: {
    flex: 1,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(230,193,74,0.55)',
    backgroundColor: 'rgba(10,10,10,0.92)',
    paddingHorizontal: 12,
    paddingVertical: 10,
    gap: 4,
  },
  metricLabel: {
    color: ui.muted,
    fontFamily: fonts.display,
    fontSize: 10,
    letterSpacing: 0.6,
    textTransform: 'uppercase',
  },
  metricValue: { color: '#F5E6B8', fontFamily: fonts.display, fontSize: 20 },
  goalValueRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  pencil: { color: ui.champagne, fontSize: 14 },
  label: {
    marginTop: 16,
    color: ui.text,
    fontFamily: fonts.display,
    fontSize: 12,
    letterSpacing: 0.6,
    textTransform: 'uppercase',
  },
  help: { marginTop: 4, color: ui.muted, fontFamily: fonts.text, fontSize: 12, lineHeight: 16 },
  qualityRow: { marginTop: 10, flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  quality: {
    width: 30,
    height: 36,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: 'rgba(243,239,232,0.18)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  qualityOn: { borderColor: '#E8C99B', backgroundColor: 'rgba(232,201,155,0.18)' },
  qualityLabel: { color: ui.muted, fontFamily: fonts.display, fontSize: 13 },
  qualityLabelOn: { color: ui.champagne },
  preview: {
    marginTop: 8,
    color: ui.champagne,
    fontFamily: fonts.display,
    fontSize: 11,
    letterSpacing: 0.4,
    textTransform: 'uppercase',
  },
  tags: { marginTop: 10, flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  tag: {
    borderRadius: 999,
    borderWidth: 1,
    borderColor: 'rgba(243,239,232,0.18)',
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  tagOn: { borderColor: '#E8C99B', backgroundColor: 'rgba(232,201,155,0.14)' },
  tagLabel: { color: ui.muted, fontFamily: fonts.display, fontSize: 11, textTransform: 'uppercase' },
  tagLabelOn: { color: ui.champagne },
  softNotice: { marginTop: 6, color: ui.champagne, fontFamily: fonts.text, fontSize: 12 },
  wakeRow: { marginTop: 10, flexDirection: 'row', gap: 6 },
  wakeCard: {
    flex: 1,
    minWidth: 0,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(243,239,232,0.16)',
    backgroundColor: 'rgba(10,10,10,0.9)',
    paddingVertical: 8,
    paddingHorizontal: 4,
    alignItems: 'center',
    gap: 4,
  },
  wakeCardOn: { borderColor: '#E8C99B', backgroundColor: 'rgba(232,201,155,0.14)' },
  wakeFace: { fontSize: 20, lineHeight: 24 },
  wakeLabel: {
    color: ui.muted,
    fontFamily: fonts.display,
    fontSize: 9,
    letterSpacing: 0.2,
    textAlign: 'center',
    textTransform: 'uppercase',
  },
  wakeLabelOn: { color: ui.champagne },
  circadianHead: {
    marginTop: 16,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(232,201,155,0.4)',
    backgroundColor: 'rgba(10,10,10,0.92)',
    paddingHorizontal: 12,
    paddingVertical: 12,
    flexDirection: 'row',
    gap: 10,
    alignItems: 'center',
  },
  circadianHeadCopy: { flex: 1, minWidth: 0, gap: 4 },
  circadianTitle: {
    color: ui.text,
    fontFamily: fonts.display,
    fontSize: 13,
    letterSpacing: 0.5,
    textTransform: 'uppercase',
  },
  circadianHint: { color: ui.muted, fontFamily: fonts.text, fontSize: 12, lineHeight: 16 },
  circadianMeta: { alignItems: 'flex-end', gap: 6 },
  chevron: { color: ui.champagne, fontSize: 12 },
  statusPill: {
    borderRadius: 999,
    borderWidth: 1,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  statusPillLabel: { fontFamily: fonts.display, fontSize: 9, letterSpacing: 0.4 },
  circadianBody: {
    marginTop: 8,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(232,201,155,0.28)',
    backgroundColor: 'rgba(8,8,8,0.95)',
    paddingHorizontal: 12,
    paddingVertical: 12,
    gap: 4,
  },
  circadianExplain: { color: ui.muted, fontFamily: fonts.text, fontSize: 12, lineHeight: 17, marginBottom: 6 },
  fieldLabel: {
    marginTop: 10,
    color: ui.text,
    fontFamily: fonts.display,
    fontSize: 11,
    letterSpacing: 0.5,
    textTransform: 'uppercase',
  },
  timeInput: {
    marginTop: 6,
    minHeight: 42,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(232,201,155,0.35)',
    backgroundColor: '#0A0A0A',
    color: ui.text,
    fontFamily: fonts.display,
    fontSize: 16,
    paddingHorizontal: 12,
  },
  choiceRow: { marginTop: 8, flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  choice: {
    borderRadius: 999,
    borderWidth: 1,
    borderColor: 'rgba(243,239,232,0.18)',
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  choiceOn: { borderColor: '#E8C99B', backgroundColor: 'rgba(232,201,155,0.14)' },
  choiceLabel: { color: ui.muted, fontFamily: fonts.display, fontSize: 12, textTransform: 'uppercase' },
  choiceLabelOn: { color: ui.champagne },
  resultCard: {
    marginTop: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(232,201,155,0.3)',
    padding: 12,
    gap: 8,
  },
  resultTitle: {
    color: ui.text,
    fontFamily: fonts.display,
    fontSize: 11,
    letterSpacing: 0.6,
    textTransform: 'uppercase',
  },
  resultMessage: { color: ui.muted, fontFamily: fonts.text, fontSize: 12, lineHeight: 16 },
  note: {
    marginTop: 8,
    minHeight: 64,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(232,201,155,0.35)',
    backgroundColor: '#0A0A0A',
    color: ui.text,
    fontFamily: fonts.text,
    fontSize: 14,
    paddingHorizontal: 12,
    paddingVertical: 10,
    textAlignVertical: 'top',
  },
  notice: { marginTop: 10, color: '#E7B4B4', fontFamily: fonts.text, fontSize: 13, textAlign: 'center' },
  primary: {
    marginTop: 10,
    minHeight: 48,
    borderRadius: 999,
    backgroundColor: '#E8C99B',
    alignItems: 'center',
    justifyContent: 'center',
  },
  disabled: { opacity: 0.45 },
  primaryLabel: {
    color: '#141210',
    fontFamily: fonts.display,
    fontSize: 15,
    letterSpacing: 0.6,
    textTransform: 'uppercase',
  },
  secondary: {
    marginTop: 8,
    minHeight: 42,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: 'rgba(243,239,232,0.28)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryLabel: {
    color: '#FFFFFF',
    fontFamily: fonts.display,
    fontSize: 13,
    letterSpacing: 0.8,
    textTransform: 'uppercase',
  },
  goalScrim: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.72)',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
  },
  goalModal: {
    width: '100%',
    maxWidth: 360,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#E8C99B',
    backgroundColor: '#070707',
    padding: 16,
    gap: 8,
  },
  goalModalTitle: {
    color: ui.text,
    fontFamily: fonts.display,
    fontSize: 15,
    letterSpacing: 0.6,
    textTransform: 'uppercase',
  },
});
