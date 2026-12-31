import { router } from 'expo-router';
import { useState, useSyncExternalStore } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { AppScreen } from '@/components/app-screen';
import { evo } from '@/components/evolution-palette';
import { EvoButton, EvoCard, EvoDialog, EvoHeader, EvoTitle, EvolutionUnavailable, goBack, rulesHref } from '@/components/evolution-ui';
import { LevelBadge } from '@/components/level-badge';
import { ProfilePlanet } from '@/components/profile-planet';
import { fonts } from '@/constants/theme';
import { refreshEvolution, useEvolution } from '@/lib/evolution';
import { fullDate } from '@/lib/evolution-data';
import { getProfileSnapshot, subscribeProfile } from '@/lib/profile';
import { useRequireSession } from '@/lib/require-session';
import { formatXp, levelIds, levelLabel, levelName, levelNumber, levelRequirement, type LevelId } from '@/lib/xp-rules';

export default function LevelsScreen() {
  const signedIn = useRequireSession();
  const profile = useSyncExternalStore(subscribeProfile, getProfileSnapshot, getProfileSnapshot);
  const { status, state } = useEvolution();
  const [open, setOpen] = useState<LevelId | null>(null);
  if (!signedIn) {
    return <View style={styles.blank} />;
  }
  const reached = open ? state?.levels.find((item) => item.level === open) : undefined;
  return (
    <AppScreen backgroundColor={evo.page} backdrop={<ProfilePlanet placement="low" />}>
      <EvoHeader journey={profile.journey} pill="NÍVEIS" onBack={goBack} />
      <EvoTitle title="NÍVEIS DE EVOLUÇÃO" subtitle="Você mantém seu nível mesmo se mudar de plano." />
      {status === 'absent' || status === 'error' ? <EvolutionUnavailable onRetry={() => void refreshEvolution()} /> : null}
      <EvoCard style={styles.list}>
        {levelIds.map((level, index) => {
          const current = state?.level === level;
          return (
            <Pressable
              key={level}
              accessibilityRole="button"
              accessibilityLabel={`${levelLabel(level)}, ${formatXp(levelRequirement(level))}${current ? ', nível atual' : ''}`}
              onPress={() => setOpen(level)}
              style={({ pressed }) => [styles.row, index > 0 && styles.rule, current && styles.current, pressed && styles.pressed]}>
              <LevelBadge level={level} size={54} decorative />
              <View style={styles.copy}>
                <Text style={styles.number}>{`NÍVEL ${levelNumber(level)}`}</Text>
                <Text style={styles.name}>{levelName(level)}</Text>
              </View>
              {current ? (
                <View style={styles.pill}>
                  <Text style={styles.pillLabel}>ATUAL</Text>
                </View>
              ) : null}
              <Text style={styles.xp}>{formatXp(levelRequirement(level))}</Text>
            </Pressable>
          );
        })}
      </EvoCard>
      <EvoButton tone="outline" label="COMO GANHAR XP?" onPress={() => router.push(rulesHref)} style={styles.more} />
      {open ? (
        <EvoDialog onClose={() => setOpen(null)}>
          <View style={styles.large}>
            <LevelBadge level={open} size={200} glow caption="column" special decorative />
            <Text style={styles.detail}>{`Requisito: ${formatXp(levelRequirement(open))}`}</Text>
            {reached ? <Text style={styles.detail}>{`Alcançado em ${fullDate(reached.reachedOn)}`}</Text> : null}
          </View>
        </EvoDialog>
      ) : null}
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  blank: { flex: 1, backgroundColor: evo.page },
  pressed: { opacity: 0.8 },
  list: { gap: 0, paddingHorizontal: 8, paddingVertical: 8 },
  row: { minHeight: 72, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 8, paddingVertical: 8, borderRadius: 12, borderWidth: 1, borderColor: 'transparent' },
  rule: { borderTopColor: evo.lineSoft },
  current: { borderColor: '#B99A62', borderTopColor: '#B99A62', backgroundColor: 'rgba(235, 209, 163, 0.09)' },
  copy: { flex: 1, minWidth: 0 },
  number: { color: evo.gold, fontFamily: fonts.display, fontSize: 11, letterSpacing: 1.1 },
  name: { color: evo.text, fontFamily: fonts.display, fontSize: 20, lineHeight: 25 },
  pill: { borderRadius: 999, borderWidth: 1, borderColor: evo.line, paddingHorizontal: 8, paddingVertical: 3 },
  pillLabel: { color: evo.gold, fontFamily: fonts.display, fontSize: 11, letterSpacing: 0.8 },
  xp: { color: evo.gold, fontFamily: fonts.display, fontSize: 17 },
  more: { marginTop: 16 },
  large: { alignItems: 'center', gap: 8, paddingTop: 36, paddingBottom: 8 },
  detail: { color: evo.muted, fontFamily: fonts.text, fontSize: 14, lineHeight: 20 },
});
