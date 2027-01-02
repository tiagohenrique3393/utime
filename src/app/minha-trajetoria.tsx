import { StyleSheet, Text, View } from 'react-native';

import { AppScreen } from '@/components/app-screen';
import { evo } from '@/components/evolution-palette';
import { EvolutionUnavailable, evoText } from '@/components/evolution-ui';
import { ProfilePlanet } from '@/components/profile-planet';
import { TrajectoryView } from '@/components/trajectory-view';
import { refreshEvolution, useEvolution } from '@/lib/evolution';
import { useRequireSession } from '@/lib/require-session';

export default function TrajectoryScreen() {
  const signedIn = useRequireSession();
  const { status, state } = useEvolution();
  if (!signedIn) {
    return <View style={styles.blank} />;
  }
  return (
    <AppScreen backgroundColor={evo.page} backdrop={<ProfilePlanet placement="low" />}>
      {state ? (
        <TrajectoryView state={state} historyEnabled />
      ) : status === 'loading' ? (
        <Text style={[evoText.body, styles.loading]}>Lendo sua trajetória.</Text>
      ) : (
        <EvolutionUnavailable onRetry={() => void refreshEvolution()} />
      )}
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  blank: { flex: 1, backgroundColor: evo.page },
  loading: { marginTop: 24 },
});
