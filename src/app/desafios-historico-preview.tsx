import { Redirect } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { DesafiosExperience, type DesafiosScreenView } from '@/components/desafios-experience';
import { fonts } from '@/constants/theme';
import type { ChallengeHistoryItem, ChallengeSnapshot } from '@/lib/desafios-api';
import { emptyCommitments } from '@/lib/desafios';
import { areDevPreviewsAllowed } from '@/lib/dev-preview';
import type { JourneyId } from '@/lib/profile';

/**
 * Harness visual (QA) — Histórico / Conquistados / Rescindidos / modal.
 * Apenas desenvolvimento. Em produção redireciona para `/`.
 * Query: ?view=history|history-concluded|history-rescinded|modal&journey=metime|womantime
 */
function queryParam(name: string) {
  if (typeof window === 'undefined') {
    return '';
  }
  return new URLSearchParams(window.location.search).get(name) ?? '';
}

function queryJourney(): JourneyId {
  return queryParam('journey') === 'womantime' ? 'womantime' : 'metime';
}

function queryView(): DesafiosScreenView | 'modal' {
  const value = queryParam('view');
  if (value === 'history-concluded' || value === 'history-rescinded' || value === 'history' || value === 'modal') {
    return value;
  }
  return 'history';
}

const sampleHistory: ChallengeHistoryItem[] = [
  { id: 'c1', status: 'concluded', durationDays: 7, startsOn: '2026-11-20', endsOn: '2026-11-26', signedAt: '2026-11-20T12:00:00Z', closedAt: '2026-11-26T23:00:00Z' },
  { id: 'r1', status: 'rescinded', durationDays: 14, startsOn: '2026-11-01', endsOn: '2026-11-14', signedAt: '2026-11-01T12:00:00Z', closedAt: '2026-11-08T23:00:00Z' },
  { id: 'c2', status: 'concluded', durationDays: 21, startsOn: '2026-10-01', endsOn: '2026-10-21', signedAt: '2026-10-01T12:00:00Z', closedAt: '2026-10-21T23:00:00Z' },
  { id: 'r2', status: 'rescinded', durationDays: 30, startsOn: '2026-09-01', endsOn: '2026-09-30', signedAt: '2026-09-01T12:00:00Z', closedAt: '2026-09-12T23:00:00Z' },
  { id: 'c3', status: 'concluded', durationDays: 28, startsOn: '2026-08-01', endsOn: '2026-08-28', signedAt: '2026-08-01T12:00:00Z', closedAt: '2026-08-28T23:00:00Z' },
  { id: 'replaced', status: 'replaced', durationDays: 7, startsOn: '2026-07-01', endsOn: '2026-07-07', signedAt: '2026-07-01T12:00:00Z', closedAt: '2026-07-03T12:00:00Z' },
];

const previewSnapshot: ChallengeSnapshot = {
  plan: 'premium',
  today: '2026-12-08',
  firstName: 'Preview',
  draft: { durationDays: 7, commitments: emptyCommitments() },
  active: null,
  notice: { id: 'notice-1', failedOn: '2026-12-03', pillar: 'espirito' },
  counts: {
    concluded: sampleHistory.filter((item) => item.status === 'concluded').length,
    rescinded: sampleHistory.filter((item) => item.status === 'rescinded').length,
  },
  history: sampleHistory,
  message: '',
};

function DesafiosHistoricoPreviewDev() {
  const initialJourney = useMemo(() => queryJourney(), []);
  const initialView = useMemo(() => queryView(), []);
  const [journey, setJourney] = useState<JourneyId>(initialJourney);
  const [view, setView] = useState<DesafiosScreenView>(initialView === 'modal' ? 'home' : initialView);
  const [noticeVisible, setNoticeVisible] = useState(initialView === 'modal');

  return (
    <View style={styles.wrap}>
      <View style={styles.switchRow}>
        <Pressable accessibilityRole="button" onPress={() => setJourney('metime')} style={[styles.switchChip, journey === 'metime' && styles.switchOn]}>
          <Text style={[styles.switchLabel, journey === 'metime' && styles.switchLabelOn]}>MAN TIME</Text>
        </Pressable>
        <Pressable accessibilityRole="button" onPress={() => setJourney('womantime')} style={[styles.switchChip, journey === 'womantime' && styles.switchOn]}>
          <Text style={[styles.switchLabel, journey === 'womantime' && styles.switchLabelOn]}>WOMAN TIME</Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          onPress={() => { setView('history'); setNoticeVisible(false); }}
          style={[styles.switchChip, view === 'history' && !noticeVisible && styles.switchOn]}>
          <Text style={[styles.switchLabel, view === 'history' && !noticeVisible && styles.switchLabelOn]}>Histórico</Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          onPress={() => { setView('history-concluded'); setNoticeVisible(false); }}
          style={[styles.switchChip, view === 'history-concluded' && styles.switchOn]}>
          <Text style={[styles.switchLabel, view === 'history-concluded' && styles.switchLabelOn]}>Conquistados</Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          onPress={() => { setView('history-rescinded'); setNoticeVisible(false); }}
          style={[styles.switchChip, view === 'history-rescinded' && styles.switchOn]}>
          <Text style={[styles.switchLabel, view === 'history-rescinded' && styles.switchLabelOn]}>Rescindidos</Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          onPress={() => { setView('home'); setNoticeVisible(true); }}
          style={[styles.switchChip, noticeVisible && styles.switchOn]}>
          <Text style={[styles.switchLabel, noticeVisible && styles.switchLabelOn]}>Modal</Text>
        </Pressable>
      </View>
      <DesafiosExperience
        snapshot={previewSnapshot}
        access="premium"
        journey={journey}
        view={view}
        document={null}
        noticeVisible={noticeVisible}
        message=""
        pending={false}
        onBack={() => {
          if (view === 'history-concluded' || view === 'history-rescinded') {
            setView('history');
            return;
          }
          setView('history');
        }}
        onView={setView}
        onDraft={() => undefined}
        onSign={() => undefined}
        onCheckIn={() => undefined}
        onAcknowledge={() => setNoticeVisible(false)}
        onHideNotice={() => setNoticeVisible(false)}
        onReplace={() => undefined}
        onOpenDocument={() => undefined}
      />
    </View>
  );
}

export default function DesafiosHistoricoPreview() {
  if (!areDevPreviewsAllowed()) {
    return <Redirect href="/" />;
  }
  return <DesafiosHistoricoPreviewDev />;
}

const styles = StyleSheet.create({
  wrap: { flex: 1, backgroundColor: '#050505' },
  switchRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    paddingHorizontal: 12,
    paddingTop: 8,
    zIndex: 2,
  },
  switchChip: {
    minHeight: 28,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: 'rgba(230,210,174,0.45)',
    paddingHorizontal: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  switchOn: { backgroundColor: '#E6D2AE', borderColor: '#E6D2AE' },
  switchLabel: { color: '#F3EFE8', fontFamily: fonts.display, fontSize: 10, letterSpacing: 0.3 },
  switchLabelOn: { color: '#161412' },
});
