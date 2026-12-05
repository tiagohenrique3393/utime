import { Redirect } from 'expo-router';
import { StyleSheet, Text, View, useWindowDimensions } from 'react-native';

import { CircleBoard } from '@/components/circle-board';
import { CirclePlanet } from '@/components/circle-planet';
import { fonts } from '@/constants/theme';
import type { CircleEntry, CirclePerson, CircleState } from '@/lib/circle-api';
import { areDevPreviewsAllowed } from '@/lib/dev-preview';

const page = '#050505';

const state: CircleState = {
  enrolled: true,
  handle: 'tiago',
  joinedAt: '2025-01-01',
  alta: 2,
  media: 4,
  baixa: 4,
  ready: true,
  returning: false,
};

const entriesTodos: CircleEntry[] = [
  {
    userId: 'u1',
    name: 'Tiago Henrique',
    handle: 'tiago',
    score: 195,
    position: 1,
    podiums: 8,
    firsts: 8,
    seconds: 0,
    thirds: 0,
    avatarPath: null,
  },
  {
    userId: 'u2',
    name: 'Francine',
    handle: 'francine',
    score: 0,
    position: 2,
    podiums: 3,
    firsts: 0,
    seconds: 2,
    thirds: 1,
    avatarPath: null,
  },
  {
    userId: 'u3',
    name: 'Tiago Henrique',
    handle: 'tiago2',
    score: 0,
    position: 3,
    podiums: 0,
    firsts: 0,
    seconds: 0,
    thirds: 0,
    avatarPath: null,
  },
];

const entriesAmigos: CircleEntry[] = [
  {
    userId: 'u1',
    name: 'Tiago Henrique',
    handle: 'tiago',
    score: 195,
    position: 1,
    podiums: 8,
    firsts: 8,
    seconds: 0,
    thirds: 0,
    avatarPath: null,
  },
  {
    userId: 'u2',
    name: 'Francine',
    handle: 'francine',
    score: 0,
    position: 2,
    podiums: 3,
    firsts: 0,
    seconds: 2,
    thirds: 1,
    avatarPath: null,
  },
];

const faces: CirclePerson[] = [
  { userId: 'u2', name: 'Francine', handle: 'francine', relation: 'friend', avatarPath: null },
  { userId: 'u3', name: 'Outro', handle: 'outro', relation: 'friend', avatarPath: null },
];

/**
 * Harness visual (QA) — monta CircleBoard com fixtures reais do componente.
 * Não altera lógica de produção; bloqueado em produção.
 */
function RankingVisualPreviewDev() {
  const { width } = useWindowDimensions();
  const scope = typeof window !== 'undefined' && /scope=amigos/.test(window.location.search) ? 'amigos' : 'todos';
  const entries = scope === 'amigos' ? entriesAmigos : entriesTodos;

  return (
    <View style={[styles.root, { width: Math.min(430, width) }]}>
      <View style={styles.backdrop} pointerEvents="none">
        <CirclePlanet footing={scope === 'amigos'} cinematic />
      </View>
      <Text style={styles.eyebrow}>{`Ranking • ${scope === 'amigos' ? 'AMIGOS' : 'TODOS'}`}</Text>
      <CircleBoard
        userId="u1"
        state={state}
        kind="semana"
        start="2026-11-30"
        todayStart="2026-11-30"
        scope={scope}
        entries={entries}
        faces={faces}
        notice=""
        previousRank={3}
        priorRankSource="found"
        onKind={() => undefined}
        onShift={() => undefined}
        onScope={() => undefined}
        onEnroll={() => undefined}
        onLeave={() => undefined}
        plan="premium"
      />
    </View>
  );
}

export default function RankingVisualPreview() {
  if (!areDevPreviewsAllowed()) {
    return <Redirect href="/" />;
  }
  return <RankingVisualPreviewDev />;
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    alignSelf: 'center',
    backgroundColor: page,
    paddingHorizontal: 16,
    paddingTop: 18,
    paddingBottom: 40,
    minHeight: '100%',
    overflow: 'hidden',
  },
  backdrop: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
  },
  eyebrow: {
    textAlign: 'center',
    color: 'rgba(245,242,237,0.45)',
    fontFamily: fonts.text,
    fontSize: 11,
    letterSpacing: 0.6,
    marginBottom: 10,
  },
});
