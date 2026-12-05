import { Redirect } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { DesafiosExperience } from '@/components/desafios-experience';
import { fonts } from '@/constants/theme';
import type { ChallengeSnapshot } from '@/lib/desafios-api';
import { emptyCommitments } from '@/lib/desafios';
import { areDevPreviewsAllowed } from '@/lib/dev-preview';
import { todayKey } from '@/lib/habit-day';
import type { JourneyId } from '@/lib/profile';

/**
 * Harness visual (QA) — home de DESAFIOS Premium sem auth.
 * Disponível apenas em desenvolvimento. Em produção redireciona para `/`.
 * Query local: ?journey=metime|womantime
 */
function queryJourney(): JourneyId {
  if (typeof window === 'undefined') {
    return 'metime';
  }
  const value = new URLSearchParams(window.location.search).get('journey');
  return value === 'womantime' ? 'womantime' : 'metime';
}

const blank: ChallengeSnapshot = {
  plan: 'premium',
  today: todayKey(),
  firstName: 'Preview',
  draft: { durationDays: 7, commitments: emptyCommitments() },
  active: null,
  notice: null,
  counts: { concluded: 0, rescinded: 0 },
  history: [],
  message: '',
};

function DesafiosVisualPreviewDev() {
  const initial = useMemo(() => queryJourney(), []);
  const [journey, setJourney] = useState<JourneyId>(initial);
  const [draft, setDraft] = useState(blank.draft);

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
      <DesafiosExperience
        snapshot={{ ...blank, draft }}
        access="premium"
        journey={journey}
        view="home"
        document={null}
        noticeVisible={false}
        message=""
        pending={false}
        onBack={() => undefined}
        onView={() => undefined}
        onDraft={setDraft}
        onSign={() => undefined}
        onCheckIn={() => undefined}
        onAcknowledge={() => undefined}
        onHideNotice={() => undefined}
        onReplace={() => undefined}
        onOpenDocument={() => undefined}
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
  },
  switchChip: {
    flex: 1,
    minHeight: 32,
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
