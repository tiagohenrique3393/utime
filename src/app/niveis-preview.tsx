import { Redirect, useLocalSearchParams } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { AppScreen } from '@/components/app-screen';
import { evo } from '@/components/evolution-palette';
import { EvoHeader, EvoTitle } from '@/components/evolution-ui';
import { LevelsBoard } from '@/components/levels-board';
import { ProfilePlanet } from '@/components/profile-planet';
import { areDevPreviewsAllowed } from '@/lib/dev-preview';
import type { EvolutionState } from '@/lib/evolution-data';
import { accessibleLevel } from '@/lib/xp-rules';

function fixture(balance: number, premium: boolean): EvolutionState {
  const level = accessibleLevel(balance, premium);
  return {
    today: '2026-12-31',
    premium,
    balance,
    level,
    startedOn: '2026-11-01',
    streakDays: 0,
    levels: [{ level: 1, reachedOn: '2026-11-01', balance: 0, category: null, xp: null }],
    lastCredit: null,
    sealCounts: null,
    pending: { seals: [], level: null },
  };
}

export default function LevelsPreviewScreen() {
  const params = useLocalSearchParams<{ cena?: string }>();
  if (!areDevPreviewsAllowed()) {
    return <Redirect href="/" />;
  }
  const scene = Array.isArray(params.cena) ? params.cena[0] : params.cena;
  const state =
    scene === 'bronze'
      ? fixture(250, false)
      : scene === 'meio'
        ? fixture(125, false)
        : scene === 'premium'
          ? fixture(6000, true)
          : scene === 'zenite'
            ? fixture(60000, true)
            : scene === 'acima'
              ? fixture(750, false)
              : fixture(0, false);
  return (
    <AppScreen backgroundColor={evo.page} backdrop={<ProfilePlanet placement="low" />}>
      <EvoHeader journey="metime" onBack={() => undefined} />
      <EvoTitle title="NÍVEIS DE EVOLUÇÃO" subtitle="Seu caminho até o Zênite." align="center" />
      <LevelsBoard state={state} />
      <View style={styles.space} />
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  space: { height: 24 },
});
