import { router, type Href } from 'expo-router';
import { createElement, useEffect, useState, type ReactNode } from 'react';
import { Platform, Pressable, StyleSheet, Text, useWindowDimensions, View, type StyleProp, type ViewStyle } from 'react-native';

import { CircleAvatar } from '@/components/circle-avatar';
import { getOwnAvatarPath, isOwnAvatarReady, subscribeOwnAvatar } from '@/lib/avatar';
import { publicAvatarUrl } from '@/lib/avatar-store';
import { CircleMark } from '@/components/circle-icons';
import {
  FriendsPlanetDetail,
  HeaderOrbitArt,
  HistoryAscentMark,
  OrbitalPlatform,
  PodiumHorizonFlare,
} from '@/components/circle-orbital-art';
import { circlePalette as palette } from '@/components/circle-palette';
import { WeeklyBonusRow } from '@/components/evolution-cards';
import { PhotoLevel } from '@/components/level-badge';
import { useReducedMotion } from '@/components/motion';
import { fonts } from '@/constants/theme';
import { BONUS_CAP, DAY_CAP, essentialPoints, essentialSlots, formatCirclePoints, honorLabel, periodLabel, requirementMessage, type CirclePeriod } from '@/lib/circle';
import type { CircleEntry, CirclePerson, CircleState } from '@/lib/circle-api';
import type { LevelId } from '@/lib/xp-rules';
import { PODIUM_OVERLAP, ordinalPlace, podiumCardWidths, podiumNameSize, podiumSlots, showsPodiumTrophy, visibleRanking } from '@/lib/circle-rank';
import { useEvolution, usePublicLevels } from '@/lib/evolution';
import {
  boardEvolution,
  evolutionRelationHint,
  onPodium,
  type PositionDelta,
  type PriorRankSource,
} from '@/lib/circle-trajectory';

const metal = {
  gold: '#E8C88E',
  goldHot: '#F0D78C',
  silver: '#C5C8CE',
  bronze: '#C48A5A',
  up: '#3DDC84',
  down: '#E07A7A',
} as const;

const motionCss = `
@keyframes utime-orbit-fade {
  from { opacity: 0; transform: translateY(10px); }
  to { opacity: 1; transform: translateY(0); }
}
@keyframes utime-orbit-glow {
  0%, 100% { opacity: 0.62; }
  50% { opacity: 1; }
}
@keyframes utime-seg-breathe {
  0%, 100% { box-shadow: inset 0 1px 0 rgba(255,243,208,0.55), inset 0 -10px 18px rgba(232,200,142,0.2), 0 0 16px rgba(232,200,142,0.42); }
  50% { box-shadow: inset 0 1px 0 rgba(255,243,208,0.7), inset 0 -12px 22px rgba(232,200,142,0.28), 0 0 22px rgba(240,215,140,0.55); }
}
.utime-orbit-stage {
  animation: utime-orbit-fade 520ms ease-out both;
  position: relative;
}
.utime-orbit-strip {
  animation: utime-orbit-fade 640ms ease-out both;
}
.utime-orbit-ring {
  animation: utime-orbit-glow 3.6s ease-in-out infinite;
}
.utime-seg-on {
  border: 1px solid rgba(240,215,140,0.92) !important;
  background: linear-gradient(180deg, rgba(246,231,200,0.34) 0%, rgba(20,16,10,0.92) 42%, rgba(232,200,142,0.16) 100%) !important;
  box-shadow: inset 0 1px 0 rgba(255,243,208,0.55), inset 0 -10px 18px rgba(232,200,142,0.2), 0 0 16px rgba(232,200,142,0.42);
  animation: utime-seg-breathe 3.2s ease-in-out infinite;
}
.utime-premium-glow {
  box-shadow: 0 0 14px rgba(232,200,142,0.45), inset 0 1px 0 rgba(255,243,208,0.35) !important;
  background: linear-gradient(180deg, rgba(232,200,142,0.16) 0%, rgba(14,12,9,0.88) 100%) !important;
}
.utime-podium-gold {
  background:
    linear-gradient(155deg, rgba(255,243,208,0.42) 0%, rgba(232,200,142,0.22) 18%, rgba(28,22,12,0.35) 40%, rgba(14,12,9,0.72) 68%, rgba(201,160,69,0.3) 100%),
    linear-gradient(180deg, #3A2C16 0%, #14100A 100%) !important;
  border-color: #F6E7C8 !important;
  box-shadow:
    0 0 40px rgba(240,215,140,0.65),
    0 10px 28px rgba(0,0,0,0.55),
    inset 0 1px 0 rgba(255,250,230,0.7),
    inset 0 -20px 32px rgba(201,160,69,0.28),
    inset 1.5px 0 0 rgba(255,243,208,0.35),
    inset -1.5px 0 0 rgba(122,90,40,0.45) !important;
}
.utime-podium-silver {
  background:
    linear-gradient(145deg, rgba(230,233,238,0.22) 0%, rgba(14,14,16,0.35) 40%, rgba(160,168,178,0.16) 100%),
    linear-gradient(180deg, #1A1B1E 0%, #0B0B0D 100%) !important;
  border-color: #C5C8CE !important;
  box-shadow:
    0 0 22px rgba(197,200,206,0.32),
    inset 0 1px 0 rgba(240,242,245,0.4),
    inset 1px 0 0 rgba(230,233,238,0.18),
    inset -1px 0 0 rgba(90,94,100,0.35) !important;
}
.utime-podium-bronze {
  background:
    linear-gradient(145deg, rgba(214,168,120,0.24) 0%, rgba(18,12,8,0.4) 42%, rgba(140,90,48,0.18) 100%),
    linear-gradient(180deg, #1C140E 0%, #0B0907 100%) !important;
  border-color: #C48A5A !important;
  box-shadow:
    0 0 22px rgba(196,138,90,0.32),
    inset 0 1px 0 rgba(232,190,150,0.38),
    inset 1px 0 0 rgba(214,168,120,0.18),
    inset -1px 0 0 rgba(90,55,30,0.35) !important;
}
.utime-row-self {
  background: linear-gradient(90deg, rgba(232,200,142,0.16) 0%, rgba(20,16,10,0.55) 48%, rgba(232,200,142,0.1) 100%) !important;
  border-color: #F0D78C !important;
  box-shadow: 0 0 20px rgba(232,200,142,0.4), inset 0 1px 0 rgba(255,243,208,0.28) !important;
}
.utime-action-card {
  background:
    linear-gradient(120deg, rgba(232,200,142,0.1) 0%, rgba(14,12,9,0.88) 42%, rgba(14,12,9,0.92) 100%) !important;
  box-shadow: 0 0 20px rgba(232,200,142,0.28), inset 0 1px 0 rgba(255,243,208,0.18) !important;
}
.utime-ranking-title {
  text-shadow: 0 0 18px rgba(232,200,142,0.45);
}
@media (prefers-reduced-motion: reduce) {
  .utime-orbit-stage,
  .utime-orbit-strip,
  .utime-orbit-ring,
  .utime-seg-on {
    animation: none !important;
  }
}
`;

// O botão só ocupa a pílula inteira se o contêiner também for flexível.
const segmentHost = { display: 'flex', flex: 1, minWidth: 0, boxSizing: 'border-box', borderRadius: 10 } as const;

function PlaceTrophies({ firsts, seconds, thirds, compact }: { firsts: number; seconds: number; thirds: number; compact?: boolean }) {
  if (firsts <= 0 && seconds <= 0 && thirds <= 0) {
    return null;
  }
  return (
    <View style={[styles.trophyRow, compact && styles.trophyRowCompact]}>
      {firsts > 0 ? (
        <View style={styles.trophyChip}>
          <CircleMark name="trophy" size={compact ? 11 : 13} color={metal.gold} />
          <Text style={[styles.trophyValue, { color: metal.gold }]}>{firsts}</Text>
        </View>
      ) : null}
      {seconds > 0 ? (
        <View style={styles.trophyChip}>
          <CircleMark name="trophy" size={compact ? 11 : 13} color={metal.silver} />
          <Text style={[styles.trophyValue, { color: metal.silver }]}>{seconds}</Text>
        </View>
      ) : null}
      {thirds > 0 ? (
        <View style={styles.trophyChip}>
          <CircleMark name="trophy" size={compact ? 11 : 13} color={metal.bronze} />
          <Text style={[styles.trophyValue, { color: metal.bronze }]}>{thirds}</Text>
        </View>
      ) : null}
    </View>
  );
}

function metalTone(position: number): 'gold' | 'silver' | 'bronze' {
  if (position === 1) {
    return 'gold';
  }
  if (position === 2) {
    return 'silver';
  }
  return 'bronze';
}

// Área de toque de 44 px deslocada para fora do rosto: o centro da foto e o nome continuam abrindo o perfil.
/** Sem `flex`, o botão encolhe até o conteúdo e deixa uma faixa vazia à direita. */
const cardHost = { display: 'flex', flexDirection: 'column', borderRadius: 16, position: 'relative', overflow: 'hidden' } as const;
const firstLevelHit = { left: 38, top: 31, width: 44, height: 44 };
const sideLevelHit = { left: 28, top: 12, width: 44, height: 44 };

/** Na lista, a área da insígnia ocupa o espaço entre a foto e o nome, sem entrar em nenhum dos dois. */
function listLevelHit(viewport: number) {
  return { left: 17, top: -8, width: viewport >= 390 ? 44 : viewport >= 375 ? 34 : 32, height: 44 };
}

function podiumClass(tone: 'gold' | 'silver' | 'bronze') {
  if (tone === 'gold') {
    return 'utime-podium-gold';
  }
  if (tone === 'silver') {
    return 'utime-podium-silver';
  }
  return 'utime-podium-bronze';
}

function PodiumHit({ entry, style, children }: { entry: CircleEntry; style: StyleProp<ViewStyle>; children: ReactNode }) {
  const label = `Abrir perfil de ${entry.name}`;
  const open = () => router.push(`/perfil-publico?id=${entry.userId}` as Href);
  if (Platform.OS !== 'web') {
    return (
      <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={open} style={style}>
        {children}
      </Pressable>
    );
  }
  // A insígnia também é um botão, e o HTML não aceita um botão dentro do outro.
  return (
    <View style={style}>
      <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={open} style={StyleSheet.absoluteFill} />
      <View style={styles.podiumThrough}>{children}</View>
    </View>
  );
}

function PodiumCard({ entry, featured, kind, uri, level, width, side }: { entry: CircleEntry; featured: boolean; kind: CirclePeriod; uri: string | null; level: LevelId | null; width: number; side?: 'left' | 'right' }) {
  const tone = metalTone(entry.position);
  const toneColor = tone === 'gold' ? metal.goldHot : tone === 'silver' ? metal.silver : metal.bronze;
  const nameSize = podiumNameSize(entry.name, width - (featured ? 20 : 14 + PODIUM_OVERLAP), featured ? 13 : 12);
  const body = (
    <>
      {entry.position === 1 ? (
        <View style={styles.crownWrap}>
          <CircleMark name="crown" size={featured ? 26 : 16} color={metal.goldHot} />
        </View>
      ) : null}
      <Text
        style={[
          styles.podiumPlace,
          featured && styles.podiumPlaceFirst,
          tone === 'silver' && styles.podiumPlaceSilver,
          tone === 'bronze' && styles.podiumPlaceBronze,
        ]}>
        {ordinalPlace(entry.position)}
      </Text>
      <View style={styles.podiumAvatar}>
        <View style={[styles.laurelFrame, featured && styles.laurelFrameFirst]}>
          <View pointerEvents="none" style={[styles.laurelSide, styles.laurelBehind, featured && styles.laurelBehindFirst]}>
            <CircleMark name="laurel" size={featured ? 78 : 56} color={toneColor} />
          </View>
          <View style={styles.avatarLift}>
            <CircleAvatar size={featured ? 68 : 48} glow={entry.position === 1} uri={uri} />
            <PhotoLevel level={level} photo={featured ? 68 : 48} scale={0.46} person={entry.name} hit={featured ? firstLevelHit : sideLevelHit} />
          </View>
        </View>
      </View>
      <Text accessibilityLabel={entry.name} ellipsizeMode="tail" numberOfLines={2} style={[styles.podiumName, featured && styles.podiumNameFirst, { fontSize: nameSize, lineHeight: Math.round(nameSize * 1.25) }]}>
        {entry.name}
      </Text>
      <Text
        style={[
          styles.podiumScore,
          featured && styles.podiumScoreFirst,
          tone === 'silver' && styles.podiumScoreSilver,
          tone === 'bronze' && styles.podiumScoreBronze,
        ]}>
        {formatCirclePoints(entry.score)}
        <Text style={styles.podiumPts}> PTS</Text>
      </Text>
      {showsPodiumTrophy(entry.podiums) ? (
        <View style={styles.honorStack}>
          <View style={styles.honorLine}>
            <CircleMark name="trophy" size={14} color={toneColor} />
            <Text style={[styles.podiumCount, { color: toneColor }]}>{entry.podiums}</Text>
          </View>
          <Text style={styles.podiumMeta}>{honorLabel(kind, entry.podiums, 'podium')}</Text>
        </View>
      ) : (
        <View style={styles.honorStack}>
          <View style={styles.honorLine}>
            <CircleMark name="trophy" size={13} color={palette.faint} />
            <Text style={[styles.podiumCount, { color: palette.faint }]}>0</Text>
          </View>
          <Text style={styles.podiumMeta}>{honorLabel(kind, 0, 'podium')}</Text>
        </View>
      )}
    </>
  );
  if (Platform.OS === 'web') {
    return createElement(
      'div',
      {
        className: podiumClass(tone),
        style: {
          width: '100%',
          borderRadius: featured ? 20 : 18,
          borderWidth: 1.2,
          borderStyle: 'solid',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          boxSizing: 'border-box',
          // A borda interna do cartão lateral fica sob o primeiro lugar: o conteúdo se centraliza na parte visível.
          paddingLeft: featured ? 8 : side === 'right' ? 6 + PODIUM_OVERLAP : 6,
          paddingRight: featured ? 8 : side === 'left' ? 6 + PODIUM_OVERLAP : 6,
          paddingTop: featured ? 16 : 12,
          paddingBottom: featured ? 20 : 14,
        },
      },
      body,
    );
  }
  return (
    <View
      style={[
        styles.podium,
        featured && styles.podiumFirst,
        side === 'left' && { paddingLeft: 6, paddingRight: 6 + PODIUM_OVERLAP },
        side === 'right' && { paddingLeft: 6 + PODIUM_OVERLAP, paddingRight: 6 },
        tone === 'silver' && styles.podiumSilver,
        tone === 'bronze' && styles.podiumBronze,
        tone === 'gold' && styles.podiumGoldNative,
      ]}>
      {body}
    </View>
  );
}

function EmptyPodiumSlot({ place, width }: { place: 2 | 3; width: number }) {
  const tone = place === 2 ? metal.silver : metal.bronze;
  return (
    <View style={[styles.podiumHit, place === 2 ? styles.podiumLeft : styles.podiumRight, { width }]}>
      <View style={[styles.podium, styles.podiumEmpty, { borderColor: `${tone}66` }]}>
        <Text style={[styles.podiumPlace, { color: `${tone}99` }]}>{ordinalPlace(place)}</Text>
        <View style={[styles.emptyAvatar, { borderColor: `${tone}55` }]} />
        <Text style={styles.emptyLabel}>AGUARDANDO</Text>
      </View>
    </View>
  );
}

function StatusStrip({
  position,
  podiumNow,
  delta,
  kind,
  reduced,
}: {
  position: number;
  podiumNow: boolean;
  delta: PositionDelta;
  kind: CirclePeriod;
  reduced: boolean;
}) {
  const tone = delta.kind === 'up' ? metal.up : delta.kind === 'down' ? metal.down : palette.muted;
  const narrow = useWindowDimensions().width < 360;
  const showRelation = delta.kind === 'up' || delta.kind === 'down' || delta.kind === 'same';
  const content = (
    <View style={styles.statusStrip}>
      <View style={[styles.statusZone, narrow && styles.statusZoneNarrow]}>
        <CircleMark name={podiumNow ? 'crown' : 'star'} size={14} color={metal.goldHot} />
        <Text style={styles.statusRank}>{`VOCÊ ESTÁ EM ${ordinalPlace(position)}`}</Text>
      </View>
      <View style={styles.statusDivider} />
      <View style={[styles.statusZone, styles.statusZoneCenter, narrow && styles.statusZoneNarrow]}>
        <Text style={[styles.statusDelta, { color: tone }]}>{delta.label}</Text>
      </View>
      <View style={styles.statusDivider} />
      <View style={[styles.statusZone, styles.statusZoneRight, narrow && styles.statusZoneNarrow]}>
        {showRelation ? <Text style={styles.statusHint}>{evolutionRelationHint(kind)}</Text> : <Text style={styles.statusHint}>—</Text>}
      </View>
    </View>
  );
  if (Platform.OS === 'web' && !reduced) {
    return createElement('div', { className: 'utime-orbit-strip' }, content);
  }
  return content;
}

const kinds: { id: CirclePeriod; label: string }[] = [
  { id: 'semana', label: 'SEMANA' },
  { id: 'mes', label: 'MÊS' },
  { id: 'ano', label: 'ANO' },
];

export function CircleBoard({
  userId,
  state,
  kind,
  start,
  todayStart,
  scope,
  entries,
  faces,
  notice,
  previousRank,
  priorRankSource = 'unavailable',
  onKind,
  onShift,
  onScope,
  onEnroll,
  onLeave,
  onRetry,
  onBindLoadMore,
  plan,
}: {
  userId: string;
  state: CircleState;
  kind: CirclePeriod;
  start: string;
  todayStart: string;
  scope: 'todos' | 'amigos';
  entries: CircleEntry[];
  faces: CirclePerson[];
  notice: string;
  previousRank?: number | null;
  priorRankSource?: PriorRankSource;
  onKind: (kind: CirclePeriod) => void;
  onShift: (delta: number) => void;
  onScope: (scope: 'todos' | 'amigos') => void;
  onEnroll: () => void;
  onLeave: () => void;
  onRetry?: () => void;
  onBindLoadMore?: (loadMore: () => void) => void;
  plan: 'free' | 'premium';
}) {
  const reduced = useReducedMotion();
  const [infoOpen, setInfoOpen] = useState(false);
  const [limit, setLimit] = useState(20);
  const pageKey = `${scope}|${kind}|${start}|${entries.map((entry) => entry.userId).join(',')}`;
  const [pageKeySeen, setPageKeySeen] = useState(pageKey);
  if (pageKeySeen !== pageKey) {
    setPageKeySeen(pageKey);
    setLimit(20);
  }
  const [ownPath, setOwnPath] = useState(getOwnAvatarPath());
  const [ownReady, setOwnReady] = useState(isOwnAvatarReady());
  useEffect(
    () =>
      subscribeOwnAvatar(() => {
        setOwnPath(getOwnAvatarPath());
        setOwnReady(isOwnAvatarReady());
      }),
    [],
  );
  function photoFor(entryUserId: string, path: string | null | undefined) {
    const chosen = ownReady && entryUserId === userId ? ownPath : path;
    return publicAvatarUrl(chosen);
  }
  const atCurrent = start === todayStart;
  const { first, second, third } = podiumSlots(entries);
  const rows = visibleRanking(entries, limit, userId);
  const shownPodium = [second, first, third].filter(Boolean).length;
  const viewport = useWindowDimensions().width;
  // Os lugares vazios também ocupam largura: a conta é sempre de três cartões.
  const frames = podiumCardWidths(viewport, 3);
  const hasLevels = useEvolution().state !== null;
  const levelHit = listLevelHit(viewport);
  const levelOf = usePublicLevels(entries.map((entry) => entry.userId));
  const confirmedFriends = faces.filter((face) => face.relation === 'friend').length;
  const mine = entries.find((entry) => entry.userId === userId) ?? null;
  const delta = boardEvolution(previousRank ?? null, mine?.position ?? null, priorRankSource);
  const podiumNow = mine ? onPodium(mine.position, mine.score) : false;
  useEffect(() => {
    onBindLoadMore?.(() => {
      setLimit((current) => (current < entries.length ? current + 20 : current));
    });
  });

  const sideWidth = frames.side;
  const showEmptySecond = !second && (first || third);
  const showEmptyThird = !third && first;

  const podiumStage = (
    <View style={styles.orbitalStage}>
      <PodiumHorizonFlare />
      <OrbitalPlatform reduced={reduced} />
      <View style={styles.podiumRow}>
        {second ? (
          <PodiumHit entry={second} style={[styles.podiumHit, styles.podiumLeft, { width: sideWidth }]}>
            <PodiumCard entry={second} featured={false} kind={kind} uri={photoFor(second.userId, second.avatarPath)} level={levelOf(second.userId)} width={sideWidth} side="left" />
          </PodiumHit>
        ) : showEmptySecond ? (
          <EmptyPodiumSlot place={2} width={sideWidth} />
        ) : null}
        {first ? (
          <PodiumHit entry={first} style={[styles.podiumHit, styles.podiumHitFirst, { width: frames.first }]}>
            <PodiumCard entry={first} featured kind={kind} uri={photoFor(first.userId, first.avatarPath)} level={levelOf(first.userId)} width={frames.first} />
          </PodiumHit>
        ) : null}
        {third ? (
          <PodiumHit entry={third} style={[styles.podiumHit, styles.podiumRight, { width: sideWidth }]}>
            <PodiumCard entry={third} featured={false} kind={kind} uri={photoFor(third.userId, third.avatarPath)} level={levelOf(third.userId)} width={sideWidth} side="right" />
          </PodiumHit>
        ) : showEmptyThird ? (
          <EmptyPodiumSlot place={3} width={sideWidth} />
        ) : null}
      </View>
    </View>
  );

  return (
    <View>
      {Platform.OS === 'web' ? createElement('style', null, motionCss) : null}
      <View style={styles.header}>
        <View style={styles.headerCopy}>
          <Text style={styles.brand}>UTIME</Text>
          <View style={styles.titleRow}>
            {Platform.OS === 'web' ? (
              createElement(
                'div',
                { className: 'utime-ranking-title' },
                <Text accessibilityRole="header" style={styles.title}>
                  RANKING
                </Text>,
              )
            ) : (
              <Text accessibilityRole="header" style={styles.title}>
                RANKING
              </Text>
            )}
            <HeaderOrbitArt />
          </View>
          <Text style={styles.subtitle}>DISCIPLINA CONECTA PESSOAS</Text>
        </View>
        {Platform.OS === 'web' && plan === 'premium' ? (
          createElement(
            'div',
            { className: 'utime-premium-glow', style: { borderRadius: 999 } },
            <View accessibilityLabel="Plano Premium" style={styles.premium}>
              <CircleMark name="crown" size={13} color={metal.goldHot} />
              <Text style={styles.premiumLabel}>PREMIUM</Text>
            </View>,
          )
        ) : (
          <View
            accessibilityLabel={plan === 'premium' ? 'Plano Premium' : 'Plano Gratuito'}
            style={[styles.premium, plan !== 'premium' && styles.premiumFree]}>
            {plan === 'premium' ? <CircleMark name="crown" size={13} color={metal.goldHot} /> : null}
            <Text style={[styles.premiumLabel, plan !== 'premium' && styles.premiumLabelFree]}>
              {plan === 'premium' ? 'PREMIUM' : 'GRATUITO'}
            </Text>
          </View>
        )}
      </View>

      {!state.enrolled ? (
        <View style={styles.join}>
          <Text style={styles.joinTitle}>Participe do ranking</Text>
          <Text style={styles.joinText}>
            A inscrição é voluntária. Os 10 hábitos sugeridos continuam no progresso pessoal. O ranking pede 2 hábitos de alta relevância, 4 de média e 4 de baixa.
          </Text>
          <View style={styles.reqList}>
            <Text style={styles.reqLine}>{`ALTA ${state.alta}/2`}</Text>
            <Text style={styles.reqLine}>{`MÉDIA ${state.media}/4`}</Text>
            <Text style={styles.reqLine}>{`BAIXA ${state.baixa}/4`}</Text>
          </View>
          <Text style={styles.joinText}>{requirementMessage({ alta: state.alta, media: state.media, baixa: state.baixa })}</Text>
          {!state.ready ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Abrir Personalizar hábitos"
              onPress={() => router.push('/personalizar-habitos' as Href)}
              style={styles.adjust}>
              <Text style={styles.adjustLabel}>PERSONALIZAR HÁBITOS</Text>
            </Pressable>
          ) : null}
          {notice ? <Text style={styles.notice}>{notice}</Text> : null}
          {onRetry && notice ? (
            <Pressable accessibilityRole="button" onPress={onRetry} style={styles.retry}>
              <Text style={styles.retryLabel}>Tentar de novo</Text>
            </Pressable>
          ) : null}
          <Pressable
            accessibilityRole="button"
            disabled={!state.ready}
            onPress={onEnroll}
            style={({ pressed }) => [styles.joinButton, !state.ready && styles.joinButtonOff, pressed && state.ready && styles.pressed]}>
            <Text style={styles.joinButtonLabel}>PARTICIPAR DO RANKING</Text>
          </Pressable>
          <Pressable accessibilityRole="button" onPress={() => router.push('/circulo-conquistas' as Href)} style={styles.historyLink}>
            <Text style={styles.historyLabel}>HISTÓRICO DO RANKING</Text>
          </Pressable>
        </View>
      ) : (
        <>
          <View style={styles.segments}>
            {kinds.map((item) => {
              const selected = item.id === kind;
              const useCssGlow = Platform.OS === 'web' && selected;
              const segment = (
                <Pressable
                  key={item.id}
                  accessibilityRole="button"
                  accessibilityState={{ selected }}
                  onPress={() => onKind(item.id)}
                  style={[styles.segment, selected && !useCssGlow && styles.segmentOn, useCssGlow && styles.segmentCssHost]}>
                  <Text style={[styles.segmentLabel, selected && styles.segmentLabelOn]}>{item.label}</Text>
                </Pressable>
              );
              if (useCssGlow) {
                return createElement('div', { key: item.id, className: 'utime-seg-on', style: segmentHost }, segment);
              }
              return segment;
            })}
          </View>
          <View style={styles.range}>
            <Pressable accessibilityRole="button" accessibilityLabel="Período anterior" onPress={() => onShift(-1)} style={styles.arrow}>
              <CircleMark name="chevronLeft" size={18} />
            </Pressable>
            <Text style={styles.rangeLabel}>{periodLabel(kind, start)}</Text>
            <Pressable accessibilityRole="button" accessibilityLabel="Próximo período" accessibilityState={{ disabled: atCurrent }} disabled={atCurrent} onPress={() => onShift(1)} style={styles.arrow}>
              <CircleMark name="chevron" size={18} color={atCurrent ? palette.faint : palette.champagne} />
            </Pressable>
            <Pressable accessibilityRole="button" accessibilityLabel="Como a pontuação do período é calculada" onPress={() => setInfoOpen((open) => !open)} style={styles.info}>
              <CircleMark name="info" size={16} />
            </Pressable>
          </View>
          {infoOpen ? (
            <Text style={styles.infoCopy}>
              {`${essentialSlots.alta} hábitos de alta valem ${essentialPoints.alta} pontos, ${essentialSlots.media} de média valem ${essentialPoints.media} e ${essentialSlots.baixa} de baixa valem ${essentialPoints.baixa}. O bônus diário chega a ${BONUS_CAP} e o limite do dia é ${DAY_CAP}, no horário de Brasília.`}
            </Text>
          ) : null}
          <View style={styles.filters}>
            <View style={styles.scopeTabs}>
              {(['todos', 'amigos'] as const).map((id) => {
                const selected = scope === id;
                const label = id === 'todos' ? 'TODOS' : 'AMIGOS';
                const useCssGlow = Platform.OS === 'web' && selected;
                const tab = (
                  <Pressable
                    key={id}
                    accessibilityRole="button"
                    accessibilityState={{ selected }}
                    onPress={() => onScope(id)}
                    style={[styles.filter, selected && !useCssGlow && styles.filterOn, useCssGlow && styles.segmentCssHost]}>
                    <Text style={[styles.filterLabel, selected && styles.filterLabelOn]}>{label}</Text>
                  </Pressable>
                );
                if (useCssGlow) {
                  return createElement('div', { key: id, className: 'utime-seg-on', style: segmentHost }, tab);
                }
                return tab;
              })}
            </View>
            <Pressable accessibilityRole="button" accessibilityLabel="Adicionar amigos" onPress={() => router.push('/circulo-amigos' as Href)} style={styles.search}>
              <CircleMark name="search" size={16} color={metal.goldHot} />
            </Pressable>
          </View>
          {notice ? <Text style={styles.notice}>{notice}</Text> : null}
          {onRetry && notice ? (
            <Pressable accessibilityRole="button" onPress={onRetry} style={styles.retry}>
              <Text style={styles.retryLabel}>Tentar de novo</Text>
            </Pressable>
          ) : null}

          {shownPodium > 0 ? (Platform.OS === 'web' && !reduced ? createElement('div', { className: 'utime-orbit-stage' }, podiumStage) : podiumStage) : null}

          {mine ? <StatusStrip position={mine.position} podiumNow={podiumNow} delta={delta} kind={kind} reduced={reduced} /> : null}

          {entries.length === 0 && !notice && scope === 'todos' ? <Text style={styles.empty}>Nenhum participante neste período.</Text> : null}
          {entries.length === 0 && !notice && scope === 'amigos' ? (
            <Text style={styles.empty}>{confirmedFriends === 0 ? 'Nenhum amigo confirmado neste período.' : 'Nenhum amigo neste período.'}</Text>
          ) : null}

          {rows.length > 0 ? (
            <View style={styles.table}>
              <View style={styles.tableHead}>
                <Text style={[styles.headText, styles.colPlace, hasLevels && styles.colPlaceTight]}>POSIÇÃO</Text>
                <Text style={[styles.headText, styles.colUser]}>USUÁRIO</Text>
                <Text style={[styles.headText, styles.colScore, hasLevels && styles.colScoreTight]}>PONTOS</Text>
                <Text style={[styles.headText, styles.colHonor]}>PÓDIO</Text>
              </View>
              {rows.map((entry) => {
                const self = entry.userId === userId;
                const useCssSelf = Platform.OS === 'web' && self;
                const row = (
                  <View key={entry.userId} style={[styles.tableRow, self && !useCssSelf && styles.tableSelf, useCssSelf && styles.tableSelfHost]}>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={`Abrir perfil de ${entry.name}`}
                      onPress={() => router.push(`/perfil-publico?id=${entry.userId}` as Href)}
                      style={[styles.rowHit, { right: (hasLevels ? 62 : 72) + 52 }]}
                    />
                    <View style={[styles.placeCell, styles.colPlace, hasLevels && styles.colPlaceTight]}>
                      {entry.position === 1 ? <CircleMark name="crown" size={13} color={metal.goldHot} /> : null}
                      <Text style={[styles.place, self && styles.placeSelf]}>{ordinalPlace(entry.position)}</Text>
                    </View>
                    <View style={[styles.user, styles.colUser, hasLevels && { gap: levelHit.left + levelHit.width - 28 }]}>
                      <View>
                        <CircleAvatar size={28} glow={self} uri={photoFor(entry.userId, entry.avatarPath)} />
                        <PhotoLevel level={levelOf(entry.userId)} photo={28} scale={0.55} person={entry.name} hit={levelHit} />
                      </View>
                      <Text numberOfLines={1} style={[styles.userName, self && styles.userNameSelf]}>
                        {entry.name}
                      </Text>
                    </View>
                    <Text style={[styles.points, styles.colScore, hasLevels && styles.colScoreTight, self && styles.pointsSelf]}>{`${formatCirclePoints(entry.score)} PTS`}</Text>
                    <View style={[styles.honor, styles.colHonor]}>
                      {entry.firsts > 0 || entry.seconds > 0 || entry.thirds > 0 ? (
                        <PlaceTrophies firsts={entry.firsts} seconds={entry.seconds} thirds={entry.thirds} compact />
                      ) : showsPodiumTrophy(entry.podiums) ? (
                        <>
                          <CircleMark name="trophy" size={13} color={metal.goldHot} />
                          <Text style={styles.honorValue}>{entry.podiums}</Text>
                        </>
                      ) : null}
                    </View>
                  </View>
                );
                if (useCssSelf) {
                  return createElement(
                    'div',
                    {
                      key: entry.userId,
                      className: 'utime-row-self',
                      style: { borderRadius: 14, marginTop: 4, marginBottom: 4, borderWidth: 1, borderStyle: 'solid', paddingLeft: 8, paddingRight: 8 },
                    },
                    row,
                  );
                }
                return row;
              })}
            </View>
          ) : null}

          {Platform.OS === 'web' ? (
            createElement(
              'div',
              { className: 'utime-action-card', style: { ...cardHost, marginTop: 18 } },
              <Pressable accessibilityRole="button" accessibilityLabel="Abrir meus amigos no ranking" onPress={() => router.push('/circulo-amigos' as Href)} style={styles.friendsCardInner}>
                <FriendsPlanetDetail />
                <View style={styles.actionIcon}>
                  <CircleMark name="group" size={26} color={metal.goldHot} />
                </View>
                <View style={styles.actionCopy}>
                  <Text style={styles.historyTitle}>MEUS AMIGOS NO RANKING</Text>
                  <Text style={styles.historySub}>Convide amigos para competir e evoluir juntos.</Text>
                </View>
                <View style={styles.friendsCountWrap}>
                  <Text style={styles.friendsCount}>{confirmedFriends}</Text>
                  <CircleMark name="chevron" size={16} color={metal.goldHot} />
                </View>
              </Pressable>,
            )
          ) : (
            <Pressable accessibilityRole="button" accessibilityLabel="Abrir meus amigos no ranking" onPress={() => router.push('/circulo-amigos' as Href)} style={styles.friendsCard}>
              <FriendsPlanetDetail />
              <View style={styles.actionIcon}>
                <CircleMark name="group" size={26} color={metal.goldHot} />
              </View>
              <View style={styles.actionCopy}>
                <Text style={styles.historyTitle}>MEUS AMIGOS NO RANKING</Text>
                <Text style={styles.historySub}>Convide amigos para competir e evoluir juntos.</Text>
              </View>
              <View style={styles.friendsCountWrap}>
                <Text style={styles.friendsCount}>{confirmedFriends}</Text>
                <CircleMark name="chevron" size={16} color={metal.goldHot} />
              </View>
            </Pressable>
          )}
          {Platform.OS === 'web' ? (
            createElement(
              'div',
              { className: 'utime-action-card', style: { ...cardHost, marginTop: 12 } },
              <Pressable accessibilityRole="button" onPress={() => router.push('/circulo-conquistas' as Href)} style={styles.historyCardInner}>
                <View style={styles.actionIcon}>
                  <CircleMark name="trophy" size={26} color={metal.goldHot} />
                </View>
                <View style={styles.actionCopy}>
                  <Text style={styles.historyTitle}>HISTÓRICO DO RANKING</Text>
                  <Text style={styles.historySub}>Veja pódios, constância e evolução no ranking.</Text>
                </View>
                <HistoryAscentMark />
                <CircleMark name="chevron" size={16} color={metal.goldHot} />
              </Pressable>,
            )
          ) : (
            <Pressable accessibilityRole="button" onPress={() => router.push('/circulo-conquistas' as Href)} style={styles.historyCard}>
              <View style={styles.actionIcon}>
                <CircleMark name="trophy" size={26} color={metal.goldHot} />
              </View>
              <View style={styles.actionCopy}>
                <Text style={styles.historyTitle}>HISTÓRICO DO RANKING</Text>
                <Text style={styles.historySub}>Veja pódios, constância e evolução no ranking.</Text>
              </View>
              <HistoryAscentMark />
              <CircleMark name="chevron" size={16} color={metal.goldHot} />
            </Pressable>
          )}
          <Pressable accessibilityRole="button" onPress={onLeave} style={styles.leave}>
            <Text style={styles.leaveLabel}>Sair do ranking</Text>
          </Pressable>
          {kind === 'semana' ? <WeeklyBonusRow week={start} scope={scope} revision={`${mine?.position ?? 0}:${mine?.score ?? 0}:${entries.length}`} /> : null}
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12 },
  headerCopy: { flex: 1 },
  titleRow: { position: 'relative', alignSelf: 'flex-start', paddingRight: 36 },
  brand: {
    color: metal.goldHot,
    fontFamily: fonts.display,
    fontSize: 13,
    letterSpacing: 3.2,
    marginBottom: 2,
    opacity: 0.92,
  },
  title: {
    color: '#F7F3EC',
    fontFamily: fonts.display,
    fontSize: 48,
    lineHeight: 50,
    letterSpacing: 3,
  },
  subtitle: { marginTop: 4, color: metal.goldHot, fontFamily: fonts.display, fontSize: 12, letterSpacing: 1.7 },
  premium: {
    minHeight: 32,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: metal.goldHot,
    backgroundColor: 'rgba(14, 12, 9, 0.72)',
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    boxShadow: '0 0 16px rgba(232, 200, 142, 0.38)',
  },
  premiumFree: { borderColor: palette.lineStrong },
  premiumLabel: { color: metal.goldHot, fontFamily: fonts.display, fontSize: 11, letterSpacing: 0.9 },
  premiumLabelFree: { color: palette.muted },
  segments: {
    marginTop: 16,
    flexDirection: 'row',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(232,200,142,0.42)',
    backgroundColor: 'rgba(8, 8, 10, 0.78)',
    padding: 4,
    gap: 4,
  },
  segment: { flex: 1, minHeight: 36, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  segmentCssHost: { backgroundColor: 'transparent', borderWidth: 0 },
  segmentOn: {
    borderWidth: 1,
    borderColor: metal.goldHot,
    backgroundColor: '#14120F',
    boxShadow: '0 0 16px rgba(232, 200, 142, 0.36)',
    experimental_backgroundImage: 'linear-gradient(180deg, rgba(246,231,200,0.28) 0%, rgba(20,16,10,0.92) 48%, rgba(232,200,142,0.14) 100%)',
  },
  segmentLabel: { color: palette.muted, fontFamily: fonts.display, fontSize: 13, letterSpacing: 1.1 },
  segmentLabelOn: { color: metal.goldHot },
  range: { marginTop: 12, flexDirection: 'row', alignItems: 'center', gap: 6 },
  arrow: {
    width: 28,
    height: 28,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(232,200,142,0.45)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  rangeLabel: { flex: 1, textAlign: 'center', color: palette.text, fontFamily: fonts.text, fontSize: 12, letterSpacing: 1.1 },
  info: {
    width: 28,
    height: 28,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(232,200,142,0.45)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  infoCopy: { marginTop: 8, color: '#C4BEB6', fontFamily: fonts.text, fontSize: 12, lineHeight: 17 },
  filters: { marginTop: 8, flexDirection: 'row', alignItems: 'center', gap: 8 },
  scopeTabs: {
    flex: 1,
    flexDirection: 'row',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(232,200,142,0.42)',
    backgroundColor: 'rgba(8, 8, 10, 0.78)',
    padding: 4,
    gap: 4,
  },
  filter: { flex: 1, minHeight: 36, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  filterOn: {
    borderWidth: 1,
    borderColor: metal.goldHot,
    backgroundColor: '#14120F',
    boxShadow: '0 0 16px rgba(232, 200, 142, 0.36)',
    experimental_backgroundImage: 'linear-gradient(180deg, rgba(246,231,200,0.28) 0%, rgba(20,16,10,0.92) 48%, rgba(232,200,142,0.14) 100%)',
  },
  filterLabel: { color: palette.muted, fontFamily: fonts.display, fontSize: 13, letterSpacing: 1.1 },
  filterLabelOn: { color: metal.goldHot },
  search: {
    width: 38,
    height: 38,
    borderRadius: 19,
    borderWidth: 1,
    borderColor: metal.goldHot,
    backgroundColor: 'rgba(232, 200, 142, 0.1)',
    alignItems: 'center',
    justifyContent: 'center',
    boxShadow: '0 0 14px rgba(232, 200, 142, 0.28)',
  },
  notice: { marginTop: 12, color: palette.muted, fontFamily: fonts.text, fontSize: 13, lineHeight: 18 },
  retry: { alignSelf: 'flex-start', minHeight: 36, justifyContent: 'center' },
  retryLabel: { color: palette.textChampagne, fontFamily: fonts.text, fontSize: 13 },
  historyLink: { marginTop: 14, minHeight: 36, justifyContent: 'center' },
  historyLabel: { color: palette.textChampagne, fontFamily: fonts.display, fontSize: 12, letterSpacing: 1 },
  orbitalStage: { marginTop: 12, marginBottom: 2, position: 'relative', paddingBottom: 44, paddingTop: 4 },
  podiumRow: { width: '100%', flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'center', zIndex: 2 },
  podiumLeft: { marginRight: -PODIUM_OVERLAP },
  podiumRight: { marginLeft: -PODIUM_OVERLAP },
  podiumHit: { flexShrink: 0, zIndex: 2 },
  podiumHitFirst: { zIndex: 3, transform: [{ translateY: -10 }] },
  podium: {
    width: '100%',
    borderRadius: 18,
    borderWidth: 1.2,
    borderColor: 'rgba(214, 181, 122, 0.34)',
    backgroundColor: 'rgba(7, 7, 9, 0.78)',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingTop: 12,
    paddingBottom: 14,
  },
  podiumGoldNative: {
    borderColor: metal.goldHot,
    backgroundColor: 'rgba(28, 22, 12, 0.92)',
    boxShadow: '0 0 30px rgba(232, 200, 142, 0.48)',
    experimental_backgroundImage:
      'linear-gradient(145deg, rgba(246,231,200,0.26) 0%, rgba(14,12,9,0.35) 36%, rgba(201,160,69,0.2) 100%)',
  },
  podiumSilver: {
    borderColor: '#C5C8CE',
    boxShadow: '0 0 20px rgba(197, 200, 206, 0.28)',
    experimental_backgroundImage:
      'linear-gradient(145deg, rgba(230,233,238,0.2) 0%, rgba(14,14,16,0.45) 50%, rgba(160,168,178,0.14) 100%)',
  },
  podiumBronze: {
    borderColor: '#C48A5A',
    boxShadow: '0 0 20px rgba(196, 138, 90, 0.28)',
    experimental_backgroundImage:
      'linear-gradient(145deg, rgba(214,168,120,0.22) 0%, rgba(18,12,8,0.45) 50%, rgba(140,90,48,0.16) 100%)',
  },
  podiumFirst: {
    borderColor: metal.goldHot,
    paddingTop: 16,
    paddingBottom: 20,
    borderRadius: 20,
    boxShadow: '0 0 34px rgba(232, 200, 142, 0.55)',
  },
  podiumEmpty: {
    minHeight: 168,
    justifyContent: 'center',
    borderStyle: 'dashed',
    backgroundColor: 'rgba(7, 7, 9, 0.42)',
  },
  emptyAvatar: {
    marginTop: 8,
    width: 42,
    height: 42,
    borderRadius: 21,
    borderWidth: 1,
    borderStyle: 'dashed',
  },
  emptyLabel: { marginTop: 10, color: palette.faint, fontFamily: fonts.display, fontSize: 9, letterSpacing: 0.8 },
  crownWrap: { marginBottom: 2 },
  podiumPlace: { color: palette.textChampagne, fontFamily: fonts.display, fontSize: 18, lineHeight: 20 },
  podiumPlaceFirst: { fontSize: 24, color: metal.goldHot },
  podiumPlaceSilver: { color: '#C5C8CE' },
  podiumPlaceBronze: { color: '#C48A5A' },
  podiumAvatar: { alignItems: 'center', marginTop: 4, marginBottom: 6 },
  laurelFrame: { alignItems: 'center', justifyContent: 'center', minHeight: 52, width: '100%' },
  laurelFrameFirst: { minHeight: 78 },
  laurelSide: { position: 'absolute', opacity: 0.88 },
  laurelBehind: { zIndex: 0, opacity: 0.85 },
  laurelBehindFirst: { opacity: 0.95 },
  avatarLift: { zIndex: 2, elevation: 2 },
  podiumName: {
    width: '100%',
    color: palette.text,
    fontFamily: fonts.textMedium,
    fontSize: 12,
    lineHeight: 15,
    letterSpacing: 0.3,
    textAlign: 'center',
    textTransform: 'uppercase',
  },
  podiumNameFirst: { fontSize: 13, letterSpacing: 0.4 },
  podiumScore: { marginTop: 2, color: palette.textChampagne, fontFamily: fonts.display, fontSize: 18 },
  podiumScoreFirst: { fontSize: 24, color: metal.goldHot },
  podiumScoreSilver: { color: '#C5C8CE' },
  podiumScoreBronze: { color: '#C48A5A' },
  podiumPts: { fontSize: 11, letterSpacing: 0.4, fontFamily: fonts.display },
  honorStack: { marginTop: 8, alignItems: 'center', gap: 2 },
  honorLine: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  podiumCount: { color: palette.textChampagne, fontFamily: fonts.display, fontSize: 13 },
  podiumMeta: { color: palette.muted, fontFamily: fonts.display, fontSize: 8, lineHeight: 10, letterSpacing: 0.3, textAlign: 'center' },
  statusStrip: {
    marginTop: 12,
    minHeight: 54,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(240,215,140,0.72)',
    backgroundColor: 'rgba(10, 9, 7, 0.9)',
    paddingHorizontal: 10,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 0,
    boxShadow: '0 0 18px rgba(232, 200, 142, 0.28)',
    experimental_backgroundImage: 'linear-gradient(90deg, rgba(232,200,142,0.1) 0%, rgba(10,9,7,0.92) 50%, rgba(232,200,142,0.08) 100%)',
  },
  statusZone: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 8, flexShrink: 1 },
  statusZoneCenter: { flex: 1, justifyContent: 'center', minWidth: 88 },
  statusZoneRight: { flex: 1.15, justifyContent: 'flex-end', minWidth: 0 },
  statusZoneNarrow: { minWidth: 0, paddingHorizontal: 4, gap: 4 },
  statusRank: { color: metal.goldHot, fontFamily: fonts.display, fontSize: 12, letterSpacing: 0.5 },
  statusDivider: {
    width: StyleSheet.hairlineWidth * 2,
    alignSelf: 'stretch',
    backgroundColor: 'rgba(240, 215, 140, 0.45)',
    marginVertical: 2,
  },
  statusDelta: { fontFamily: fonts.display, fontSize: 12, letterSpacing: 0.55, textAlign: 'center' },
  statusHint: {
    color: 'rgba(245, 242, 237, 0.58)',
    fontFamily: fonts.text,
    fontSize: 8,
    letterSpacing: 0.35,
    textAlign: 'right',
    lineHeight: 11,
  },
  empty: { marginTop: 22, color: palette.muted, fontFamily: fonts.text, fontSize: 14 },
  table: { marginTop: 14 },
  tableHead: { flexDirection: 'row', alignItems: 'center', paddingBottom: 8 },
  headText: { color: metal.gold, fontFamily: fonts.display, fontSize: 10, letterSpacing: 0.7 },
  tableRow: { minHeight: 52, flexDirection: 'row', alignItems: 'center', borderTopWidth: 1, borderTopColor: 'rgba(214, 181, 122, 0.1)' },
  tableSelfHost: { borderTopWidth: 0, minHeight: 52 },
  tableSelf: {
    borderWidth: 1.2,
    borderColor: metal.goldHot,
    borderRadius: 14,
    backgroundColor: 'rgba(232, 200, 142, 0.1)',
    marginVertical: 4,
    paddingHorizontal: 8,
    boxShadow: '0 0 18px rgba(232, 200, 142, 0.36)',
    experimental_backgroundImage: 'linear-gradient(90deg, rgba(232,200,142,0.16) 0%, rgba(20,16,10,0.5) 50%, rgba(232,200,142,0.1) 100%)',
  },
  colPlace: { width: 54 },
  colPlaceTight: { width: 50 },
  colUser: { flex: 1, minWidth: 0, pointerEvents: 'none' },
  colScore: { width: 72, textAlign: 'right' },
  colScoreTight: { width: 62 },
  colHonor: { width: 52, alignItems: 'center', textAlign: 'center' },
  placeCell: { alignItems: 'center', justifyContent: 'center', pointerEvents: 'none' },
  rowHit: { position: 'absolute', top: 0, bottom: 0, left: 0 },
  place: { color: palette.text, fontFamily: fonts.display, fontSize: 16 },
  placeSelf: { color: metal.goldHot },
  user: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  podiumThrough: { width: '100%', pointerEvents: 'none' },
  userName: { flex: 1, color: palette.text, fontFamily: fonts.text, fontSize: 13 },
  userNameSelf: { color: metal.goldHot, fontFamily: fonts.textMedium },
  points: { color: palette.text, fontFamily: fonts.display, fontSize: 13 },
  pointsSelf: { color: metal.goldHot },
  honor: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 3 },
  honorValue: { color: palette.text, fontFamily: fonts.text, fontSize: 12 },
  trophyRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  trophyRowCompact: { columnGap: 4, rowGap: 1, maxWidth: 52, flexWrap: 'wrap', justifyContent: 'center' },
  trophyChip: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  trophyValue: { fontFamily: fonts.textMedium, fontSize: 11 },
  friendsCard: {
    marginTop: 18,
    minHeight: 76,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(240,215,140,0.55)',
    backgroundColor: 'rgba(14, 12, 9, 0.86)',
    paddingHorizontal: 14,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    overflow: 'hidden',
    boxShadow: '0 0 20px rgba(232, 200, 142, 0.28)',
  },
  friendsCardInner: {
    minHeight: 76,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(240,215,140,0.55)',
    paddingHorizontal: 14,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    overflow: 'hidden',
  },
  friendsCountWrap: { flexDirection: 'row', alignItems: 'center', gap: 4, zIndex: 1 },
  friendsCount: { color: metal.goldHot, fontFamily: fonts.display, fontSize: 18 },
  historyCard: {
    marginTop: 12,
    minHeight: 76,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(240,215,140,0.55)',
    backgroundColor: 'rgba(14, 12, 9, 0.86)',
    paddingHorizontal: 14,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    boxShadow: '0 0 20px rgba(232, 200, 142, 0.28)',
  },
  historyCardInner: {
    minHeight: 76,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(240,215,140,0.55)',
    paddingHorizontal: 14,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  actionIcon: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 1.2,
    borderColor: 'rgba(240,215,140,0.55)',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(232,200,142,0.1)',
    boxShadow: '0 0 12px rgba(232,200,142,0.25)',
    zIndex: 1,
  },
  actionCopy: { flex: 1, gap: 2, zIndex: 1 },
  historyTitle: { color: metal.goldHot, fontFamily: fonts.display, fontSize: 13, letterSpacing: 0.8 },
  historySub: { color: palette.muted, fontFamily: fonts.text, fontSize: 12, lineHeight: 16 },
  leave: { marginTop: 12, minHeight: 36, justifyContent: 'center' },
  leaveLabel: { color: palette.muted, fontFamily: fonts.text, fontSize: 12 },
  join: { marginTop: 28, gap: 12 },
  joinTitle: { color: palette.text, fontFamily: fonts.display, fontSize: 28, lineHeight: 32 },
  joinText: { color: palette.muted, fontFamily: fonts.text, fontSize: 14, lineHeight: 20 },
  reqList: { gap: 4 },
  reqLine: { color: palette.textChampagne, fontFamily: fonts.display, fontSize: 13, letterSpacing: 1.1 },
  joinButton: { minHeight: 48, borderRadius: 999, backgroundColor: palette.champagne, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 18 },
  joinButtonOff: { opacity: 0.45 },
  adjust: { minHeight: 44, borderRadius: 999, borderWidth: 1, borderColor: palette.champagne, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 18 },
  adjustLabel: { color: palette.textChampagne, fontFamily: fonts.display, fontSize: 13, letterSpacing: 1 },
  joinButtonLabel: { color: palette.ink, fontFamily: fonts.textMedium, fontSize: 13, letterSpacing: 1 },
  pressed: { opacity: 0.78 },
});
