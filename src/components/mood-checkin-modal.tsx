import { useMemo, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { CheckinGoldSlider } from '@/components/checkin-gold-slider';
import { PercentRing } from '@/components/progress-charts';
import { fonts, ui } from '@/constants/theme';
import { useModalGate } from '@/lib/modal-gate';
import {
  MOOD_INFLUENCE_FACTORS,
  moodExpressionFace,
  moodExpressionForLevel,
  moodExpressionHint,
  moodExpressionLabel,
  sanitizeMoodInfluences,
  type MoodInfluenceId,
} from '@/lib/mood-expression';
import {
  MOOD_LEVEL_MAX,
  MOOD_LEVEL_MIN,
  moodPeriodLabel,
  moodPeriodOrdinal,
  type MoodPeriod,
} from '@/lib/mood-score';

const periods: MoodPeriod[] = ['manha', 'tarde', 'noite'];

export function MoodCheckinModal({
  visible,
  period,
  busy,
  notice,
  allowPeriodPick = false,
  lockedPeriods,
  dayLevels,
  compareLabel,
  initialLevel,
  initialNote = '',
  initialFactors,
  onSave,
  onDismiss,
}: {
  visible: boolean;
  period: MoodPeriod;
  busy: boolean;
  notice: string;
  allowPeriodPick?: boolean;
  lockedPeriods?: readonly MoodPeriod[];
  /** Níveis já salvos do dia (para cards MANHÃ/TARDE/NOITE). */
  dayLevels?: Partial<Record<MoodPeriod, number | null>>;
  /** Comparativo já calculado (ex.: +25% vs. ontem). */
  compareLabel?: string;
  initialLevel?: number | null;
  initialNote?: string;
  initialFactors?: readonly MoodInfluenceId[];
  onSave: (level: number, period: MoodPeriod, note: string, factors: MoodInfluenceId[]) => void;
  onDismiss: () => void;
}) {
  useModalGate(visible);
  const insets = useSafeAreaInsets();

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onDismiss} statusBarTranslucent>
      <View style={[styles.scrim, { paddingTop: Math.max(insets.top, 12), paddingBottom: Math.max(insets.bottom, 12) }]}>
        {visible ? (
          <MoodCheckinForm
            key={`${period}-${initialLevel ?? 'new'}-${initialNote}`}
            period={period}
            busy={busy}
            notice={notice}
            allowPeriodPick={allowPeriodPick}
            lockedPeriods={lockedPeriods}
            dayLevels={dayLevels}
            compareLabel={compareLabel}
            initialLevel={initialLevel}
            initialNote={initialNote}
            initialFactors={initialFactors}
            onSave={onSave}
            onDismiss={onDismiss}
          />
        ) : null}
      </View>
    </Modal>
  );
}

function MoodCheckinForm({
  period,
  busy,
  notice,
  allowPeriodPick,
  lockedPeriods,
  dayLevels,
  compareLabel,
  initialLevel,
  initialNote,
  initialFactors,
  onSave,
  onDismiss,
}: {
  period: MoodPeriod;
  busy: boolean;
  notice: string;
  allowPeriodPick: boolean;
  lockedPeriods?: readonly MoodPeriod[];
  dayLevels?: Partial<Record<MoodPeriod, number | null>>;
  compareLabel?: string;
  initialLevel?: number | null;
  initialNote: string;
  initialFactors?: readonly MoodInfluenceId[];
  onSave: (level: number, period: MoodPeriod, note: string, factors: MoodInfluenceId[]) => void;
  onDismiss: () => void;
}) {
  const seededLevel = initialLevel != null && Number.isFinite(initialLevel) ? Math.round(initialLevel) : 6;
  const [level, setLevel] = useState(seededLevel);
  const [selectedPeriod, setSelectedPeriod] = useState<MoodPeriod>(period);
  const [note, setNote] = useState(initialNote);
  const [factors, setFactors] = useState<MoodInfluenceId[]>(() => sanitizeMoodInfluences(initialFactors));
  const [confirmed, setConfirmed] = useState(initialLevel != null);

  const expression = moodExpressionForLevel(level);
  const previewLevels = useMemo(() => {
    const map: Record<MoodPeriod, number | null> = {
      manha: dayLevels?.manha ?? null,
      tarde: dayLevels?.tarde ?? null,
      noite: dayLevels?.noite ?? null,
    };
    if (confirmed) {
      map[selectedPeriod] = level;
    }
    return map;
  }, [confirmed, dayLevels, level, selectedPeriod]);

  const recorded = periods.filter((item) => previewLevels[item] != null);
  const average =
    recorded.length === 0
      ? null
      : recorded.reduce((sum, item) => sum + (previewLevels[item] as number), 0) / recorded.length;
  const scorePercent = average == null ? null : Math.round(average * 10 * 100) / 100;

  function toggleFactor(id: MoodInfluenceId) {
    setFactors((current) => (current.includes(id) ? current.filter((item) => item !== id) : [...current, id]));
  }

  return (
    <View accessibilityViewIsModal style={styles.card}>
      <View style={styles.head}>
        <View style={styles.headCopy}>
          <Text style={styles.kicker}>Check-in inteligente do humor</Text>
          <Text style={styles.sub}>Registre como você está se sentindo agora.</Text>
        </View>
        <Pressable accessibilityRole="button" accessibilityLabel="Fechar" onPress={onDismiss} style={styles.close}>
          <Text style={styles.closeLabel}>×</Text>
        </Pressable>
      </View>

      <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">
        <View style={styles.topMetrics}>
          <PercentRing percent={scorePercent} size={96} caption="Score do humor" />
          <View style={styles.topMeta}>
            <Text style={styles.topMetaLine}>
              {recorded.length} registro{recorded.length === 1 ? '' : 's'} hoje
            </Text>
            <Text style={styles.topMetaCompare}>{compareLabel ?? 'Sem comparação'}</Text>
            <Text style={styles.topMetaLine}>
              Média do dia:{' '}
              {average == null ? 'Sem registro' : `${average.toFixed(1).replace('.', ',')}/10`}
            </Text>
          </View>
        </View>

        <View style={styles.heroRow}>
          <Text style={styles.face}>{moodExpressionFace(expression)}</Text>
          <View style={styles.heroCopy}>
            <Text style={styles.heroTitle}>
              Seu humor agora é <Text style={styles.heroAccent}>{moodExpressionLabel(expression)}</Text>
            </Text>
            <Text style={styles.heroNote}>Nota: {level.toFixed(1).replace('.', ',')} / 10</Text>
            <Text style={styles.heroHint}>{moodExpressionHint(expression)}</Text>
          </View>
        </View>

        <CheckinGoldSlider
          value={level}
          min={MOOD_LEVEL_MIN}
          max={MOOD_LEVEL_MAX}
          step={1}
          marks={[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10]}
          onChange={(next) => {
            setLevel(next);
            setConfirmed(true);
          }}
          accessibilityLabel="Barra de humor de 0 a 10"
        />

        {allowPeriodPick ? (
          <>
            <Text style={styles.label}>Período do registro</Text>
            <View style={styles.periods}>
              {periods.map((item) => {
                const locked = lockedPeriods?.includes(item) && item !== selectedPeriod;
                const on = selectedPeriod === item;
                return (
                  <Pressable
                    key={item}
                    accessibilityRole="button"
                    accessibilityState={{ selected: on, disabled: Boolean(locked) }}
                    disabled={Boolean(locked)}
                    onPress={() => setSelectedPeriod(item)}
                    style={[styles.period, on && styles.periodOn, locked && styles.disabled]}>
                    <Text style={[styles.periodLabel, on && styles.periodLabelOn]}>{moodPeriodLabel[item]}</Text>
                  </Pressable>
                );
              })}
            </View>
          </>
        ) : (
          <Text style={styles.periodHint}>{moodPeriodOrdinal(selectedPeriod)}</Text>
        )}

        <View style={styles.dayCards}>
          {periods.map((item) => {
            const value = previewLevels[item];
            return (
              <View key={item} style={styles.dayCard}>
                <Text style={styles.dayCardTitle}>{moodPeriodLabel[item]}</Text>
                <Text style={styles.dayCardValue}>{value == null ? '—/10' : `${value}/10`}</Text>
              </View>
            );
          })}
        </View>
        <Text style={styles.averagePill}>
          Média do dia:{' '}
          {average == null
            ? 'Sem registro'
            : `${average.toFixed(1).replace('.', ',')} / 10 → ${moodExpressionLabel(moodExpressionForLevel(average))}`}
        </Text>

        <Text style={styles.label}>O que mais influencia no seu humor? (opcional)</Text>
        <Text style={styles.help}>
          Selecione os fatores que influenciaram seu humor, positiva ou negativamente. Isso ajuda a personalizar seus
          insights, sem alterar sua pontuação.
        </Text>
        <View style={styles.tags}>
          {MOOD_INFLUENCE_FACTORS.map((item) => {
            const on = factors.includes(item.id);
            return (
              <Pressable
                key={item.id}
                accessibilityRole="button"
                accessibilityState={{ selected: on }}
                onPress={() => toggleFactor(item.id)}
                style={[styles.tag, on && styles.tagOn]}>
                <Text style={[styles.tagLabel, on && styles.tagLabelOn]}>
                  {on ? '✓ ' : ''}
                  {item.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <Text style={styles.label}>Observação (opcional)</Text>
        <TextInput
          value={note}
          onChangeText={setNote}
          placeholder="Ex.: Me senti mais motivado após o treino."
          placeholderTextColor="#6F6A62"
          style={styles.note}
          multiline
          maxLength={500}
        />

        {notice ? <Text style={styles.notice}>{notice}</Text> : null}
      </ScrollView>

      <Pressable
        accessibilityRole="button"
        accessibilityState={{ disabled: busy || !confirmed }}
        disabled={busy || !confirmed}
        onPress={() => onSave(level, selectedPeriod, note, sanitizeMoodInfluences(factors))}
        style={[styles.primary, (!confirmed || busy) && styles.disabled]}>
        <Text style={styles.primaryLabel}>{busy ? 'Salvando' : 'Salvar check-in →'}</Text>
      </Pressable>
      <Pressable accessibilityRole="button" onPress={onDismiss} style={styles.secondary}>
        <Text style={styles.secondaryLabel}>Agora não</Text>
      </Pressable>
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
  topMetaLine: {
    color: ui.muted,
    fontFamily: fonts.display,
    fontSize: 11,
    letterSpacing: 0.4,
    textTransform: 'uppercase',
  },
  topMetaCompare: {
    color: '#3DDC84',
    fontFamily: fonts.display,
    fontSize: 12,
    letterSpacing: 0.4,
    textTransform: 'uppercase',
  },
  heroRow: { flexDirection: 'row', gap: 12, alignItems: 'center', marginTop: 12 },
  face: { fontSize: 52, lineHeight: 58 },
  heroCopy: { flex: 1, minWidth: 0, gap: 4 },
  heroTitle: {
    color: ui.text,
    fontFamily: fonts.display,
    fontSize: 14,
    letterSpacing: 0.4,
    textTransform: 'uppercase',
  },
  heroAccent: { color: ui.champagne },
  heroNote: {
    color: ui.champagne,
    fontFamily: fonts.display,
    fontSize: 12,
    letterSpacing: 0.6,
    textTransform: 'uppercase',
  },
  heroHint: { color: ui.muted, fontFamily: fonts.text, fontSize: 12, lineHeight: 16 },
  label: {
    marginTop: 16,
    color: ui.text,
    fontFamily: fonts.display,
    fontSize: 12,
    letterSpacing: 0.6,
    textTransform: 'uppercase',
  },
  help: { marginTop: 6, color: ui.muted, fontFamily: fonts.text, fontSize: 12, lineHeight: 16 },
  periodHint: {
    marginTop: 10,
    color: ui.champagne,
    fontFamily: fonts.display,
    fontSize: 11,
    letterSpacing: 1,
    textTransform: 'uppercase',
  },
  periods: { marginTop: 10, flexDirection: 'row', gap: 8 },
  period: {
    flex: 1,
    minHeight: 40,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(243,239,232,0.18)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  periodOn: { borderColor: '#E8C99B', backgroundColor: 'rgba(232,201,155,0.14)' },
  periodLabel: { color: ui.muted, fontFamily: fonts.display, fontSize: 12, textTransform: 'uppercase' },
  periodLabelOn: { color: ui.champagne },
  dayCards: { marginTop: 14, flexDirection: 'row', gap: 8 },
  dayCard: {
    flex: 1,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(232,201,155,0.28)',
    backgroundColor: 'rgba(10,10,10,0.9)',
    paddingVertical: 10,
    paddingHorizontal: 8,
    alignItems: 'center',
    gap: 4,
  },
  dayCardTitle: {
    color: ui.muted,
    fontFamily: fonts.display,
    fontSize: 10,
    letterSpacing: 0.6,
    textTransform: 'uppercase',
  },
  dayCardValue: { color: ui.text, fontFamily: fonts.display, fontSize: 14 },
  averagePill: {
    marginTop: 10,
    color: ui.champagne,
    fontFamily: fonts.display,
    fontSize: 11,
    letterSpacing: 0.5,
    textTransform: 'uppercase',
    textAlign: 'center',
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
  tagLabel: { color: ui.muted, fontFamily: fonts.display, fontSize: 12, textTransform: 'uppercase' },
  tagLabelOn: { color: ui.champagne },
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
});
