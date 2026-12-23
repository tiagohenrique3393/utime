import { useEffect, useMemo, useState } from 'react';
import {
  Animated,
  LayoutAnimation,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  UIManager,
  View,
  useWindowDimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Path } from 'react-native-svg';

import { CheckinGoldSlider } from '@/components/checkin-gold-slider';
import { useReducedMotion } from '@/components/motion';
import { SleepGoalRing } from '@/components/sleep-goal-ring';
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
  SLEEP_HISTORY_VISUAL_LEGEND,
  circadianStatusHeadline,
  historyDateLabel,
  parseGoalPercentLabel,
  sleepHistoryVisualState,
  type SleepHistoryVisualState,
} from '@/lib/sleep-checkin-visual';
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

if (Platform.OS === 'android' && UIManager.setLayoutAnimationEnabledExperimental) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}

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

function toneColors(tone: CircadianIndicatorStatus) {
  if (tone === 'favoravel') return { border: 'rgba(92,196,122,0.55)', fill: 'rgba(46,140,78,0.16)', text: '#7DDC97', bar: '#3DDC84' };
  if (tone === 'desfavoravel') return { border: 'rgba(214,92,92,0.55)', fill: 'rgba(160,48,48,0.16)', text: '#F08A8A', bar: '#E05A5A' };
  if (tone === 'atencao') return { border: 'rgba(214,176,74,0.55)', fill: 'rgba(176,138,42,0.16)', text: '#E8C56A', bar: '#E0B84A' };
  return { border: 'rgba(232,201,155,0.28)', fill: 'rgba(255,255,255,0.03)', text: '#C8C0B0', bar: '#8A8478' };
}

export function SleepCheckinModal({
  visible,
  busy,
  notice,
  saved = false,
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
  saved?: boolean;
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
  const reduced = useReducedMotion();

  return (
    <Modal visible={visible} transparent animationType={reduced ? 'none' : 'fade'} onRequestClose={onDismiss} statusBarTranslucent>
      <View style={[styles.scrim, { paddingTop: Math.max(insets.top, 10), paddingBottom: Math.max(insets.bottom, 10) }]}>
        <StarField />
        <SuccessToast visible={saved} reduced={reduced} />
        {visible ? (
          <SleepCheckinForm
            key={`${initialHours}-${initialQuality}-${goalHours}-${initialNote}`}
            busy={busy}
            notice={notice}
            saved={saved}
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
  saved,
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
  saved: boolean;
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
  const { width } = useWindowDimensions();
  const compact = width < 430;
  const reduced = useReducedMotion();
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
  const [selectedHistoryDay, setSelectedHistoryDay] = useState<string | null>(null);
  const [press] = useState(() => new Animated.Value(1));

  const estimatedMinutes = useMemo(() => sleepDurationFromClock(normalizeClock(bedtime), normalizeClock(wakeTime)), [bedtime, wakeTime]);
  const estimatedHours = useMemo(() => (estimatedMinutes == null ? null : Math.round((estimatedMinutes / 60) * 100) / 100), [estimatedMinutes]);
  const previewScore = useMemo(() => (quality == null ? null : sleepScore(hours, quality, goal)), [goal, hours, quality]);
  const today = todayKey();
  const todayPending = !saved && !(recentHistory ?? []).some((row) => row.localDate === today);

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
  const history = useMemo(() => {
    const rows = [...(recentHistory ?? [])];
    if (saved && !rows.some((row) => row.localDate === today)) {
      rows.push({
        localDate: today,
        hours,
        quality: quality ?? 0,
        descriptors,
        wakeFeeling,
        circadian: circadianInput,
      });
    }
    return buildCircadianHistoryWindow(rows, goal, today);
  }, [circadianInput, descriptors, goal, hours, quality, recentHistory, saved, today, wakeFeeling]);
  const favorableCount = history.filter((row) => row.indicator.status === 'favoravel').length;
  const selectedHistory = history.find((row) => row.localDate === selectedHistoryDay) ?? null;
  const goalPercent = parseGoalPercentLabel(indicator.cards.goal.value);
  const summaryTone = toneColors(indicator.status);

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

  function toggleCircadian() {
    if (!reduced) {
      LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    }
    setCircadianOpen((open) => !open);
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
          <MoonMark />
          <Text style={styles.kicker}>Check-in do sono</Text>
          <Text style={styles.sub}>Registre seu sono, avalie sua qualidade e mantenha seu ritmo em dia.</Text>
        </View>
        <Pressable accessibilityRole="button" accessibilityLabel="Fechar" onPress={onDismiss} style={styles.close}>
          <Text style={styles.closeLabel}>×</Text>
        </Pressable>
      </View>

      <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">
        <View style={styles.summaryCard}>
          <View style={[styles.summaryRow, compact && styles.summaryRowCompact]}>
            <SleepGoalRing percent={goalPercent} size={compact ? 108 : 118} />
            <View style={styles.summaryCopy}>
              <View style={styles.summaryHead}>
                <Text style={styles.summaryKicker}>Ritmo circadiano</Text>
                <View style={[styles.statusPill, { borderColor: summaryTone.border, backgroundColor: summaryTone.fill }]}>
                  <Text style={[styles.statusPillLabel, { color: summaryTone.text }]}>{circadianStatusHeadline(indicator.status).toUpperCase()}</Text>
                </View>
              </View>
              <Text style={styles.summaryHint}>Entenda a regularidade dos seus horários e do seu relógio biológico.</Text>
              <View style={styles.metricRow}>
                <MetricChip label="Duração" value={indicator.cards.duration.value} tone={indicator.cards.duration.tone} />
                <MetricChip label="Qualidade" value={indicator.cards.quality.value} tone={indicator.cards.quality.tone} />
                <MetricChip label="Horários" value={indicator.cards.schedule.value} tone={indicator.cards.schedule.tone} />
              </View>
            </View>
          </View>
        </View>

        <View style={styles.registerCard}>
          <View style={styles.registerHead}>
            <Text style={styles.sectionTitle}>Registro de hoje</Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Editar meta diária de sono"
              onPress={() => {
                setDraftGoal(goal);
                setEditingGoal(true);
              }}
              style={styles.goalChip}>
              <Text style={styles.goalChipLabel}>{`Meta ${formatSleepHours(goal)}h`}</Text>
            </Pressable>
          </View>
          <Text style={styles.hoursValue}>{formatSleepDuration(Math.round(hours * 60))}</Text>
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
            <Pressable
              accessibilityRole="button"
              onPress={() => {
                if (estimatedHours != null) {
                  setHours(clampSleepHours(estimatedHours));
                }
                setManualOverride(false);
              }}
              style={styles.resetOverride}>
              <Text style={styles.resetOverrideLabel}>Usar tempo estimado</Text>
            </Pressable>
          ) : null}

          <View style={styles.timeCards}>
            <ClockCard
              icon="☾"
              label="Dormi às"
              value={bedtime || '00:00'}
              onUp={() => {
                const next = adjustClock(bedtime, 15, '22:00');
                setBedtime(next);
                syncHoursFromTimes(next, wakeTime);
              }}
              onDown={() => {
                const next = adjustClock(bedtime, -15, '22:00');
                setBedtime(next);
                syncHoursFromTimes(next, wakeTime);
              }}
            />
            <ClockCard
              icon="☀"
              label="Acordei às"
              value={wakeTime || '00:00'}
              onUp={() => {
                const next = adjustClock(wakeTime, 15, '06:00');
                setWakeTime(next);
                syncHoursFromTimes(bedtime, next);
              }}
              onDown={() => {
                const next = adjustClock(wakeTime, -15, '06:00');
                setWakeTime(next);
                syncHoursFromTimes(bedtime, next);
              }}
            />
          </View>

          <Text style={styles.fieldLabel}>Qualidade oficial do sono</Text>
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
          {previewScore != null ? <Text style={styles.preview}>Prévia do score oficial: {previewScore.toFixed(2).replace('.', ',')}%</Text> : null}
          {(compareLabels ?? []).map((label) => (
            <Text key={label} style={[styles.compare, { color: compareTone(label) }]}>
              {label}
            </Text>
          ))}

          <Text style={styles.fieldLabel}>Como você se sentiu ao acordar?</Text>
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

          <Text style={styles.fieldLabel}>Características do sono</Text>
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
        </View>

        <Pressable
          accessibilityRole="button"
          accessibilityState={{ expanded: circadianOpen }}
          onPress={toggleCircadian}
          style={styles.circadianCard}>
          <View style={styles.circadianTop}>
            <View style={styles.circadianIcon}>
              <Svg width={16} height={16} viewBox="0 0 24 24">
                <Path d="M3 13h3.2l2-5.4 3.2 10.2 2.4-6.2H21" fill="none" stroke="#E8C99B" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" />
              </Svg>
            </View>
            <View style={styles.circadianCopy}>
              <Text style={styles.circadianTitle}>Ritmo circadiano</Text>
              <Text style={styles.circadianHint}>
                O ritmo circadiano ajuda a organizar sono, energia e atenção ao longo do dia. Este indicador é comportamental e complementar.
              </Text>
            </View>
            <Text style={styles.chevron}>{circadianOpen ? '⌃' : '⌄'}</Text>
          </View>
          {circadianOpen ? (
            <View style={styles.circadianBody}>
              <Text style={[styles.resultTitle, { color: summaryTone.text }]}>{circadianStatusHeadline(indicator.status)}</Text>
              <Text style={styles.resultMessage}>{indicator.message}</Text>
              <Text style={styles.resultSupport}>
                {circadian.message} {circadianStatusLabel(circadian.status)}.
              </Text>
              <Text style={styles.disclaimer}>Indicador de hábitos, não diagnóstico.</Text>
            </View>
          ) : (
            <Text style={styles.collapsedHint}>Toque para ver a leitura do ritmo e o caráter complementar do indicador.</Text>
          )}
        </Pressable>

        <View style={styles.questionsCard}>
          <View style={styles.sectionRule}>
            <Text style={styles.sectionTitle}>Perguntas opcionais</Text>
            <View style={styles.rule} />
          </View>
          <QuestionRow
            label="Teve luz natural durante o dia?"
            value={daylightExposure}
            onChange={(next) => {
              setDaylightExposure(next);
              setMorningLight(next);
            }}
          />
          <QuestionRow label="Teve luz intensa nas 3h antes de dormir?" value={intenseLightBeforeSleep} onChange={setIntenseLightBeforeSleep} />
          <QuestionRow label="Trabalhou à noite ou mudou de fuso?" value={nightShiftOrJetLag} onChange={setNightShiftOrJetLag} />
          <QuestionRow label="Sentiu sonolência excessiva ontem?" value={daytimeSleepiness} onChange={setDaytimeSleepiness} last />
        </View>

        <View style={styles.historyCard}>
          <View style={styles.historyHead}>
            <Text style={styles.sectionTitle}>Histórico do ritmo · 7 dias</Text>
            <Text style={styles.historyBadge}>{`${favorableCount}/7 dias favoráveis`}</Text>
          </View>
          <View style={styles.historyRow}>
            {history.map((row) => {
              const visual = sleepHistoryVisualState({
                localDate: row.localDate,
                today,
                status: row.indicator.status,
                todayPending,
              });
              return (
                <HistoryDay
                  key={row.localDate}
                  date={historyDateLabel(row.localDate)}
                  visual={visual}
                  selected={selectedHistoryDay === row.localDate}
                  onPress={() => setSelectedHistoryDay(row.localDate)}
                />
              );
            })}
          </View>
          <View style={styles.legend}>
            {SLEEP_HISTORY_VISUAL_LEGEND.map((item) => (
              <View key={item.id} style={styles.legendItem}>
                <LegendMark visual={item.id} />
                <Text style={styles.legendLabel}>{item.label}</Text>
              </View>
            ))}
          </View>
          {selectedHistory ? (
            <Text style={styles.historyDetail}>
              {sleepHistoryVisualState({
                localDate: selectedHistory.localDate,
                today,
                status: selectedHistory.indicator.status,
                todayPending,
              }) === 'hoje'
                ? 'Dia atual em andamento. O estado aparece depois do check-in.'
                : selectedHistory.indicator.status === 'neutro'
                  ? 'Sem registro suficiente neste dia.'
                  : selectedHistory.indicator.message}
            </Text>
          ) : null}
        </View>

        <Text style={styles.noteLabel}>Observação (opcional)</Text>
        <TextInput
          value={note}
          onChangeText={setNote}
          placeholder="Ex.: acordei mais cedo, viajei, treino tardio..."
          placeholderTextColor="#6F6A62"
          style={styles.note}
          multiline
          maxLength={500}
        />

      </ScrollView>

      {notice ? <Text style={styles.notice}>{notice}</Text> : null}

      <Animated.View style={{ transform: [{ scale: press }] }}>
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ disabled: busy || saved || quality == null, busy }}
          disabled={busy || saved || quality == null}
          onPressIn={() => {
            if (!reduced) {
              Animated.timing(press, { toValue: 0.985, duration: 80, useNativeDriver: true }).start();
            }
          }}
          onPressOut={() => {
            if (!reduced) {
              Animated.timing(press, { toValue: 1, duration: 120, useNativeDriver: true }).start();
            }
          }}
          onPress={() => quality != null && !busy && !saved && onSave(hours, quality, note, buildExtras())}
          style={[styles.primary, (quality == null || saved) && styles.disabled]}>
          <Text style={styles.primaryLabel}>{busy ? 'Salvando...' : 'Salvar check-in  ›'}</Text>
        </Pressable>
      </Animated.View>
      <Pressable accessibilityRole="button" onPress={onDismiss} style={styles.secondary}>
        <Text style={styles.secondaryLabel}>Agora não</Text>
      </Pressable>

      <Modal visible={editingGoal} transparent animationType={reduced ? 'none' : 'fade'} onRequestClose={() => setEditingGoal(false)}>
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

function MetricChip({ label, value, tone }: { label: string; value: string; tone: CircadianIndicatorStatus }) {
  const colors = toneColors(tone);
  return (
    <View style={[styles.metricChip, { borderColor: colors.border }]}>
      <Text style={styles.metricChipLabel}>{label}</Text>
      <Text style={[styles.metricChipValue, { color: colors.text }]} numberOfLines={2}>
        {value}
      </Text>
    </View>
  );
}

function ClockCard({
  icon,
  label,
  value,
  onUp,
  onDown,
}: {
  icon: string;
  label: string;
  value: string;
  onUp: () => void;
  onDown: () => void;
}) {
  return (
    <View style={styles.timeCard}>
      <View style={styles.timeCardHead}>
        <Text style={styles.timeCardIcon}>{icon}</Text>
        <Text style={styles.timeCardLabel}>{label}</Text>
      </View>
      <View style={styles.timeControls}>
        <Pressable accessibilityRole="button" onPress={onUp} style={styles.timeArrow}>
          <Text style={styles.timeArrowLabel}>▲</Text>
        </Pressable>
        <Text style={styles.timeCardValue}>{value}</Text>
        <Pressable accessibilityRole="button" onPress={onDown} style={styles.timeArrow}>
          <Text style={styles.timeArrowLabel}>▼</Text>
        </Pressable>
      </View>
    </View>
  );
}

function HistoryDay({
  date,
  visual,
  selected,
  onPress,
}: {
  date: string;
  visual: SleepHistoryVisualState;
  selected: boolean;
  onPress: () => void;
}) {
  const today = visual === 'hoje';
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${date}, ${visual === 'hoje' ? 'hoje' : visual === 'sem_registro' ? 'sem registro' : visual.replaceAll('_', ' ')}`}
      onPress={onPress}
      style={[styles.historyDay, today && styles.historyDayToday, selected && styles.historyDaySelected]}>
      {today ? (
        <TodayMark />
      ) : visual === 'sem_registro' ? (
        <View style={styles.emptyMark}>
          <Text style={styles.emptyMarkLabel}>·</Text>
        </View>
      ) : (
        <>
          <Text style={[styles.historyMark, visual === 'favoravel' ? styles.markFavorable : visual === 'fora_da_rotina' ? styles.markOff : styles.markAttention]}>
            {visual === 'favoravel' ? '✓' : '–'}
          </Text>
          <View
            style={[
              styles.historyBar,
              visual === 'favoravel' ? styles.barFavorable : visual === 'fora_da_rotina' ? styles.barOff : styles.barAttention,
            ]}
          />
        </>
      )}
      <Text style={styles.historyLabel}>{date}</Text>
      {visual === 'sem_registro' ? <Text style={styles.emptyCaption}>Sem registro</Text> : null}
    </Pressable>
  );
}

function LegendMark({ visual }: { visual: Exclude<SleepHistoryVisualState, 'sem_registro'> }) {
  if (visual === 'hoje') {
    return <View style={styles.legendToday} />;
  }
  if (visual === 'favoravel') {
    return <View style={[styles.legendSwatch, styles.barFavorable]} />;
  }
  if (visual === 'fora_da_rotina') {
    return <View style={[styles.legendSwatch, styles.barOff]} />;
  }
  return <View style={[styles.legendSwatch, styles.barAttention]} />;
}

function TodayMark() {
  return (
    <View style={styles.todayMark}>
      <Svg width={28} height={28} viewBox="0 0 28 28">
        <Circle cx={14} cy={14} r={11} stroke="#E0B84A" strokeWidth={1.6} fill="#0A0908" />
        <Circle
          cx={14}
          cy={14}
          r={11}
          stroke="#F0D078"
          strokeWidth={2.2}
          fill="none"
          strokeLinecap="round"
          strokeDasharray="18 52"
          transform="rotate(-90 14 14)"
        />
      </Svg>
    </View>
  );
}

function MoonMark() {
  return (
    <View style={styles.moonWrap}>
      <Svg width={34} height={34} viewBox="0 0 34 34">
        <Path d="M8 24c8-1 14-8 13-16 4 3 6 8 5 13-1 6-7 10-13 9-2 0-4-1-5-2Z" fill="#E8C99B" />
        <Path d="M6 12c6-7 18-8 24 1" fill="none" stroke="rgba(232,201,155,0.35)" strokeWidth={0.8} />
        <Path d="M4 18c8-8 20-8 26 2" fill="none" stroke="rgba(232,201,155,0.22)" strokeWidth={0.7} />
      </Svg>
    </View>
  );
}

function SuccessToast({ visible, reduced }: { visible: boolean; reduced: boolean }) {
  const [toast] = useState(() => new Animated.Value(visible ? 1 : 0));
  const toastShift = toast.interpolate({ inputRange: [0, 1], outputRange: [-10, 0] });

  useEffect(() => {
    if (reduced) {
      toast.setValue(visible ? 1 : 0);
      return;
    }
    Animated.timing(toast, {
      toValue: visible ? 1 : 0,
      duration: visible ? 280 : 220,
      useNativeDriver: true,
    }).start();
  }, [reduced, toast, visible]);

  if (!visible && reduced) {
    return null;
  }

  return (
    <Animated.View
      pointerEvents="none"
      style={[
        styles.toast,
        {
          opacity: toast,
          transform: [{ translateY: toastShift }],
        },
      ]}>
      <View style={styles.toastIcon}>
        <Text style={styles.toastCheck}>✓</Text>
      </View>
      <View style={styles.toastCopy}>
        <Text style={styles.toastTitle}>CHECK-IN SALVO</Text>
        <Text style={styles.toastBody}>Seu registro de sono foi atualizado.</Text>
      </View>
    </Animated.View>
  );
}

function StarField() {
  return (
    <View pointerEvents="none" style={styles.stars}>
      {STAR_POINTS.map((star) => (
        <View key={star.id} style={[styles.star, { left: star.x, top: star.y, opacity: star.o, width: star.s, height: star.s }]} />
      ))}
    </View>
  );
}

const STAR_POINTS = [
  { id: 'a', x: '12%', y: '8%', o: 0.35, s: 2 },
  { id: 'b', x: '78%', y: '11%', o: 0.28, s: 1.5 },
  { id: 'c', x: '88%', y: '22%', o: 0.22, s: 2 },
  { id: 'd', x: '18%', y: '28%', o: 0.18, s: 1.5 },
  { id: 'e', x: '64%', y: '6%', o: 0.3, s: 1.5 },
  { id: 'f', x: '42%', y: '16%', o: 0.16, s: 1 },
] as const;

function QuestionRow({
  label,
  value,
  onChange,
  last = false,
}: {
  label: string;
  value: SleepYesNo;
  onChange: (value: SleepYesNo) => void;
  last?: boolean;
}) {
  return (
    <View style={[styles.questionRow, !last && styles.questionRule]}>
      <Text style={styles.questionLabel}>{label}</Text>
      <View style={styles.questionChoices}>
        {(['sim', 'nao'] as const).map((item) => {
          const on = value === item;
          return (
            <Pressable
              key={item}
              accessibilityRole="button"
              accessibilityState={{ selected: on }}
              onPress={() => onChange(on ? null : item)}
              style={[styles.choice, on && styles.choiceOn]}>
              <Text style={[styles.choiceLabel, on && styles.choiceLabelOn]}>{`${on ? '✓ ' : ''}${item === 'sim' ? 'Sim' : 'Não'}`}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  scrim: {
    flex: 1,
    backgroundColor: '#050505',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 12,
  },
  stars: { ...StyleSheet.absoluteFill },
  star: { position: 'absolute', borderRadius: 99, backgroundColor: '#F4E4C4' },
  card: {
    width: '100%',
    maxWidth: 460,
    maxHeight: '96%',
    borderRadius: 26,
    borderWidth: 1,
    borderColor: 'rgba(232,201,155,0.42)',
    backgroundColor: '#070707',
    paddingBottom: 12,
    paddingHorizontal: 14,
    overflow: 'hidden',
  },
  toast: {
    width: '100%',
    maxWidth: 460,
    zIndex: 4,
    minHeight: 52,
    marginBottom: 8,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(92,196,122,0.55)',
    backgroundColor: 'rgba(12,28,18,0.96)',
    paddingHorizontal: 12,
    paddingVertical: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  toastIcon: {
    width: 26,
    height: 26,
    borderRadius: 13,
    borderWidth: 1,
    borderColor: '#7DDC97',
    alignItems: 'center',
    justifyContent: 'center',
  },
  toastCheck: { color: '#7DDC97', fontSize: 14, lineHeight: 16 },
  toastCopy: { flex: 1, minWidth: 0 },
  toastTitle: { color: '#D8F5E2', fontFamily: fonts.display, fontSize: 13, letterSpacing: 0.7, textTransform: 'uppercase' },
  toastBody: { color: '#B7D8C2', fontFamily: fonts.text, fontSize: 12, lineHeight: 16 },
  head: { flexDirection: 'row', alignItems: 'flex-start', paddingTop: 16, gap: 8 },
  headCopy: { flex: 1, minWidth: 0, alignItems: 'center' },
  moonWrap: { marginBottom: 2 },
  kicker: {
    color: '#F4EDE0',
    fontFamily: fonts.display,
    fontSize: 24,
    letterSpacing: 1.4,
    textTransform: 'uppercase',
    textAlign: 'center',
  },
  sub: {
    marginTop: 4,
    color: '#C9C1B2',
    fontFamily: fonts.text,
    fontSize: 13,
    lineHeight: 18,
    textAlign: 'center',
    paddingHorizontal: 18,
  },
  close: {
    width: 34,
    height: 34,
    borderRadius: 17,
    borderWidth: 1,
    borderColor: 'rgba(232,201,155,0.35)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeLabel: { color: '#F4EDE0', fontSize: 22, lineHeight: 24 },
  scroll: { marginTop: 10 },
  scrollContent: { paddingBottom: 8, gap: 12 },
  summaryCard: {
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(232,201,155,0.5)',
    backgroundColor: 'rgba(10,10,10,0.97)',
    padding: 12,
  },
  summaryRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  summaryRowCompact: { flexDirection: 'column', alignItems: 'center' },
  summaryCopy: { flex: 1, minWidth: 0, gap: 8 },
  summaryHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' },
  summaryKicker: { color: '#F3EFE8', fontFamily: fonts.display, fontSize: 12, letterSpacing: 0.7, textTransform: 'uppercase' },
  summaryHint: { color: ui.muted, fontFamily: fonts.text, fontSize: 12, lineHeight: 16 },
  statusPill: { borderRadius: 999, borderWidth: 1, paddingHorizontal: 8, paddingVertical: 3 },
  statusPillLabel: { fontFamily: fonts.display, fontSize: 9, letterSpacing: 0.4 },
  metricRow: { flexDirection: 'row', gap: 6 },
  metricChip: {
    flex: 1,
    minWidth: 0,
    borderRadius: 12,
    borderWidth: 1,
    backgroundColor: 'rgba(8,8,8,0.9)',
    paddingHorizontal: 7,
    paddingVertical: 8,
    gap: 3,
  },
  metricChipLabel: { color: '#C9B48A', fontFamily: fonts.display, fontSize: 9, letterSpacing: 0.2, textTransform: 'uppercase' },
  metricChipValue: { fontFamily: fonts.display, fontSize: 13, lineHeight: 16 },
  registerCard: {
    borderRadius: 18,
    borderWidth: 1,
    borderColor: 'rgba(232,201,155,0.28)',
    backgroundColor: 'rgba(9,9,9,0.96)',
    padding: 12,
    gap: 8,
  },
  registerHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  sectionTitle: { color: ui.text, fontFamily: fonts.display, fontSize: 12, letterSpacing: 0.7, textTransform: 'uppercase' },
  hoursValue: { color: '#FFF0B0', fontFamily: fonts.display, fontSize: 26, lineHeight: 30 },
  goalChip: {
    borderRadius: 999,
    borderWidth: 1,
    borderColor: 'rgba(232,201,155,0.55)',
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  goalChipLabel: { color: '#FFF0B0', fontFamily: fonts.display, fontSize: 11, letterSpacing: 0.5, textTransform: 'uppercase' },
  estimateText: { color: '#D6D0C1', fontFamily: fonts.text, fontSize: 12, lineHeight: 16 },
  resetOverride: { alignSelf: 'flex-start' },
  resetOverrideLabel: { color: ui.champagne, fontFamily: fonts.display, fontSize: 12, letterSpacing: 0.5, textTransform: 'uppercase' },
  timeCards: { flexDirection: 'row', gap: 8 },
  timeCard: {
    flex: 1,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(232,201,155,0.38)',
    backgroundColor: 'rgba(12,10,9,0.94)',
    paddingHorizontal: 10,
    paddingVertical: 10,
    gap: 6,
  },
  timeCardHead: { flexDirection: 'row', alignItems: 'center', gap: 6, justifyContent: 'center' },
  timeCardIcon: { color: '#F3D885', fontSize: 14, lineHeight: 16 },
  timeCardLabel: { color: ui.text, fontFamily: fonts.display, fontSize: 11, letterSpacing: 0.6, textTransform: 'uppercase' },
  timeControls: { alignItems: 'center', gap: 2 },
  timeArrow: { width: 36, height: 24, alignItems: 'center', justifyContent: 'center' },
  timeArrowLabel: { color: '#F3D885', fontFamily: fonts.display, fontSize: 14 },
  timeCardValue: { color: '#FFFFFF', fontFamily: fonts.display, fontSize: 22, lineHeight: 26 },
  fieldLabel: { marginTop: 6, color: ui.text, fontFamily: fonts.display, fontSize: 11, letterSpacing: 0.6, textTransform: 'uppercase' },
  help: { marginTop: 4, color: ui.muted, fontFamily: fonts.text, fontSize: 12, lineHeight: 16 },
  qualityRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, justifyContent: 'space-between' },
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
  preview: { color: ui.champagne, fontFamily: fonts.display, fontSize: 11, letterSpacing: 0.4, textTransform: 'uppercase' },
  compare: { fontFamily: fonts.display, fontSize: 12, letterSpacing: 0.4, textTransform: 'uppercase' },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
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
  softNotice: { color: ui.champagne, fontFamily: fonts.text, fontSize: 12 },
  wakeRow: { flexDirection: 'row', gap: 6 },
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
  circadianCard: {
    borderRadius: 18,
    borderWidth: 1,
    borderColor: 'rgba(232,201,155,0.5)',
    backgroundColor: 'rgba(10,10,10,0.96)',
    paddingHorizontal: 12,
    paddingVertical: 12,
    gap: 8,
  },
  circadianTop: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  circadianIcon: {
    width: 28,
    height: 28,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(232,201,155,0.4)',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  circadianCopy: { flex: 1, minWidth: 0, gap: 4 },
  circadianTitle: { color: ui.text, fontFamily: fonts.display, fontSize: 13, letterSpacing: 0.6, textTransform: 'uppercase' },
  circadianHint: { color: ui.muted, fontFamily: fonts.text, fontSize: 12, lineHeight: 17 },
  chevron: { color: ui.champagne, fontSize: 18, lineHeight: 20, paddingTop: 2 },
  circadianBody: { gap: 6, paddingTop: 4 },
  collapsedHint: { color: '#A8A29A', fontFamily: fonts.text, fontSize: 11, lineHeight: 15 },
  resultTitle: { fontFamily: fonts.display, fontSize: 13, letterSpacing: 0.6, textTransform: 'uppercase' },
  resultMessage: { color: '#D6D0C1', fontFamily: fonts.text, fontSize: 12, lineHeight: 17 },
  resultSupport: { color: '#B9B2A1', fontFamily: fonts.text, fontSize: 12, lineHeight: 16 },
  questionsCard: {
    borderRadius: 18,
    borderWidth: 1,
    borderColor: 'rgba(232,201,155,0.38)',
    backgroundColor: 'rgba(9,9,9,0.96)',
    paddingHorizontal: 12,
    paddingVertical: 12,
    gap: 4,
  },
  sectionRule: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 6 },
  rule: { flex: 1, height: 1, backgroundColor: 'rgba(232,201,155,0.22)' },
  questionRow: { paddingVertical: 10, gap: 8 },
  questionRule: { borderBottomWidth: 1, borderBottomColor: 'rgba(243,239,232,0.08)' },
  questionLabel: { color: ui.text, fontFamily: fonts.text, fontSize: 13, lineHeight: 18 },
  questionChoices: { flexDirection: 'row', gap: 8, justifyContent: 'flex-end' },
  choice: {
    minWidth: 78,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: 'rgba(243,239,232,0.2)',
    backgroundColor: '#101010',
    paddingHorizontal: 12,
    paddingVertical: 8,
    alignItems: 'center',
  },
  choiceOn: { borderColor: '#E8C99B', backgroundColor: 'rgba(232,201,155,0.88)' },
  choiceLabel: { color: '#C8C0B0', fontFamily: fonts.display, fontSize: 12, letterSpacing: 0.5, textTransform: 'uppercase' },
  choiceLabelOn: { color: '#1A1610' },
  historyCard: {
    borderRadius: 18,
    borderWidth: 1,
    borderColor: 'rgba(232,201,155,0.42)',
    backgroundColor: 'rgba(9,9,9,0.96)',
    padding: 12,
    gap: 10,
  },
  historyHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' },
  historyBadge: { color: '#9DDC97', fontFamily: fonts.display, fontSize: 11, letterSpacing: 0.5, textTransform: 'uppercase' },
  historyRow: { flexDirection: 'row', justifyContent: 'space-between', gap: 5 },
  historyDay: {
    flex: 1,
    minWidth: 0,
    minHeight: 102,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(243,239,232,0.1)',
    backgroundColor: 'rgba(12,12,12,0.95)',
    alignItems: 'center',
    justifyContent: 'flex-end',
    paddingVertical: 8,
    paddingHorizontal: 2,
    gap: 4,
  },
  historyDayToday: {
    borderColor: 'rgba(232,201,155,0.7)',
    backgroundColor: 'rgba(232,201,155,0.08)',
  },
  historyDaySelected: { borderColor: 'rgba(232,201,155,0.85)' },
  historyMark: { fontFamily: fonts.display, fontSize: 11, lineHeight: 13 },
  markFavorable: { color: '#7DDC97' },
  markOff: { color: '#F08A8A' },
  markAttention: { color: '#E8C56A' },
  historyBar: { width: 11, height: 34, borderRadius: 4 },
  barFavorable: { backgroundColor: '#3DDC84' },
  barOff: { backgroundColor: '#E05A5A' },
  barAttention: { backgroundColor: '#E0B84A' },
  emptyMark: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 1,
    borderColor: 'rgba(200,192,176,0.35)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyMarkLabel: { color: '#A8A29A', fontSize: 16, lineHeight: 18 },
  emptyCaption: { color: '#8C8882', fontFamily: fonts.text, fontSize: 8, textAlign: 'center' },
  todayMark: { height: 36, alignItems: 'center', justifyContent: 'center' },
  historyLabel: { color: '#D8D1C0', fontFamily: fonts.display, fontSize: 9, letterSpacing: 0.3 },
  legend: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', gap: 8 },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  legendSwatch: { width: 8, height: 8, borderRadius: 2 },
  legendToday: { width: 9, height: 9, borderRadius: 9, borderWidth: 1.4, borderColor: '#E0B84A', backgroundColor: 'transparent' },
  legendLabel: { color: '#C8C0B0', fontFamily: fonts.display, fontSize: 10, letterSpacing: 0.4, textTransform: 'uppercase' },
  historyDetail: { color: '#D6D0C1', fontFamily: fonts.text, fontSize: 12, lineHeight: 16 },
  disclaimer: { color: '#A8A29A', fontFamily: fonts.text, fontSize: 11, lineHeight: 15 },
  noteLabel: { color: ui.text, fontFamily: fonts.display, fontSize: 12, letterSpacing: 0.6, textTransform: 'uppercase' },
  note: {
    minHeight: 64,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(232,201,155,0.4)',
    backgroundColor: '#0A0A0A',
    color: ui.text,
    fontFamily: fonts.text,
    fontSize: 14,
    paddingHorizontal: 12,
    paddingVertical: 10,
    textAlignVertical: 'top',
  },
  notice: { marginTop: 8, color: '#E7B4B4', fontFamily: fonts.text, fontSize: 13, textAlign: 'center' },
  primary: {
    marginTop: 10,
    minHeight: 50,
    borderRadius: 999,
    backgroundColor: '#E8C99B',
    alignItems: 'center',
    justifyContent: 'center',
  },
  disabled: { opacity: 0.55 },
  primaryLabel: {
    color: '#141210',
    fontFamily: fonts.display,
    fontSize: 15,
    letterSpacing: 0.7,
    textTransform: 'uppercase',
  },
  secondary: {
    marginTop: 8,
    minHeight: 44,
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
  metricValue: { color: '#F5E6B8', fontFamily: fonts.display, fontSize: 20 },
});
