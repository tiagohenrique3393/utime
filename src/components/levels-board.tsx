import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Path, Rect } from 'react-native-svg';

import { evo } from '@/components/evolution-palette';
import { EvoButton, EvoDialog, XpBar } from '@/components/evolution-ui';
import { LevelBadge } from '@/components/level-badge';
import { fonts } from '@/constants/theme';
import { levelArt } from '@/lib/evolution-assets';
import { fullDate } from '@/lib/evolution-data';
import type { EvolutionState, LevelRecord } from '@/lib/evolution-data';
import {
  formatXp,
  levelIds,
  levelLabel,
  levelLockedForPlan,
  levelName,
  levelNumber,
  levelRequirement,
  planProgress,
  type LevelId,
} from '@/lib/xp-rules';

function GoldLock() {
  return (
    <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={styles.lock}>
      <Svg width={18} height={20} viewBox="0 0 18 20">
        <Path d="M5 8.2V6.1a4 4 0 0 1 8 0v2.1" fill="none" stroke="#F0D7A2" strokeWidth={1.6} strokeLinecap="round" />
        <Rect x={2.4} y={8} width={13.2} height={9.4} rx={2.2} fill="#C9A15A" />
        <Rect x={3.2} y={8.7} width={11.6} height={3.2} rx={1.4} fill="#F3D7A0" opacity={0.55} />
        <Path d="M9 11.2v3.1" stroke="#3A2A12" strokeWidth={1.3} strokeLinecap="round" />
      </Svg>
    </View>
  );
}

function LockedLevelCard({ level, onPress }: { level: LevelId; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Nível ${levelNumber(level)} bloqueado. Faz parte do Premium.`}
      onPress={onPress}
      style={({ pressed }) => [styles.locked, pressed && styles.pressed]}>
      <View style={styles.lockedInner}>
        <Image source={levelArt[level]} blurRadius={16} contentFit="contain" style={styles.lockedArt} />
        <View style={styles.lockedCopy}>
          <View style={styles.blurLineShort} />
          <View style={styles.blurLine} />
        </View>
        <View style={styles.lockSlot} />
        <View style={styles.lockedXp}>
          <View style={styles.blurXp} />
        </View>
      </View>
      <View pointerEvents="none" style={styles.frost} />
      <View pointerEvents="none" style={styles.lockAbove}>
        <GoldLock />
      </View>
    </Pressable>
  );
}

function OpenLevelCard({
  level,
  current,
  onPress,
}: {
  level: LevelId;
  current: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${levelLabel(level)}, ${formatXp(levelRequirement(level))}${current ? ', nível atual' : ''}`}
      onPress={onPress}
      style={({ pressed }) => [styles.open, current && styles.openCurrent, pressed && styles.pressed]}>
      <LevelBadge level={level} size={52} glow decorative />
      <View style={styles.openCopy}>
        <Text style={styles.levelKicker}>{`NÍVEL ${levelNumber(level)}`}</Text>
        <Text style={styles.levelName}>{levelName(level).toUpperCase()}</Text>
      </View>
      <Text style={styles.openXp}>{formatXp(levelRequirement(level))}</Text>
    </Pressable>
  );
}

export function LevelsBoard({ state }: { state: EvolutionState }) {
  const [detail, setDetail] = useState<LevelId | null>(null);
  const [locked, setLocked] = useState<LevelId | null>(null);
  const progress = planProgress(state.balance, state.premium);
  const reached = detail ? state.levels.find((item) => item.level === detail) : undefined;
  const freeLevels = levelIds.filter((level) => level <= 2);
  const premiumLevels = levelIds.filter((level) => level > 2);

  return (
    <View style={styles.board}>
      <View style={styles.hero}>
        <LevelBadge level={state.level} size={78} glow decorative />
        <View style={styles.heroCopy}>
          <Text style={styles.heroTitle}>{`NÍVEL ${levelNumber(state.level)} • ${levelName(state.level).toUpperCase()}`}</Text>
          <Text style={styles.heroXp}>{formatXp(state.balance)}</Text>
          <XpBar
            thick
            percent={progress.percent}
            label={progress.freeCap ? `${formatXp(state.balance)}, máximo do gratuito` : progress.target == null ? `${formatXp(state.balance)}, nível máximo` : `${formatXp(state.balance)} de ${formatXp(progress.target)}`}
          />
        </View>
        {progress.freeCap ? (
          <View style={styles.capPill}>
            <Text style={styles.capLabel}>MÁXIMO DO GRATUITO</Text>
          </View>
        ) : progress.target == null ? (
          <View style={styles.capPill}>
            <Text style={styles.capLabel}>NÍVEL MÁXIMO</Text>
          </View>
        ) : null}
      </View>

      <View style={styles.stack}>
        {freeLevels.map((level) => (
          <OpenLevelCard key={level} level={level} current={state.level === level} onPress={() => setDetail(level)} />
        ))}
      </View>

      <View style={styles.divider}>
        <View style={styles.dividerLine} />
        <Text style={styles.dividerLabel}>EXCLUSIVO PREMIUM</Text>
        <View style={styles.dividerLine} />
      </View>

      <View style={styles.stack}>
        {premiumLevels.map((level) =>
          levelLockedForPlan(level, state.premium) ? (
            <LockedLevelCard key={level} level={level} onPress={() => setLocked(level)} />
          ) : (
            <OpenLevelCard key={level} level={level} current={state.level === level} onPress={() => setDetail(level)} />
          ),
        )}
      </View>

      {!state.premium ? (
        <View style={styles.cta}>
          <EvoButton tone="outline" label="CONHECER PREMIUM" onPress={() => router.push('/premium')} />
          <Text style={styles.ctaNote}>Desbloqueie do Prata ao Zênite.</Text>
        </View>
      ) : null}

      {detail ? (
        <EvoDialog onClose={() => setDetail(null)}>
          <View style={styles.detail}>
            <LevelBadge level={detail} size={180} glow caption="column" special decorative />
            <Text style={styles.detailText}>{`Requisito: ${formatXp(levelRequirement(detail))}`}</Text>
            {reached ? <Text style={styles.detailText}>{`Alcançado em ${fullDate(reached.reachedOn)}`}</Text> : null}
          </View>
        </EvoDialog>
      ) : null}

      {locked ? (
        <EvoDialog title="NÍVEL PREMIUM" onClose={() => setLocked(null)}>
          <Text style={styles.detailText}>Este nível faz parte do Premium.</Text>
          <Text style={styles.detailText}>
            O Premium permite continuar a evolução depois do Bronze, do Prata até o Zênite, conforme o XP confirmado da sua conta.
          </Text>
          <EvoButton label="CONHECER PREMIUM" onPress={() => router.push('/premium')} />
          <EvoButton tone="outline" label="FECHAR" onPress={() => setLocked(null)} />
        </EvoDialog>
      ) : null}
    </View>
  );
}

export function visibleTrajectoryLevels(state: EvolutionState): LevelRecord[] {
  if (state.premium) {
    return state.levels;
  }
  return state.levels.filter((item) => item.level <= 2);
}

const styles = StyleSheet.create({
  board: { gap: 14 },
  pressed: { opacity: 0.86 },
  hero: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: 'rgba(214, 176, 106, 0.72)',
    backgroundColor: 'rgba(12, 10, 8, 0.88)',
    paddingHorizontal: 12,
    paddingVertical: 14,
  },
  heroCopy: { flex: 1, minWidth: 0, gap: 6 },
  heroTitle: { color: evo.gold, fontFamily: fonts.display, fontSize: 16, letterSpacing: 0.6 },
  heroXp: { color: evo.text, fontFamily: fonts.display, fontSize: 18 },
  capPill: {
    maxWidth: 92,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: 'rgba(214, 176, 106, 0.8)',
    paddingHorizontal: 8,
    paddingVertical: 6,
  },
  capLabel: { color: evo.gold, fontFamily: fonts.display, fontSize: 10, letterSpacing: 0.4, textAlign: 'center' },
  stack: { gap: 10 },
  open: {
    minHeight: 74,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(214, 176, 106, 0.28)',
    backgroundColor: 'rgba(10, 9, 8, 0.9)',
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  openCurrent: {
    borderColor: '#D4B06A',
    backgroundColor: 'rgba(212, 176, 106, 0.08)',
  },
  openCopy: { flex: 1, minWidth: 0 },
  levelKicker: { color: evo.gold, fontFamily: fonts.display, fontSize: 11, letterSpacing: 1.1 },
  levelName: { color: evo.text, fontFamily: fonts.display, fontSize: 20, lineHeight: 24 },
  openXp: { color: evo.gold, fontFamily: fonts.display, fontSize: 16 },
  divider: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 4 },
  dividerLine: { flex: 1, height: 1, backgroundColor: 'rgba(214, 176, 106, 0.35)' },
  dividerLabel: { color: evo.gold, fontFamily: fonts.display, fontSize: 12, letterSpacing: 1.4 },
  locked: {
    minHeight: 74,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(214, 176, 106, 0.42)',
    overflow: 'hidden',
    backgroundColor: 'rgba(16, 12, 8, 0.92)',
  },
  lockedInner: {
    minHeight: 74,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    gap: 10,
  },
  lockedArt: { width: 52, height: 52, opacity: 0.72 },
  lockedCopy: { flex: 1, minWidth: 0, gap: 8 },
  blurLineShort: { width: '42%', height: 8, borderRadius: 8, backgroundColor: 'rgba(232, 196, 120, 0.28)' },
  blurLine: { width: '68%', height: 12, borderRadius: 8, backgroundColor: 'rgba(246, 243, 234, 0.16)' },
  lockSlot: { width: 28, alignItems: 'center', justifyContent: 'center' },
  lockedXp: { width: 64, alignItems: 'flex-end' },
  blurXp: { width: 48, height: 12, borderRadius: 8, backgroundColor: 'rgba(232, 196, 120, 0.26)' },
  frost: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(18, 14, 10, 0.28)',
  },
  lockAbove: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    right: 86,
    width: 28,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 3,
  },
  lock: {
    shadowColor: '#E8C478',
    shadowOpacity: 0.45,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 1 },
  },
  cta: { gap: 8, marginTop: 6 },
  ctaNote: { color: evo.muted, fontFamily: fonts.text, fontSize: 13, textAlign: 'center' },
  detail: { alignItems: 'center', gap: 8, paddingTop: 28, paddingBottom: 8 },
  detailText: { color: evo.muted, fontFamily: fonts.text, fontSize: 14, lineHeight: 20 },
});
