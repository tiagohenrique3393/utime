import { useSyncExternalStore } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppScreen } from '@/components/app-screen';
import { evo } from '@/components/evolution-palette';
import { EvoHeader, EvoTitle, EvolutionUnavailable, goBack } from '@/components/evolution-ui';
import { LevelsBoard } from '@/components/levels-board';
import { ProfilePlanet } from '@/components/profile-planet';
import { refreshEvolution, useEvolution } from '@/lib/evolution';
import { getProfileSnapshot, subscribeProfile } from '@/lib/profile';
import { useRequireSession } from '@/lib/require-session';

export default function LevelsScreen() {
  const signedIn = useRequireSession();
  const profile = useSyncExternalStore(subscribeProfile, getProfileSnapshot, getProfileSnapshot);
  const { status, state } = useEvolution();
  if (!signedIn) {
    return <View style={styles.blank} />;
  }
  return (
    <AppScreen backgroundColor={evo.page} backdrop={<ProfilePlanet placement="low" />}>
      <EvoHeader journey={profile.journey} onBack={goBack} />
      <EvoTitle title="NÍVEIS DE EVOLUÇÃO" subtitle="Seu caminho até o Zênite." align="center" />
      {state ? <LevelsBoard state={state} /> : null}
      {status === 'absent' || status === 'error' ? <EvolutionUnavailable onRetry={() => void refreshEvolution()} /> : null}
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  blank: { flex: 1, backgroundColor: evo.page },
});
