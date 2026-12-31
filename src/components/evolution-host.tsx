import { router, usePathname, type Href } from 'expo-router';
import { useEffect, useState, useSyncExternalStore, type ReactNode } from 'react';
import { Modal, Platform, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { evo } from '@/components/evolution-palette';
import { DataRow, EvoButton, EvoCard, EvoDialog, Glyph, XpGain, modalityLabel, trajectoryHref } from '@/components/evolution-ui';
import { LevelBadge, Orbit } from '@/components/level-badge';
import { useReducedMotion } from '@/components/motion';
import { ContractSignature, FlipSeal, pillarTitle } from '@/components/seal-view';
import { fonts } from '@/constants/theme';
import { PILLARS } from '@/lib/desafios';
import { loadChallengeContract, type ActiveChallenge } from '@/lib/desafios-api';
import {
  getHeldContract,
  getLevelPeek,
  markPresented,
  openLevelPeek,
  startEvolution,
  subscribeEvolution,
  useEvolution,
} from '@/lib/evolution';
import { creditTitle, type PendingLevel, type PendingSeal } from '@/lib/evolution-data';
import { modalGateOpen, useModalGate } from '@/lib/modal-gate';
import { isPrivatePath } from '@/lib/private-paths';
import { getProfileSnapshot, subscribeProfile } from '@/lib/profile';
import { useSessionUserId } from '@/lib/session-user';
import { formatGain, formatXp, levelLabel, levelName, levelNumber, levelRequirement, sealName, sealTitle } from '@/lib/xp-rules';

type Show = { kind: 'seal'; seal: PendingSeal; next: 'level' | 'seal' | null } | { kind: 'level'; level: PendingLevel };

export function collectionHref() {
  return `/desafios?ver=colecao&abrir=${Date.now()}` as Href;
}

function otherModalOpen() {
  return modalGateOpen() || (Platform.OS === 'web' && typeof document !== 'undefined' && document.querySelector('[aria-modal="true"]') != null);
}

/** O segundo toque de um toque duplo não pode atravessar para a tela ou para o quadro seguinte. */
const SHIELD_MS = 320;

export function EvolutionHost() {
  const userId = useSessionUserId();
  useEffect(() => startEvolution(), []);
  return userId ? <EvolutionStage key={userId} /> : null;
}

function EvolutionStage() {
  const pathname = usePathname();
  const { state } = useEvolution();
  const held = useSyncExternalStore(subscribeEvolution, getHeldContract, getHeldContract);
  const peek = useSyncExternalStore(subscribeEvolution, getLevelPeek, getLevelPeek);
  const [show, setShow] = useState<Show | null>(null);
  const [chained, setChained] = useState(false);
  const [shield, setShield] = useState<'dark' | 'clear' | null>(null);
  const allowed = isPrivatePath(pathname) && pathname !== '/boas-vindas' && pathname !== '/alterar-senha';
  const seal = state?.pending.seals[0] ?? null;
  const level = state?.pending.level ?? null;
  const waiting = seal ? seal.contractId !== held : level != null;

  useEffect(() => {
    if (show || !allowed || !waiting) {
      return;
    }
    let timer: ReturnType<typeof setTimeout>;
    const attempt = () => {
      if (otherModalOpen()) {
        timer = setTimeout(attempt, 700);
        return;
      }
      setChained(false);
      if (seal) {
        const more = (state?.pending.seals.length ?? 0) > 1;
        setShow({ kind: 'seal', seal, next: more ? 'seal' : level ? 'level' : null });
        void markPresented([seal.presentationId]);
      } else if (level) {
        setShow({ kind: 'level', level });
        void markPresented(level.ids);
      }
    };
    timer = setTimeout(attempt, chained ? SHIELD_MS : 450);
    return () => clearTimeout(timer);
  }, [allowed, chained, level, seal, show, state, waiting]);

  useEffect(() => {
    if (!shield) {
      return;
    }
    const timer = setTimeout(() => setShield(null), SHIELD_MS + 80);
    return () => clearTimeout(timer);
  }, [shield]);

  const close = () => {
    setChained(true);
    setShield(show?.kind === 'seal' && show.next ? 'dark' : 'clear');
    setShow(null);
  };
  if (show?.kind === 'seal') {
    return (
      <SealCelebration
        key={show.seal.presentationId}
        seal={show.seal}
        next={show.next}
        onClose={close}
        onCollection={() => {
          close();
          router.navigate(collectionHref());
        }}
      />
    );
  }
  if (show?.kind === 'level') {
    return (
      <LevelCelebration
        level={show.level}
        onClose={close}
        onTrajectory={() => {
          close();
          if (pathname !== '/minha-trajetoria') {
            router.push(trajectoryHref);
          }
        }}
      />
    );
  }
  if (shield) {
    return <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={[styles.shield, shield === 'dark' && styles.shieldDark]} />;
  }
  return peek ? (
    <EvoDialog onClose={() => openLevelPeek(null)}>
      <View accessible accessibilityLabel={levelLabel(peek)} style={styles.peek}>
        <LevelBadge level={peek} size={180} glow caption="column" decorative />
      </View>
    </EvoDialog>
  ) : null;
}

function Stage({ children, label, onClose }: { children: ReactNode; label: string; onClose: () => void }) {
  const insets = useSafeAreaInsets();
  const reduced = useReducedMotion();
  useModalGate(true);
  return (
    <Modal transparent visible animationType={reduced ? 'none' : 'fade'} onRequestClose={onClose} statusBarTranslucent>
      <View accessibilityLabel={label} style={styles.screen}>
        <View pointerEvents="none" style={styles.halo} />
        <ScrollView contentContainerStyle={[styles.scroll, { paddingTop: insets.top + 20, paddingBottom: insets.bottom + 28 }]} showsVerticalScrollIndicator={false}>
          <View style={styles.column}>{children}</View>
        </ScrollView>
        <Pressable accessibilityRole="button" accessibilityLabel="Fechar" onPress={onClose} style={[styles.close, { top: insets.top + 10 }]}>
          <Glyph name="close" size={20} />
        </Pressable>
      </View>
    </Modal>
  );
}

function useArtSize(limit: number) {
  const { width, height } = useWindowDimensions();
  return Math.round(Math.max(120, Math.min(limit, width * 0.5, height * 0.29)));
}

function SealCelebration({ seal, next, onClose, onCollection }: { seal: PendingSeal; next: 'level' | 'seal' | null; onClose: () => void; onCollection: () => void }) {
  const profile = useSyncExternalStore(subscribeProfile, getProfileSnapshot, getProfileSnapshot);
  const size = useArtSize(250);
  const [contract, setContract] = useState<ActiveChallenge | null>(null);
  const [flipped, setFlipped] = useState(false);
  const [turned, setTurned] = useState(false);
  useEffect(() => {
    let active = true;
    void loadChallengeContract(seal.contractId).then((result) => {
      if (active) {
        setContract(result.contract);
      }
    });
    return () => {
      active = false;
    };
  }, [seal.contractId]);
  return (
    <Stage label="Contrato cumprido" onClose={onClose}>
      <Text style={styles.kicker}>{`${modalityLabel(profile.journey)} • DESAFIOS`}</Text>
      <Text accessibilityRole="header" style={styles.heading}>
        CONTRATO CUMPRIDO
      </Text>
      <View style={styles.art}>
        <FlipSeal info={{ days: seal.days, xp: seal.xp, historical: false, count: seal.count, contract }} size={size} flipped={flipped} entrance />
      </View>
      {flipped ? null : (
        <>
          <Text style={styles.name}>{sealTitle(seal.days).toUpperCase()}</Text>
          <View style={styles.checks}>
            {PILLARS.map((pillar) => (
              <View key={pillar} style={styles.check}>
                <Glyph name="check" size={16} />
                <Text style={styles.checkLabel}>{pillarTitle[pillar]}</Text>
              </View>
            ))}
          </View>
          <XpGain xp={seal.xp} size={24} animated={!turned} />
          <Text style={styles.support}>{`${seal.days} dias cumprindo sua palavra.`}</Text>
          <Text style={styles.count}>{`${sealName(seal.days)} ×${seal.count}`}</Text>
          <ContractSignature contract={contract} />
          <Text style={styles.word}>DEI MINHA PALAVRA. CUMPRI.</Text>
        </>
      )}
      <View style={styles.actions}>
        <EvoButton tone="outline" label={flipped ? 'VER FRENTE DO SELO' : 'VIRAR SELO'} onPress={() => { setTurned(true); setFlipped((value) => !value); }} />
        {next ? <EvoButton label={next === 'level' ? 'VER NOVO NÍVEL' : 'CONTINUAR'} onPress={onClose} /> : <EvoButton label="VER COLEÇÃO" onPress={onCollection} />}
      </View>
    </Stage>
  );
}

function LevelCelebration({ level, onClose, onTrajectory }: { level: PendingLevel; onClose: () => void; onTrajectory: () => void }) {
  const size = useArtSize(260);
  return (
    <Stage label="Novo nível alcançado" onClose={onClose}>
      <Text accessibilityRole="header" style={styles.kicker}>
        NOVO NÍVEL ALCANÇADO
      </Text>
      <View style={[styles.art, level.level === 6 && { paddingVertical: size * 0.12 }]}>
        {level.level === 6 ? null : (
          <View style={styles.orbitSlot}>
            <Orbit size={size} />
          </View>
        )}
        <LevelBadge level={level.level} size={size} glow entrance special />
      </View>
      <Text style={styles.support}>{`NÍVEL ${levelNumber(level.level)}`}</Text>
      <Text style={styles.levelName}>{levelName(level.level).toUpperCase()}</Text>
      <Text style={styles.support}>{`Você chegou aos ${formatXp(levelRequirement(level.level))}.`}</Text>
      <EvoCard style={styles.summary}>
        <DataRow label="Saldo anterior" value={formatXp(level.previousBalance)} />
        {level.credits.map((credit) => (
          <DataRow
            key={`${credit.category}:${credit.days ?? ''}`}
            label={credit.count > 1 ? `${creditTitle(credit.category, credit.days)} (${credit.count} créditos)` : creditTitle(credit.category, credit.days)}
            value={formatGain(credit.xp)}
            tone="green"
          />
        ))}
        <DataRow label="Novo saldo" value={formatXp(level.newBalance)} last />
      </EvoCard>
      <View style={styles.actions}>
        <EvoButton label="VER MINHA TRAJETÓRIA" onPress={onTrajectory} />
        <EvoButton tone="outline" label="CONTINUAR" onPress={onClose} />
      </View>
    </Stage>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: evo.page },
  shield: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, zIndex: 1000, userSelect: 'none' },
  shieldDark: { backgroundColor: evo.page },
  halo: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: '62%',
    experimental_backgroundImage: 'radial-gradient(circle at 60% 46%, rgba(120, 84, 40, 0.3) 0%, rgba(6, 6, 6, 0) 62%)',
  },
  scroll: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 20 },
  column: { width: '100%', maxWidth: 520, alignItems: 'center', gap: 8, overflow: 'visible' },
  close: { position: 'absolute', right: 10, width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  kicker: { color: evo.gold, fontFamily: fonts.display, fontSize: 13, letterSpacing: 1.6, textAlign: 'center', paddingHorizontal: 40 },
  heading: { color: evo.text, fontFamily: fonts.display, fontSize: 32, lineHeight: 38, letterSpacing: 0.6, textAlign: 'center' },
  art: { width: '100%', alignItems: 'center', marginVertical: 14 },
  orbitSlot: { position: 'absolute', top: 0 },
  name: { color: evo.gold, fontFamily: fonts.display, fontSize: 36, lineHeight: 42, letterSpacing: 0.6, textAlign: 'center' },
  levelName: { color: evo.text, fontFamily: fonts.display, fontSize: 40, lineHeight: 46, letterSpacing: 0.8, textAlign: 'center' },
  checks: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', columnGap: 22, rowGap: 6, marginVertical: 4 },
  check: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  checkLabel: { color: evo.text, fontFamily: fonts.display, fontSize: 16 },
  support: { color: evo.muted, fontFamily: fonts.text, fontSize: 14, lineHeight: 20, textAlign: 'center' },
  count: { color: evo.gold, fontFamily: fonts.display, fontSize: 17 },
  word: { marginTop: 2, color: evo.text, fontFamily: fonts.display, fontSize: 17, letterSpacing: 0.8, textAlign: 'center' },
  actions: { width: '100%', marginTop: 14, gap: 12 },
  summary: { width: '100%', gap: 0, paddingVertical: 6 },
  peek: { alignItems: 'center', paddingBottom: 12 },
});
