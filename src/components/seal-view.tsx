import { Image } from 'expo-image';
import { useEffect, useState } from 'react';
import { Animated, StyleSheet, Text, View } from 'react-native';
import Svg, { Polyline } from 'react-native-svg';

import { DataRow } from '@/components/evolution-ui';
import { evo, sealGlow } from '@/components/evolution-palette';
import { ArtEntrance, Orbit } from '@/components/level-badge';
import { useReducedMotion } from '@/components/motion';
import { fonts } from '@/constants/theme';
import type { ChallengeCommitment, ChallengeFrequency, ChallengePillar, SignatureStroke } from '@/lib/desafios';
import type { ActiveChallenge } from '@/lib/desafios-api';
import { sealArt, sealThumb } from '@/lib/evolution-assets';
import { fullDate } from '@/lib/evolution-data';
import { formatGain, sealTitle, type SealDays } from '@/lib/xp-rules';

export const pillarTitle: Record<ChallengePillar, string> = { corpo: 'Corpo', mente: 'Mente', espirito: 'Espírito' };
const weekdays = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];

export function frequencyLabel(frequency: ChallengeFrequency) {
  switch (frequency.kind) {
    case 'daily':
      return 'Todos os dias';
    case 'weekdays':
      return frequency.days.map((day) => weekdays[day]).join(', ');
    case 'weekly':
      return `${frequency.times} ${frequency.times === 1 ? 'vez' : 'vezes'} por semana`;
    case 'deadline':
      return `Até ${fullDate(frequency.date)}`;
  }
}

export function SealImage({ days, size, dimmed = false }: { days: SealDays; size: number; dimmed?: boolean }) {
  return (
    <Image
      source={size > 84 ? sealArt[days] : sealThumb[days]}
      placeholder={size > 84 ? sealThumb[days] : undefined}
      placeholderContentFit="contain"
      contentFit="contain"
      cachePolicy="memory-disk"
      accessibilityLabel={`${sealTitle(days)}, ${days} dias${dimmed ? ', ainda não conquistado' : ''}`}
      style={{ width: size, height: size, opacity: dimmed ? 0.34 : 1 }}
    />
  );
}

export type SealBackInfo = {
  days: SealDays;
  xp: number;
  historical: boolean;
  count: number;
  contract: ActiveChallenge | null;
};

/** Frente e verso no mesmo lugar, com giro de 450 ms. O verso só mostra dados gravados. */
export function FlipSeal({ info, size, flipped, entrance = false }: { info: SealBackInfo; size: number; flipped: boolean; entrance?: boolean }) {
  const reduced = useReducedMotion();
  const [turn] = useState(() => new Animated.Value(flipped ? 1 : 0));
  useEffect(() => {
    if (reduced) {
      turn.setValue(flipped ? 1 : 0);
      return;
    }
    const run = Animated.timing(turn, { toValue: flipped ? 1 : 0, duration: 450, useNativeDriver: false });
    run.start();
    return () => run.stop();
  }, [flipped, reduced, turn]);
  const front = (
    <View style={{ width: size, height: size }}>
      <View style={[styles.glow, { left: size * 0.15, top: size * 0.15, width: size * 0.7, height: size * 0.7, borderRadius: size, boxShadow: `0 0 ${Math.round(size * 0.34)}px ${sealGlow[info.days]}` }]} />
      <SealImage days={info.days} size={size} />
    </View>
  );
  return (
    <View style={styles.stage}>
      <Animated.View
        aria-hidden={flipped}
        pointerEvents={flipped ? 'none' : 'auto'}
        style={[
          styles.face,
          flipped && styles.faceAway,
          {
            opacity: turn.interpolate({ inputRange: [0, 0.499, 0.5, 1], outputRange: [1, 1, 0, 0] }),
            transform: [{ perspective: 1000 }, { rotateY: turn.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '180deg'] }) }],
          },
        ]}>
        <Orbit size={size} />
        {entrance ? (
          <ArtEntrance size={size} reflect>
            {front}
          </ArtEntrance>
        ) : (
          front
        )}
      </Animated.View>
      <Animated.View
        aria-hidden={!flipped}
        pointerEvents={flipped ? 'auto' : 'none'}
        style={[
          styles.back,
          !flipped && styles.faceAway,
          {
            opacity: turn.interpolate({ inputRange: [0, 0.499, 0.5, 1], outputRange: [0, 0, 1, 1] }),
            transform: [{ perspective: 1000 }, { rotateY: turn.interpolate({ inputRange: [0, 1], outputRange: ['-180deg', '0deg'] }) }],
          },
        ]}>
        <SealBack info={info} size={Math.round(Math.min(150, size * 0.8))} />
      </Animated.View>
    </View>
  );
}

function CommitmentLine({ item }: { item: ChallengeCommitment }) {
  return (
    <View style={styles.commitment}>
      <Text style={styles.pillar}>{pillarTitle[item.pillar].toUpperCase()}</Text>
      <Text style={styles.commitmentText}>{item.text}</Text>
      <Text style={styles.frequency}>{frequencyLabel(item.frequency)}</Text>
    </View>
  );
}

function SealBack({ info, size }: { info: SealBackInfo; size: number }) {
  const { contract } = info;
  return (
    <>
      <View style={[styles.backArt, { width: size, height: size }]}>
        <Orbit size={size} />
        <SealImage days={info.days} size={size} />
      </View>
      <View style={styles.backCard}>
        <Text style={styles.backTitle}>{sealTitle(info.days).toUpperCase()}</Text>
        <DataRow label="Duração" value={`${info.days} dias`} />
        {contract ? (
          <>
            <DataRow label="Início" value={fullDate(contract.startsOn)} />
            <DataRow label="Término" value={fullDate(contract.endsOn)} />
            {contract.concludedAt ? <DataRow label="Conclusão confirmada" value={fullDate(brasiliaDate(contract.concludedAt))} /> : null}
            {contract.commitments.map((item) => (
              <CommitmentLine key={item.pillar} item={item} />
            ))}
      
    </>
      ) : (
        <Text style={styles.missing}>Os detalhes do contrato não puderam ser abertos agora.</Text>
      )}
      {info.historical || info.xp <= 0 ? (
        <DataRow label="Selo reconhecido" value="Sem crédito de XP" tone="text" />
      ) : (
        <DataRow label="XP recebido" value={formatGain(info.xp)} tone="green" />
      )}
      <DataRow label="Selos deste tipo" value={`×${info.count}`} last />
    </View>
    </>
  );
}

const brasiliaDay = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit' });

export function brasiliaDate(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value.slice(0, 10) : brasiliaDay.format(date);
}

/** Assinatura gravada naquele contrato. Sem assinatura disponível, nada é desenhado. */
export function ContractSignature({ contract }: { contract: ActiveChallenge | null }) {
  if (!contract) {
    return null;
  }
  const strokes = contract.signatureStrokes.filter((stroke) => stroke.length > 1);
  if (contract.signatureMode === 'touch' ? strokes.length === 0 : !contract.signatureText.trim()) {
    return null;
  }
  return (
    <View accessible accessibilityRole="image" accessibilityLabel="Sua assinatura neste contrato" style={styles.signature}>
      {contract.signatureMode === 'touch' ? (
        <Svg width="100%" height={70} viewBox="0 0 300 120" preserveAspectRatio="xMidYMid meet">
          {strokes.map((stroke, index) => (
            <Polyline key={index} points={points(stroke)} fill="none" stroke={evo.gold} strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round" />
          ))}
        </Svg>
      ) : (
        <Text style={styles.typed}>{contract.signatureText}</Text>
      )}
      <View style={styles.signatureLine} />
    </View>
  );
}

function points(stroke: SignatureStroke) {
  return stroke.map((point) => `${point.x * 300},${point.y * 120}`).join(' ');
}

const styles = StyleSheet.create({
  stage: { width: '100%', alignItems: 'center' },
  glow: { position: 'absolute' },
  face: { alignItems: 'center', justifyContent: 'center', backfaceVisibility: 'hidden' },
  faceAway: { position: 'absolute', top: 0 },
  back: { width: '100%', alignItems: 'center', backfaceVisibility: 'hidden' },
  backArt: { marginBottom: 18 },
  backCard: {
    width: '100%',
    maxWidth: 460,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: evo.line,
    backgroundColor: '#0B0B0D',
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 6,
  },
  backTitle: { marginBottom: 6, color: evo.gold, fontFamily: fonts.display, fontSize: 22, letterSpacing: 0.8, textAlign: 'center' },
  commitment: { paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: evo.lineSoft, gap: 2 },
  pillar: { color: evo.gold, fontFamily: fonts.display, fontSize: 12, letterSpacing: 1 },
  commitmentText: { color: evo.text, fontFamily: fonts.text, fontSize: 14, lineHeight: 20 },
  frequency: { color: evo.muted, fontFamily: fonts.text, fontSize: 12, lineHeight: 17 },
  missing: { paddingVertical: 12, color: evo.muted, fontFamily: fonts.text, fontSize: 13, lineHeight: 19 },
  signature: { width: 240, maxWidth: '100%', alignItems: 'center' },
  typed: { color: evo.gold, fontFamily: fonts.displayLight, fontSize: 28, lineHeight: 38, fontStyle: 'italic', textAlign: 'center' },
  signatureLine: { width: '100%', height: 1, backgroundColor: evo.gold, opacity: 0.55 },
});
