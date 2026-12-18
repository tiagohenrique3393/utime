import { Redirect } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { DesafiosExperience, type DesafiosScreenView } from '@/components/desafios-experience';
import { fonts } from '@/constants/theme';
import type { ActiveChallenge, ChallengeSnapshot } from '@/lib/desafios-api';
import {
  addDays,
  buildObligations,
  contractSpan,
  emptyCommitments,
  type ChallengeCommitment,
  type ChallengePillar,
} from '@/lib/desafios';
import { areDevPreviewsAllowed } from '@/lib/dev-preview';
import { todayKey } from '@/lib/habit-day';
import type { JourneyId } from '@/lib/profile';

/**
 * Harness visual (QA) — DESAFIOS Premium (home setup + contrato ativo) sem auth.
 * Disponível apenas em desenvolvimento. Em produção redireciona para `/`.
 * Query: ?journey=metime|womantime&view=home|track&days=7|14|21|28
 */
function queryJourney(): JourneyId {
  if (typeof window === 'undefined') {
    return 'metime';
  }
  const value = new URLSearchParams(window.location.search).get('journey');
  return value === 'womantime' ? 'womantime' : 'metime';
}

function queryView(): DesafiosScreenView {
  if (typeof window === 'undefined') {
    return 'track';
  }
  return new URLSearchParams(window.location.search).get('view') === 'home' ? 'home' : 'track';
}

function queryDays(): 7 | 14 | 21 | 28 {
  if (typeof window === 'undefined') {
    return 28;
  }
  const value = Number(new URLSearchParams(window.location.search).get('days'));
  return value === 7 || value === 14 || value === 21 || value === 28 ? value : 28;
}

/** Dia corrente do contrato no harness (1..duration). Default: meio do contrato (legado). */
function queryDay(durationDays: 7 | 14 | 21 | 28): number {
  if (typeof window === 'undefined') {
    return Math.min(16, durationDays);
  }
  const raw = Number(new URLSearchParams(window.location.search).get('day'));
  if (Number.isFinite(raw) && raw >= 1 && raw <= durationDays) {
    return Math.floor(raw);
  }
  return Math.min(16, durationDays);
}

const commitments: ChallengeCommitment[] = [
  { pillar: 'corpo', text: 'Treino todo dia', frequency: { kind: 'daily' } },
  { pillar: 'mente', text: 'Ler 10 páginas', frequency: { kind: 'daily' } },
  { pillar: 'espirito', text: 'Meditar 10 min', frequency: { kind: 'daily' } },
];

function previewActive(today: string, durationDays: 7 | 14 | 21 | 28, currentDay: number): ActiveChallenge {
  const dayIndex = Math.max(0, Math.min(durationDays, currentDay) - 1);
  const startsOn = addDays(today, -dayIndex);
  const span = contractSpan(startsOn, durationDays);
  const built = buildObligations(commitments, startsOn, durationDays);
  const obligations = built.ok ? built.obligations : [];
  const checkins = [] as { pillar: ChallengePillar; date: string }[];
  for (let offset = 0; offset < dayIndex; offset += 1) {
    const date = addDays(startsOn, offset);
    for (const pillar of ['corpo', 'mente', 'espirito'] as const) {
      checkins.push({ pillar, date });
    }
  }
  return {
    id: 'preview-active',
    status: 'active',
    durationDays,
    startsOn: span.startsOn,
    endsOn: span.endsOn,
    signedAt: `${startsOn}T12:00:00.000Z`,
    clauseVersion: 'desafios-1',
    signatureMode: 'typed',
    signatureText: 'Preview',
    signatureStrokes: [],
    commitments,
    obligations,
    checkins,
    failureOn: null,
    failurePillar: null,
    failureReason: null,
    concludedAt: null,
    rescindedAt: null,
  };
}

function DesafiosVisualPreviewDev() {
  const initialJourney = useMemo(() => queryJourney(), []);
  const initialView = useMemo(() => queryView(), []);
  const initialDays = useMemo(() => queryDays(), []);
  const initialDay = useMemo(() => queryDay(initialDays), [initialDays]);
  const today = todayKey();
  const [journey, setJourney] = useState<JourneyId>(initialJourney);
  const [view, setView] = useState<DesafiosScreenView>(initialView);
  const [durationDays, setDurationDays] = useState<7 | 14 | 21 | 28>(initialDays);
  const [currentDay, setCurrentDay] = useState(initialDay);
  const [checkinsExtra, setCheckinsExtra] = useState<ChallengePillar[]>([]);
  const active = useMemo(() => {
    const base = previewActive(today, durationDays, currentDay);
    if (checkinsExtra.length === 0) {
      return base;
    }
    return {
      ...base,
      checkins: [
        ...base.checkins,
        ...checkinsExtra.map((pillar) => ({ pillar, date: today })),
      ],
    };
  }, [today, durationDays, currentDay, checkinsExtra]);

  const snapshot: ChallengeSnapshot = {
    plan: 'premium',
    today,
    firstName: 'Preview',
    draft: { durationDays, commitments: emptyCommitments() },
    active: view === 'home' && durationDays ? null : active,
    notice: null,
    counts: { concluded: 2, rescinded: 1 },
    history: [],
    message: '',
  };

  return (
    <View style={styles.wrap}>
      <View style={styles.switchRow}>
        <Pressable
          accessibilityRole="button"
          onPress={() => setJourney('metime')}
          style={[styles.switchChip, journey === 'metime' && styles.switchOn]}>
          <Text style={[styles.switchLabel, journey === 'metime' && styles.switchLabelOn]}>MAN TIME</Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          onPress={() => setJourney('womantime')}
          style={[styles.switchChip, journey === 'womantime' && styles.switchOn]}>
          <Text style={[styles.switchLabel, journey === 'womantime' && styles.switchLabelOn]}>WOMAN TIME</Text>
        </Pressable>
      </View>
      <View style={styles.switchRow}>
        <Pressable
          accessibilityRole="button"
          onPress={() => { setView('track'); setCheckinsExtra([]); }}
          style={[styles.switchChip, view === 'track' && styles.switchOn]}>
          <Text style={[styles.switchLabel, view === 'track' && styles.switchLabelOn]}>CONTRATO</Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          onPress={() => setView('home')}
          style={[styles.switchChip, view === 'home' && styles.switchOn]}>
          <Text style={[styles.switchLabel, view === 'home' && styles.switchLabelOn]}>SETUP</Text>
        </Pressable>
        {([7, 14, 21, 28] as const).map((days) => (
          <Pressable
            key={days}
            accessibilityRole="button"
            onPress={() => {
              setDurationDays(days);
              setCurrentDay((day) => Math.min(day, days));
              setCheckinsExtra([]);
            }}
            style={[styles.miniChip, durationDays === days && styles.switchOn]}>
            <Text style={[styles.switchLabel, durationDays === days && styles.switchLabelOn]}>{days}</Text>
          </Pressable>
        ))}
        {([1, 2, durationDays] as const).filter((value, index, all) => all.indexOf(value) === index).map((day) => (
          <Pressable
            key={`day-${day}`}
            accessibilityRole="button"
            onPress={() => { setCurrentDay(day); setCheckinsExtra([]); }}
            style={[styles.miniChip, currentDay === day && styles.switchOn]}>
            <Text style={[styles.switchLabel, currentDay === day && styles.switchLabelOn]}>{`D${day}`}</Text>
          </Pressable>
        ))}
      </View>
      <DesafiosExperience
        snapshot={view === 'home' ? { ...snapshot, active: null, draft: { durationDays, commitments } } : { ...snapshot, active }}
        access="premium"
        journey={journey}
        view={view === 'home' ? 'home' : 'track'}
        document={null}
        noticeVisible={false}
        message=""
        pending={false}
        onBack={() => undefined}
        onView={(next) => setView(next)}
        onDraft={() => undefined}
        onSign={() => undefined}
        onCheckIn={(pillar) => {
          setCheckinsExtra((current) => (current.includes(pillar) ? current : [...current, pillar]));
        }}
        onAcknowledge={() => undefined}
        onHideNotice={() => undefined}
        onReplace={() => undefined}
        onOpenDocument={() => setView('document')}
      />
    </View>
  );
}

export default function DesafiosVisualPreview() {
  if (!areDevPreviewsAllowed()) {
    return <Redirect href="/" />;
  }
  return <DesafiosVisualPreviewDev />;
}

const styles = StyleSheet.create({
  wrap: { flex: 1, backgroundColor: '#050505' },
  switchRow: {
    flexDirection: 'row',
    gap: 8,
    paddingHorizontal: 16,
    paddingTop: 10,
    zIndex: 2,
    flexWrap: 'wrap',
  },
  switchChip: {
    flex: 1,
    minHeight: 32,
    minWidth: 96,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: 'rgba(230,210,174,0.45)',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(8,7,6,0.9)',
  },
  miniChip: {
    minHeight: 32,
    minWidth: 40,
    paddingHorizontal: 10,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: 'rgba(230,210,174,0.45)',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(8,7,6,0.9)',
  },
  switchOn: { backgroundColor: '#E6D2AE', borderColor: '#E6D2AE' },
  switchLabel: { color: '#E6D2AE', fontFamily: fonts.display, fontSize: 11, letterSpacing: 0.6 },
  switchLabelOn: { color: '#161412' },
});
