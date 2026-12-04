import { useMemo, useState } from 'react';
import { LayoutAnimation, Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { CheckinGoldSlider } from '@/components/checkin-gold-slider';
import { CircleMark } from '@/components/circle-icons';
import { fonts, ui } from '@/constants/theme';
import { todayKey } from '@/lib/habit-day';
import { useModalGate } from '@/lib/modal-gate';
import {
  SLEEP_DESCRIPTORS,
  SLEEP_WAKE_FEELINGS,
  buildCircadianHistoryWindow,
  circadianIndicator,
  circadianStatus,
  circadianStatusLabel,
  emptySleepExtras,
  formatSleepDuration,
  parseClockToMinutes,
  sleepDurationFromClock,
  toggleSleepDescriptor,
  type CircadianHistoryEntry,
  type CircadianMorningLight,
  type CircadianRoutineFit,
  type CircadianIndicatorStatus,
  type SleepDescriptorId,
  type SleepExtras,
  type SleepWakeFeelingId,
  type SleepYesNo,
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
  recentHistory,
  goalHours = DEFAULT_SLEEP_GOAL_HOURS,
  initialCircadianOpen = false,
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
  recentHistory?: readonly CircadianHistoryEntry[];
  goalHours?: number;
  initialCircadianOpen?: boolean;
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
            recentHistory={recentHistory}
            goalHours={goalHours}
            initialCircadianOpen={initialCircadianOpen}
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
  recentHistory,
  goalHours,
  initialCircadianOpen,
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
  recentHistory?: readonly CircadianHistoryEntry[];
  goalHours: number;
  initialCircadianOpen: boolean;
  compareLabels?: readonly string[];
  onSave: (hours: number, quality: number, note: string, extras: SleepExtras) => void;
  onDismiss: () => void;
  onGoalChange?: (hours: number) => void;
}) {
  const seededExtras = initialExtras ?? {
    descriptors: [],
    wakeFeeling: null,
    circadian: emptySleepExtras().circadian,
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
  const [circadianOpen, setCircadianOpen] = useState(initialCircadianOpen);
  const [bedtime, setBedtime] = useState(seededExtras.circadian.bedtime ?? '');
  const [wakeTime, setWakeTime] = useState(seededExtras.circadian.wakeTime ?? '');
  const routineFit = seededExtras.circadian.routineFit as CircadianRoutineFit;
  const [morningLight, setMorningLight] = useState<CircadianMorningLight>(seededExtras.circadian.morningLight);
  const [daylightExposure, setDaylightExposure] = useState<SleepYesNo>(
    seededExtras.circadian.daylightExposure ?? seededExtras.circadian.morningLight ?? null,
  );
  const [intenseLightBeforeSleep, setIntenseLightBeforeSleep] = useState<SleepYesNo>(seededExtras.circadian.intenseLightBeforeSleep ?? null);
  const [nightShiftOrJetLag, setNightShiftOrJetLag] = useState<SleepYesNo>(seededExtras.circadian.nightShiftOrJetLag ?? null);
  const [daytimeSleepiness, setDaytimeSleepiness] = useState<SleepYesNo>(seededExtras.circadian.daytimeSleepiness ?? null);
  const [manualOverride, setManualOverride] = useState(Boolean(seededExtras.circadian.manualOverrideHours != null));

  const estimatedMinutes = useMemo(() => sleepDurationFromClock(normalizeClock(bedtime), normalizeClock(wakeTime)), [bedtime, wakeTime]);
  const estimatedHours = useMemo(() => (estimatedMinutes == null ? null : Math.round((estimatedMinutes / 60) * 100) / 100), [estimatedMinutes]);

  const previewScore = useMemo(() => (quality == null ? null : sleepScore(hours, quality, goal)), [goal, hours, quality]);

  const circadianInput = useMemo(
    () => ({
      bedtime: normalizeClock(bedtime),
      wakeTime: normalizeClock(wakeTime),
      routineFit,
      morningLight,
      daylightExposure,
      intenseLightBeforeSleep,
      nightShiftOrJetLag,
      daytimeSleepiness,
      estimatedHours,
      manualOverrideHours: manualOverride ? hours : null,
      version: 2,
    }),
    [bedtime, wakeTime, routineFit, morningLight, daylightExposure, intenseLightBeforeSleep, nightShiftOrJetLag, daytimeSleepiness, estimatedHours, manualOverride, hours],
  );

  const circadian = useMemo(() => circadianStatus(circadianInput), [circadianInput]);
  const indicator = useMemo(
    () =>
      circadianIndicator({
        hours,
        goalHours: goal,
        quality: quality ?? 0,
        descriptors,
        wakeFeeling,
        circadian: circadianInput,
        history: recentHistory ?? [],
      }),
    [circadianInput, descriptors, goal, hours, quality, recentHistory, wakeFeeling],
  );
  const history = useMemo(() => buildCircadianHistoryWindow(recentHistory ?? [], goal, todayKey()), [goal, recentHistory]);
  const favorableCount = history.filter((row) => row.indicator.status === 'favoravel').length;
  const [selectedHistoryDay, setSelectedHistoryDay] = useState<string | null>(null);
  const selectedHistory = history.find((row) => row.localDate === selectedHistoryDay) ?? history[history.length - 1] ?? null;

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
      circadian: circadianInput,
    };
  }

  function adjustClock(current: string, deltaMinutes: number, fallback: string) {
    const base = parseClockToMinutes(current) ?? parseClockToMinutes(fallback) ?? 0;
    const next = (base + deltaMinutes + 24 * 60) % (24 * 60);
    const hh = String(Math.floor(next / 60)).padStart(2, '0');
    const mm = String(next % 60).padStart(2, '0');
    return `${hh}:${mm}`;
  }

  function syncHoursFromTimes(nextBedtime: string, nextWakeTime: string) {
    if (manualOverride) {
      return;
    }
    const nextMinutes = sleepDurationFromClock(normalizeClock(nextBedtime), normalizeClock(nextWakeTime));
    if (nextMinutes == null) {
      return;
    }
    setHours(clampSleepHours(nextMinutes / 60));
  }

  function toneColors(tone: CircadianIndicatorStatus) {
    if (tone === 'favoravel') return { border: '#2EC972', fill: 'rgba(46,201,114,0.16)', text: '#63F59E' };
    if (tone === 'desfavoravel') return { border: '#E55A5A', fill: 'rgba(229,90,90,0.15)', text: '#FF8080' };
    if (tone === 'atencao') return { border: '#E6C14A', fill: 'rgba(230,193,74,0.16)', text: '#FFD665' };
    return { border: 'rgba(232,201,155,0.3)', fill: 'rgba(255,255,255,0.03)', text: '#D5CFBF' };
  }

  function compareTone(label: string) {
    if (/↘|−|-/.test(label)) {
      return '#FF8080';
    }
    if (/↗|\+/.test(label)) {
      return '#3DDC84';
    }
    return '#D8D1C0';
  }

  return (
    <View accessibilityViewIsModal style={styles.card}>
      <View style={styles.head}>
        <View style={styles.headCopy}>
          <Text style={styles.kicker}>Check-in inteligente do sono</Text>
          <Text style={styles.sub}>Registre seu sono, avalie sua qualidade e mantenha seu ritmo em dia.</Text>
        </View>
        <Pressable accessibilityRole="button" accessibilityLabel="Fechar" onPress={onDismiss} style={styles.close}>
          <Text style={styles.closeLabel}>×</Text>
        </Pressable>
      </View>

      <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">
        <View style={styles.heroCard}>
          <View style={styles.heroRow}>
            <View style={styles.hoursHero}>
              <View style={styles.metricBadge}>
                <Text style={styles.metricBadgeIcon}>🛏</Text>
                <Text style={styles.metricLabel}>Horas dormidas</Text>
              </View>
              <Text style={styles.hoursHeroValue}>{formatSleepDuration(Math.round(hours * 60))}</Text>
              {estimatedHours != null ? <Text style={styles.estimatedPill}>{`${new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 1 }).format(estimatedHours)}h`}</Text> : null}
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Editar meta diária de sono"
              onPress={() => {
                setDraftGoal(goal);
                setEditingGoal(true);
              }}
              style={styles.goalChip}>
              <Text style={styles.goalChipLabel}>{`Meta diária: ${formatSleepHours(goal)}h ✎`}</Text>
            </Pressable>
          </View>

          <CheckinGoldSlider
            value={hours}
            min={SLEEP_HOURS_MIN}
            max={SLEEP_HOURS_MAX}
            step={SLEEP_HOURS_STEP}
            marks={hourMarks}
            formatMark={(value) => `${value}`}
            formatValue={(value) => `${new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 1 }).format(value)}h`}
            onChange={(next) => {
              setManualOverride(true);
              setHours(next);
            }}
            accessibilityLabel="Barra de horas dormidas de 0 a 12"
          />

          <Text style={styles.estimateText}>
            {estimatedMinutes == null
              ? 'Defina os horários de dormir e acordar para estimar seu tempo de sono.'
              : manualOverride
                ? `Horários sugerem ${formatSleepDuration(estimatedMinutes)} · ajustado para ${formatSleepDuration(Math.round(hours * 60))}.`
                : `Horários sugerem ${formatSleepDuration(estimatedMinutes)}.`}
          </Text>
          {manualOverride ? (
            <Pressable accessibilityRole="button" onPress={() => {
              if (estimatedHours != null) {
                setHours(clampSleepHours(estimatedHours));
              }
              setManualOverride(false);
            }} style={styles.resetOverride}>
              <Text style={styles.resetOverrideLabel}>Usar tempo estimado</Text>
            </Pressable>
          ) : null}
          {previewScore != null ? <Text style={styles.preview}>Prévia do score oficial: {previewScore.toFixed(2).replace('.', ',')}%</Text> : null}
          <View style={styles.compareStack}>
            {(compareLabels && compareLabels.length > 0 ? compareLabels : ['Sem comparação']).map((label) => (
              <Text key={label} style={[styles.topMetaCompare, { color: compareTone(label) }]}>
                {label}
              </Text>
            ))}
          </View>
        </View>

        <View style={styles.timeCards}>
          <View style={styles.timeCard}>
            <View style={styles.timeCardHead}>
              <Text style={styles.timeCardIcon}>☾</Text>
              <Text style={styles.timeCardLabel}>Dormi às</Text>
            </View>
            <View style={styles.timeControls}>
              <Pressable onPress={() => {
                const next = adjustClock(bedtime, 15, '22:00');
                setBedtime(next);
                syncHoursFromTimes(next, wakeTime);
              }} style={styles.timeArrow}><Text style={styles.timeArrowLabel}>▲</Text></Pressable>
              <Text style={styles.timeCardValue}>{bedtime || '00:00'}</Text>
              <Pressable onPress={() => {
                const next = adjustClock(bedtime, -15, '22:00');
                setBedtime(next);
                syncHoursFromTimes(next, wakeTime);
              }} style={styles.timeArrow}><Text style={styles.timeArrowLabel}>▼</Text></Pressable>
            </View>
          </View>
          <View style={styles.timeCard}>
            <View style={styles.timeCardHead}>
              <Text style={styles.timeCardIcon}>☀</Text>
              <Text style={styles.timeCardLabel}>Acordei às</Text>
            </View>
            <View style={styles.timeControls}>
              <Pressable onPress={() => {
                const next = adjustClock(wakeTime, 15, '06:00');
                setWakeTime(next);
                syncHoursFromTimes(bedtime, next);
              }} style={styles.timeArrow}><Text style={styles.timeArrowLabel}>▲</Text></Pressable>
              <Text style={styles.timeCardValue}>{wakeTime || '00:00'}</Text>
              <Pressable onPress={() => {
                const next = adjustClock(wakeTime, -15, '06:00');
                setWakeTime(next);
                syncHoursFromTimes(bedtime, next);
              }} style={styles.timeArrow}><Text style={styles.timeArrowLabel}>▼</Text></Pressable>
            </View>
          </View>
        </View>

        <Text style={styles.label}>Qualidade oficial do sono</Text>
        <View style={styles.qualityRow}>
          {qualities.map((value) => {
            const on = quality === value;
            return (
              <Pressable key={value} accessibilityRole="button" accessibilityState={{ selected: on }} onPress={() => setQuality(value)} style={[styles.quality, on && styles.qualityOn]}>
                <Text style={[styles.qualityLabel, on && styles.qualityLabelOn]}>{value}</Text>
              </Pressable>
            );
          })}
        </View>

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

        <Text style={styles.label}>Características do sono</Text>
        <View style={styles.tags}>
          {SLEEP_DESCRIPTORS.map((item) => {
            const on = descriptors.includes(item.id);
            return (
              <Pressable key={item.id} accessibilityRole="button" accessibilityState={{ selected: on }} onPress={() => onToggleDescriptor(item.id)} style={[styles.tag, on && styles.tagOn]}>
                <Text style={[styles.tagLabel, on && styles.tagLabelOn]}>{item.label}</Text>
              </Pressable>
            );
          })}
        </View>
        {descriptorNotice ? <Text style={styles.softNotice}>{descriptorNotice}</Text> : null}

        <Pressable
          accessibilityRole="button"
          accessibilityState={{ expanded: circadianOpen }}
          onPress={() => {
            LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
            setCircadianOpen((open) => !open);
          }}
          style={styles.circadianHead}>
          <View style={styles.circadianHeadCopy}>
            <View style={styles.circadianTitleRow}>
              <CircleMark name="clock" size={14} color="#F3D885" />
              <Text style={styles.circadianTitle}>Ritmo circadiano</Text>
            </View>
            <Text style={styles.circadianHint}>Entenda a regularidade dos seus horários e do seu relógio biológico.</Text>
          </View>
          <View style={styles.circadianMeta}>
            <View style={[styles.statusPill, { borderColor: toneColors(indicator.status).border, backgroundColor: toneColors(indicator.status).fill }]}>
              <Text style={[styles.statusPillLabel, { color: toneColors(indicator.status).text }]}>
                {indicator.title.toUpperCase()}
              </Text>
            </View>
            <Text style={styles.chevron}>{circadianOpen ? '▲' : '▼'}</Text>
          </View>
        </Pressable>

        {circadianOpen ? (
          <View style={styles.circadianBody}>
            <Text style={styles.circadianExplain}>
              O ritmo circadiano ajuda a organizar sono, energia e atenção ao longo do dia. Este indicador é comportamental e complementar.
            </Text>

            <View style={styles.cardGrid}>
              {Object.values(indicator.cards).map((card) => {
                const tone = toneColors(card.tone);
                return (
                  <View key={card.label} style={[styles.miniCard, { borderColor: tone.border, backgroundColor: tone.fill }]}>
                    <Text style={styles.miniLabel}>{card.label}</Text>
                    <Text style={[styles.miniValue, { color: tone.text }]}>{card.value}</Text>
                  </View>
                );
              })}
            </View>

            <View style={styles.resultCard}>
              <Text style={styles.resultTitle}>{indicator.title}</Text>
              <Text style={styles.resultMessage}>{indicator.message}</Text>
              <Text style={styles.resultSupport}>{circadian.message} {circadianStatusLabel(circadian.status)}.</Text>
            </View>

            <Text style={styles.fieldLabel}>Perguntas opcionais</Text>
            <QuestionRow label="Teve luz natural durante o dia?" value={daylightExposure} onChange={(next) => {
              setDaylightExposure(next);
              setMorningLight(next);
            }} />
            <QuestionRow label="Teve luz intensa nas 3h antes de dormir?" value={intenseLightBeforeSleep} onChange={setIntenseLightBeforeSleep} />
            <QuestionRow label="Trabalhou à noite ou mudou de fuso?" value={nightShiftOrJetLag} onChange={setNightShiftOrJetLag} />
            <QuestionRow label="Sentiu sonolência excessiva ontem?" value={daytimeSleepiness} onChange={setDaytimeSleepiness} />

            <View style={styles.historyCard}>
              <View style={styles.historyHead}>
                <Text style={styles.resultTitle}>Histórico do ritmo (últimos 7 dias)</Text>
                <Text style={styles.historyBadge}>{`${favorableCount}/7 dias favoráveis`}</Text>
              </View>
              <View style={styles.historyRow}>
                {history.slice(-7).map((row) => {
                  const tone = toneColors(row.indicator.status);
                  const [, month, day] = row.localDate.split('-');
                  const label = `${day}/${month}`;
                  return (
                    <Pressable key={row.localDate} onPress={() => setSelectedHistoryDay(row.localDate)} style={styles.historyDay}>
                      <View style={[styles.historyDot, { borderColor: tone.border, backgroundColor: tone.fill }, selectedHistoryDay === row.localDate && styles.historyDotSelected]}>
                        <Text style={[styles.historyIcon, { color: tone.text }]}>
                          {row.indicator.status === 'favoravel' ? '✓' : row.indicator.status === 'desfavoravel' ? '✕' : row.indicator.status === 'atencao' ? '!' : '•'}
                        </Text>
                      </View>
                      <Text style={styles.historyLabel}>{label}</Text>
                    </Pressable>
                  );
                })}
              </View>
              {selectedHistory ? <Text style={styles.historyDetail}>{selectedHistory.indicator.message}</Text> : null}
              <Text style={styles.disclaimer}>Indicador de hábitos, não diagnóstico.</Text>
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
  heroCard: {
    borderRadius: 18,
    borderWidth: 1,
    borderColor: 'rgba(232,201,155,0.58)',
    backgroundColor: 'rgba(10,10,10,0.97)',
    padding: 14,
    gap: 10,
  },
  heroRow: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 10 },
  hoursHero: { flex: 1, minWidth: 0 },
  metricBadge: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  metricBadgeIcon: { color: '#F3D885', fontSize: 14, lineHeight: 16 },
  hoursHeroValue: { color: '#FFF0B0', fontFamily: fonts.display, fontSize: 30, lineHeight: 34 },
  estimatedPill: {
    marginTop: 2,
    alignSelf: 'flex-start',
    borderRadius: 999,
    borderWidth: 1,
    borderColor: 'rgba(232,201,155,0.4)',
    paddingHorizontal: 10,
    paddingVertical: 2,
    color: '#FFF0B0',
    fontFamily: fonts.display,
    fontSize: 13,
  },
  goalChip: {
    borderRadius: 999,
    borderWidth: 1,
    borderColor: 'rgba(230,193,74,0.8)',
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  goalChipLabel: { color: '#FFF0B0', fontFamily: fonts.display, fontSize: 12, letterSpacing: 0.6, textTransform: 'uppercase' },
  estimateText: { color: '#D6D0C1', fontFamily: fonts.text, fontSize: 12, lineHeight: 16 },
  resetOverride: { alignSelf: 'flex-start' },
  resetOverrideLabel: { color: ui.champagne, fontFamily: fonts.display, fontSize: 12, letterSpacing: 0.5, textTransform: 'uppercase' },
  compareStack: { gap: 4 },
  topMetaCompare: {
    fontFamily: fonts.display,
    fontSize: 12,
    letterSpacing: 0.4,
    textTransform: 'uppercase',
  },
  metricLabel: {
    color: ui.muted,
    fontFamily: fonts.display,
    fontSize: 10,
    letterSpacing: 0.6,
    textTransform: 'uppercase',
  },
  metricValue: { color: '#F5E6B8', fontFamily: fonts.display, fontSize: 20 },
  timeCards: { marginTop: 12, flexDirection: 'row', gap: 8 },
  timeCard: {
    flex: 1,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(232,201,155,0.5)',
    backgroundColor: 'rgba(12,10,9,0.94)',
    paddingHorizontal: 12,
    paddingVertical: 12,
    gap: 6,
  },
  timeCardHead: { flexDirection: 'row', alignItems: 'center', gap: 6, justifyContent: 'center' },
  timeCardIcon: { color: '#F3D885', fontSize: 14, lineHeight: 16 },
  timeCardLabel: { color: ui.text, fontFamily: fonts.display, fontSize: 11, letterSpacing: 0.6, textTransform: 'uppercase' },
  timeControls: { alignItems: 'center', gap: 4 },
  timeArrow: { width: 28, height: 20, alignItems: 'center', justifyContent: 'center' },
  timeArrowLabel: { color: '#F3D885', fontFamily: fonts.display, fontSize: 14 },
  timeCardValue: { color: '#FFFFFF', fontFamily: fonts.display, fontSize: 24, lineHeight: 28 },
  label: {
    marginTop: 16,
    color: ui.text,
    fontFamily: fonts.display,
    fontSize: 12,
    letterSpacing: 0.6,
    textTransform: 'uppercase',
  },
  help: { marginTop: 4, color: ui.muted, fontFamily: fonts.text, fontSize: 12, lineHeight: 16 },
  qualityRow: { marginTop: 10, flexDirection: 'row', flexWrap: 'wrap', gap: 6, justifyContent: 'space-between' },
  quality: {
    width: 28,
    height: 34,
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
  circadianTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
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
  circadianAnimated: { overflow: 'hidden' },
  circadianBody: {
    marginTop: 8,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(232,201,155,0.28)',
    backgroundColor: 'rgba(8,8,8,0.95)',
    paddingHorizontal: 12,
    paddingVertical: 12,
    gap: 8,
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
  questionRow: { gap: 8 },
  questionLabel: { color: ui.text, fontFamily: fonts.text, fontSize: 12, lineHeight: 16 },
  questionChoices: { flexDirection: 'row', gap: 8, justifyContent: 'flex-end' },
  cardGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  miniCard: {
    width: '48%',
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 10,
    gap: 4,
  },
  miniLabel: { color: '#D8D1C0', fontFamily: fonts.display, fontSize: 10, letterSpacing: 0.5, textTransform: 'uppercase' },
  miniValue: { fontFamily: fonts.display, fontSize: 18, lineHeight: 20 },
  resultCard: {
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
  resultSupport: { color: '#B9B2A1', fontFamily: fonts.text, fontSize: 11, lineHeight: 15 },
  historyCard: {
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(232,201,155,0.3)',
    padding: 12,
    gap: 10,
  },
  historyHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  historyBadge: { color: '#9DF25D', fontFamily: fonts.display, fontSize: 11, letterSpacing: 0.5, textTransform: 'uppercase' },
  historyRow: { flexDirection: 'row', justifyContent: 'space-between', gap: 6 },
  historyDay: { alignItems: 'center', gap: 6, flex: 1 },
  historyDot: {
    width: 28,
    height: 28,
    borderRadius: 999,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  historyDotSelected: { boxShadow: '0 0 12px rgba(232,201,155,0.35)' },
  historyIcon: { fontFamily: fonts.display, fontSize: 12, lineHeight: 14 },
  historyLabel: { color: '#D8D1C0', fontFamily: fonts.display, fontSize: 9, letterSpacing: 0.4 },
  historyDetail: { color: '#D6D0C1', fontFamily: fonts.text, fontSize: 12, lineHeight: 16 },
  disclaimer: { color: '#A8A29A', fontFamily: fonts.text, fontSize: 11, lineHeight: 15, textAlign: 'center' },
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

function QuestionRow({ label, value, onChange }: { label: string; value: SleepYesNo; onChange: (value: SleepYesNo) => void }) {
  return (
    <View style={styles.questionRow}>
      <Text style={styles.questionLabel}>{label}</Text>
      <View style={styles.questionChoices}>
        {(['sim', 'nao'] as const).map((item) => {
          const on = value === item;
          return (
            <Pressable key={item} onPress={() => onChange(on ? null : item)} style={[styles.choice, on && styles.choiceOn]}>
              <Text style={[styles.choiceLabel, on && styles.choiceLabelOn]}>{`${on ? '✓ ' : ''}${item === 'sim' ? 'Sim' : 'Não'}`}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}
