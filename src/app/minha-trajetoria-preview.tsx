import { Redirect, useLocalSearchParams } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { AppScreen } from '@/components/app-screen';
import { evo } from '@/components/evolution-palette';
import { ProfilePlanet } from '@/components/profile-planet';
import { TrajectoryView } from '@/components/trajectory-view';
import { areDevPreviewsAllowed } from '@/lib/dev-preview';
import type { EvolutionState, LevelRecord, XpEvent } from '@/lib/evolution-data';
import { accessibleLevel, levelRequirement, type LevelId } from '@/lib/xp-rules';

function reached(balance: number, premium: boolean, today: string): LevelRecord[] {
  const top = accessibleLevel(balance, premium);
  const start = '2026-12-20';
  return Array.from({ length: top }, (_, index) => {
    const level = (index + 1) as LevelId;
    return {
      level,
      reachedOn: level === 1 ? start : today,
      balance: levelRequirement(level),
      category: null,
      xp: null,
    };
  });
}

function credit(today: string, done: number, planned: number): XpEvent {
  return {
    id: 21,
    category: 'daily_habits',
    xp: 25,
    balanceAfter: 0,
    referenceDate: today,
    metadata: { done, planned },
  };
}

function fixture(balance: number, premium: boolean, options?: { empty?: boolean; habits?: [number, number] }): EvolutionState {
  const today = '2027-01-01';
  const yesterday = '2026-12-31';
  const last = options?.empty ? null : { ...credit(yesterday, options?.habits?.[0] ?? 9, options?.habits?.[1] ?? 11), balanceAfter: balance };
  return {
    today,
    premium,
    balance,
    level: accessibleLevel(balance, premium),
    startedOn: '2026-12-20',
    streakDays: 0,
    levels: options?.empty ? [] : reached(balance, premium, yesterday),
    lastCredit: last,
    sealCounts: null,
    pending: { seals: [], level: null },
  };
}

export default function TrajectoryPreviewScreen() {
  const params = useLocalSearchParams<{ cena?: string }>();
  if (!areDevPreviewsAllowed()) {
    return <Redirect href="/" />;
  }
  const scene = Array.isArray(params.cena) ? params.cena[0] : params.cena;
  const state =
    scene === 'b'
      ? fixture(4500, true, { habits: [9, 11] })
      : scene === 'c'
        ? fixture(250, false)
        : scene === 'd'
          ? fixture(60000, true)
          : scene === 'e'
            ? fixture(0, false, { empty: true })
            : fixture(125, false, { habits: [9, 11] });
  return (
    <AppScreen backgroundColor={evo.page} backdrop={<ProfilePlanet placement="low" />}>
      <TrajectoryView state={state} historyEnabled={false} />
      <View style={styles.space} />
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  space: { height: 24 },
});
