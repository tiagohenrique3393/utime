import { router, type Href } from 'expo-router';
import { createElement, useEffect, useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';

import { CircleAvatar } from '@/components/circle-avatar';
import { getOwnAvatarPath, isOwnAvatarReady, subscribeOwnAvatar } from '@/lib/avatar';
import { publicAvatarUrl } from '@/lib/avatar-store';
import { CircleMark } from '@/components/circle-icons';
import { circlePalette as palette } from '@/components/circle-palette';
import { useReducedMotion } from '@/components/motion';
import { fonts } from '@/constants/theme';
import { BONUS_CAP, DAY_CAP, essentialPoints, essentialSlots, formatCirclePoints, honorLabel, periodLabel, requirementMessage, type CirclePeriod } from '@/lib/circle';
import type { CircleEntry, CirclePerson, CircleState } from '@/lib/circle-api';
import { ordinalPlace, podiumCardWidths, podiumSlots, showsPodiumTrophy, visibleRanking } from '@/lib/circle-rank';
import {
  boardEvolution,
  evolutionRelationHint,
  onPodium,
  type PositionDelta,
  type PriorRankSource,
} from '@/lib/circle-trajectory';

const metal = {
  gold: '#E8C88E',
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
  0%, 100% { opacity: 0.55; }
  50% { opacity: 0.95; }
}
.utime-orbit-stage {
  animation: utime-orbit-fade 520ms ease-out both;
}
.utime-orbit-strip {
  animation: utime-orbit-fade 640ms ease-out both;
}
.utime-orbit-ring {
  animation: utime-orbit-glow 3.6s ease-in-out infinite;
}
@media (prefers-reduced-motion: reduce) {
  .utime-orbit-stage,
  .utime-orbit-strip,
  .utime-orbit-ring {
    animation: none !important;
  }
}
`;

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

function HeaderOrbit() {
  if (Platform.OS !== 'web') {
    return <View pointerEvents="none" style={styles.headerOrbitNative} />;
  }
  return createElement(
    'svg',
    {
      width: 72,
      height: 42,
      viewBox: '0 0 72 42',
      style: { position: 'absolute', right: -8, top: -6, opacity: 0.72, pointerEvents: 'none' },
      'aria-hidden': true,
    },
    createElement('ellipse', {
      cx: 36,
      cy: 22,
      rx: 30,
      ry: 12,
      fill: 'none',
      stroke: 'rgba(232,200,142,0.42)',
      strokeWidth: 1,
    }),
    createElement('ellipse', {
      cx: 36,
      cy: 22,
      rx: 20,
      ry: 7.5,
      fill: 'none',
      stroke: 'rgba(232,200,142,0.28)',
      strokeWidth: 0.8,
    }),
    createElement('circle', { cx: 58, cy: 16, r: 2.2, fill: 'rgba(232,200,142,0.85)' }),
  );
}

function OrbitalBase({ reduced }: { reduced: boolean }) {
  if (Platform.OS !== 'web') {
    return (
      <View pointerEvents="none" style={styles.orbitalBaseNative}>
        <View style={styles.orbitalRingOuter} />
        <View style={styles.orbitalRingMid} />
        <View style={styles.orbitalRingInner} />
      </View>
    );
  }
  return createElement(
    'div',
    {
      className: reduced ? undefined : 'utime-orbit-ring',
      style: {
        position: 'absolute',
        left: '50%',
        bottom: -18,
        width: '108%',
        maxWidth: 420,
        height: 78,
        transform: 'translateX(-50%)',
        pointerEvents: 'none',
      },
      'aria-hidden': true,
    },
    createElement(
      'svg',
      { width: '100%', height: '100%', viewBox: '0 0 420 78', preserveAspectRatio: 'xMidYMid meet' },
      createElement('ellipse', {
        cx: 210,
        cy: 48,
        rx: 188,
        ry: 22,
        fill: 'rgba(232,200,142,0.05)',
        stroke: 'rgba(232,200,142,0.38)',
        strokeWidth: 1.2,
      }),
      createElement('ellipse', {
        cx: 210,
        cy: 46,
        rx: 148,
        ry: 15,
        fill: 'none',
        stroke: 'rgba(232,200,142,0.55)',
        strokeWidth: 1.4,
      }),
      createElement('ellipse', {
        cx: 210,
        cy: 44,
        rx: 96,
        ry: 9,
        fill: 'rgba(232,200,142,0.08)',
        stroke: 'rgba(232,200,142,0.72)',
        strokeWidth: 1.6,
      }),
    ),
  );
}

function PodiumCard({ entry, featured, kind, uri }: { entry: CircleEntry; featured: boolean; kind: CirclePeriod; uri: string | null }) {
  const tone = metalTone(entry.position);
  const toneColor = tone === 'gold' ? metal.gold : tone === 'silver' ? metal.silver : metal.bronze;
  return (
    <View
      style={[
        styles.podium,
        featured && styles.podiumFirst,
        tone === 'silver' && styles.podiumSilver,
        tone === 'bronze' && styles.podiumBronze,
      ]}>
      {entry.position === 1 ? (
        <View style={styles.crownWrap}>
          <CircleMark name="crown" size={featured ? 24 : 16} color={metal.gold} />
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
        <View style={styles.laurelFrame}>
          <View style={[styles.laurelSide, styles.laurelLeft]}>
            <CircleMark name="laurel" size={featured ? 54 : 42} color={toneColor} />
          </View>
          <CircleAvatar size={featured ? 64 : 46} glow={entry.position === 1} uri={uri} />
        </View>
      </View>
      <Text accessibilityLabel={entry.name} ellipsizeMode="tail" numberOfLines={2} style={styles.podiumName}>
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
    </View>
  );
}

function EmptyPodiumSlot({ place, width }: { place: 2 | 3; width: number }) {
  const tone = place === 2 ? metal.silver : metal.bronze;
  return (
    <View style={[styles.podiumHit, { width }]}>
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
  const content = (
    <View style={styles.statusStrip}>
      <View style={styles.statusLeft}>
        <CircleMark name={podiumNow ? 'crown' : 'star'} size={14} color={metal.gold} />
        <Text style={styles.statusRank}>{`VOCÊ ESTÁ EM ${ordinalPlace(position)}`}</Text>
      </View>
      <View style={styles.statusDivider} />
      <View style={styles.statusRight}>
        <Text style={[styles.statusDelta, { color: tone }]}>{delta.label}</Text>
        {delta.kind === 'up' || delta.kind === 'down' || delta.kind === 'same' ? (
          <Text style={styles.statusHint}>{evolutionRelationHint(kind)}</Text>
        ) : null}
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
  const frames = podiumCardWidths(useWindowDimensions().width, Math.max(1, shownPodium || 1) as 1 | 2 | 3);
  const confirmedFriends = faces.filter((face) => face.relation === 'friend').length;
  const mine = entries.find((entry) => entry.userId === userId) ?? null;
  const delta = boardEvolution(previousRank ?? null, mine?.position ?? null, priorRankSource);
  const podiumNow = mine ? onPodium(mine.position, mine.score) : false;
  useEffect(() => {
    onBindLoadMore?.(() => {
      setLimit((current) => (current < entries.length ? current + 20 : current));
    });
  });

  const sideWidth = frames.side || Math.max(110, Math.round(frames.first * 0.78));
  const showEmptySecond = !second && (first || third);
  const showEmptyThird = !third && first;

  const podiumStage = (
    <View style={styles.orbitalStage}>
      <OrbitalBase reduced={reduced} />
      <View style={styles.podiumRow}>
        {second ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Abrir perfil de ${second.name}`}
            onPress={() => router.push(`/perfil-publico?id=${second.userId}` as Href)}
            style={[styles.podiumHit, { width: sideWidth }]}>
            <PodiumCard entry={second} featured={false} kind={kind} uri={photoFor(second.userId, second.avatarPath)} />
          </Pressable>
        ) : showEmptySecond ? (
          <EmptyPodiumSlot place={2} width={sideWidth} />
        ) : null}
        {first ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Abrir perfil de ${first.name}`}
            onPress={() => router.push(`/perfil-publico?id=${first.userId}` as Href)}
            style={[styles.podiumHit, { width: frames.first }]}>
            <PodiumCard entry={first} featured kind={kind} uri={photoFor(first.userId, first.avatarPath)} />
          </Pressable>
        ) : null}
        {third ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Abrir perfil de ${third.name}`}
            onPress={() => router.push(`/perfil-publico?id=${third.userId}` as Href)}
            style={[styles.podiumHit, { width: sideWidth }]}>
            <PodiumCard entry={third} featured={false} kind={kind} uri={photoFor(third.userId, third.avatarPath)} />
          </Pressable>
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
          <View style={styles.titleRow}>
            <Text accessibilityRole="header" style={styles.title}>
              RANKING
            </Text>
            <HeaderOrbit />
          </View>
          <Text style={styles.subtitle}>DISCIPLINA CONECTA PESSOAS</Text>
        </View>
        <View
          accessibilityLabel={plan === 'premium' ? 'Plano Premium' : 'Plano Gratuito'}
          style={[styles.premium, plan !== 'premium' && styles.premiumFree]}>
          {plan === 'premium' ? <CircleMark name="crown" size={12} color={metal.gold} /> : null}
          <Text style={[styles.premiumLabel, plan !== 'premium' && styles.premiumLabelFree]}>
            {plan === 'premium' ? 'PREMIUM' : 'GRATUITO'}
          </Text>
        </View>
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
              return (
                <Pressable key={item.id} accessibilityRole="button" accessibilityState={{ selected }} onPress={() => onKind(item.id)} style={[styles.segment, selected && styles.segmentOn]}>
                  <Text style={[styles.segmentLabel, selected && styles.segmentLabelOn]}>{item.label}</Text>
                </Pressable>
              );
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
              <Pressable accessibilityRole="button" accessibilityState={{ selected: scope === 'todos' }} onPress={() => onScope('todos')} style={[styles.filter, scope === 'todos' && styles.filterOn]}>
                <Text style={[styles.filterLabel, scope === 'todos' && styles.filterLabelOn]}>TODOS</Text>
              </Pressable>
              <Pressable accessibilityRole="button" accessibilityState={{ selected: scope === 'amigos' }} onPress={() => onScope('amigos')} style={[styles.filter, scope === 'amigos' && styles.filterOn]}>
                <Text style={[styles.filterLabel, scope === 'amigos' && styles.filterLabelOn]}>AMIGOS</Text>
              </Pressable>
            </View>
            <Pressable accessibilityRole="button" accessibilityLabel="Adicionar amigos" onPress={() => router.push('/circulo-amigos' as Href)} style={styles.search}>
              <CircleMark name="search" size={16} />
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
                <Text style={[styles.headText, styles.colPlace]}>POSIÇÃO</Text>
                <Text style={[styles.headText, styles.colUser]}>USUÁRIO</Text>
                <Text style={[styles.headText, styles.colScore]}>PONTOS</Text>
                <Text style={[styles.headText, styles.colHonor]}>PÓDIO</Text>
              </View>
              {rows.map((entry) => {
                const self = entry.userId === userId;
                return (
                  <View key={entry.userId} style={[styles.tableRow, self && styles.tableSelf]}>
                    <View style={[styles.placeCell, styles.colPlace]}>
                      {entry.position === 1 ? <CircleMark name="crown" size={13} /> : null}
                      <Text style={[styles.place, self && styles.placeSelf]}>{ordinalPlace(entry.position)}</Text>
                    </View>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={`Abrir perfil de ${entry.name}`}
                      onPress={() => router.push(`/perfil-publico?id=${entry.userId}` as Href)}
                      style={[styles.user, styles.colUser]}>
                      <CircleAvatar size={28} uri={photoFor(entry.userId, entry.avatarPath)} />
                      <Text numberOfLines={1} style={[styles.userName, self && styles.userNameSelf]}>
                        {entry.name}
                      </Text>
                    </Pressable>
                    <Text style={[styles.points, styles.colScore, self && styles.pointsSelf]}>{`${formatCirclePoints(entry.score)} PTS`}</Text>
                    <View style={[styles.honor, styles.colHonor]}>
                      {entry.firsts > 0 || entry.seconds > 0 || entry.thirds > 0 ? (
                        <PlaceTrophies firsts={entry.firsts} seconds={entry.seconds} thirds={entry.thirds} compact />
                      ) : showsPodiumTrophy(entry.podiums) ? (
                        <>
                          <CircleMark name="trophy" size={13} />
                          <Text style={styles.honorValue}>{entry.podiums}</Text>
                        </>
                      ) : null}
                    </View>
                  </View>
                );
              })}
            </View>
          ) : null}

          <Pressable accessibilityRole="button" accessibilityLabel="Abrir meus amigos no ranking" onPress={() => router.push('/circulo-amigos' as Href)} style={styles.friendsCard}>
            <View style={styles.actionIcon}>
              <CircleMark name="group" size={26} />
            </View>
            <View style={styles.actionCopy}>
              <Text style={styles.historyTitle}>MEUS AMIGOS NO RANKING</Text>
              <Text style={styles.historySub}>Convide amigos para competir e evoluir juntos.</Text>
            </View>
            <View style={styles.friendsCountWrap}>
              <Text style={styles.friendsCount}>{confirmedFriends}</Text>
              <CircleMark name="chevron" size={16} />
            </View>
          </Pressable>
          <Pressable accessibilityRole="button" onPress={() => router.push('/circulo-conquistas' as Href)} style={styles.historyCard}>
            <View style={styles.actionIcon}>
              <CircleMark name="trophy" size={26} />
            </View>
            <View style={styles.actionCopy}>
              <Text style={styles.historyTitle}>HISTÓRICO DO RANKING</Text>
              <Text style={styles.historySub}>Veja pódios, constância e evolução no ranking.</Text>
            </View>
            <CircleMark name="chart" size={18} />
            <CircleMark name="chevron" size={16} />
          </Pressable>
          <Pressable accessibilityRole="button" onPress={onLeave} style={styles.leave}>
            <Text style={styles.leaveLabel}>Sair do ranking</Text>
          </Pressable>
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12 },
  headerCopy: { flex: 1 },
  titleRow: { position: 'relative', alignSelf: 'flex-start', paddingRight: 28 },
  title: { color: palette.text, fontFamily: fonts.display, fontSize: 42, lineHeight: 44, letterSpacing: 2.4 },
  subtitle: { marginTop: 2, color: palette.textChampagne, fontFamily: fonts.display, fontSize: 12, letterSpacing: 1.5 },
  headerOrbitNative: {
    position: 'absolute',
    right: -4,
    top: 2,
    width: 54,
    height: 28,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: 'rgba(232,200,142,0.35)',
  },
  premium: {
    minHeight: 30,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: palette.champagne,
    backgroundColor: 'rgba(14, 12, 9, 0.72)',
    paddingHorizontal: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    boxShadow: '0 0 12px rgba(232, 200, 142, 0.22)',
  },
  premiumFree: { borderColor: palette.lineStrong },
  premiumLabel: { color: palette.textChampagne, fontFamily: fonts.display, fontSize: 11, letterSpacing: 0.8 },
  premiumLabelFree: { color: palette.muted },
  segments: {
    marginTop: 18,
    flexDirection: 'row',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: palette.lineStrong,
    backgroundColor: 'rgba(8, 8, 10, 0.72)',
    padding: 4,
    gap: 4,
  },
  segment: { flex: 1, minHeight: 34, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  segmentOn: { borderWidth: 1, borderColor: palette.champagne, backgroundColor: '#14120F', boxShadow: '0 0 14px rgba(232, 200, 142, 0.28)' },
  segmentLabel: { color: palette.muted, fontFamily: fonts.display, fontSize: 13, letterSpacing: 1.1 },
  segmentLabelOn: { color: palette.textChampagne },
  range: { marginTop: 12, flexDirection: 'row', alignItems: 'center', gap: 6 },
  arrow: {
    width: 28,
    height: 28,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: palette.lineStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rangeLabel: { flex: 1, textAlign: 'center', color: palette.text, fontFamily: fonts.text, fontSize: 12, letterSpacing: 1.1 },
  info: {
    width: 28,
    height: 28,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: palette.lineStrong,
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
    borderColor: palette.lineStrong,
    backgroundColor: 'rgba(8, 8, 10, 0.72)',
    padding: 4,
    gap: 4,
  },
  filter: { flex: 1, minHeight: 34, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  filterOn: { borderWidth: 1, borderColor: palette.champagne, backgroundColor: '#14120F', boxShadow: '0 0 14px rgba(232, 200, 142, 0.28)' },
  filterLabel: { color: palette.muted, fontFamily: fonts.display, fontSize: 13, letterSpacing: 1.1 },
  filterLabelOn: { color: palette.textChampagne },
  search: {
    width: 38,
    height: 38,
    borderRadius: 19,
    borderWidth: 1,
    borderColor: palette.champagne,
    backgroundColor: 'rgba(232, 200, 142, 0.08)',
    alignItems: 'center',
    justifyContent: 'center',
    boxShadow: '0 0 12px rgba(232, 200, 142, 0.2)',
  },
  notice: { marginTop: 12, color: palette.muted, fontFamily: fonts.text, fontSize: 13, lineHeight: 18 },
  retry: { alignSelf: 'flex-start', minHeight: 36, justifyContent: 'center' },
  retryLabel: { color: palette.textChampagne, fontFamily: fonts.text, fontSize: 13 },
  historyLink: { marginTop: 14, minHeight: 36, justifyContent: 'center' },
  historyLabel: { color: palette.textChampagne, fontFamily: fonts.display, fontSize: 12, letterSpacing: 1 },
  orbitalStage: { marginTop: 22, marginBottom: 6, position: 'relative', paddingBottom: 28 },
  orbitalBaseNative: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: 64,
    alignItems: 'center',
    justifyContent: 'flex-end',
  },
  orbitalRingOuter: {
    position: 'absolute',
    bottom: 8,
    width: '92%',
    height: 36,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: 'rgba(232,200,142,0.28)',
    backgroundColor: 'rgba(232,200,142,0.04)',
  },
  orbitalRingMid: {
    position: 'absolute',
    bottom: 14,
    width: '68%',
    height: 24,
    borderRadius: 999,
    borderWidth: 1.2,
    borderColor: 'rgba(232,200,142,0.45)',
  },
  orbitalRingInner: {
    position: 'absolute',
    bottom: 18,
    width: '42%',
    height: 14,
    borderRadius: 999,
    borderWidth: 1.4,
    borderColor: 'rgba(232,200,142,0.7)',
    backgroundColor: 'rgba(232,200,142,0.08)',
  },
  podiumRow: { width: '100%', flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'center', gap: 8, zIndex: 1 },
  podiumHit: { flexShrink: 0 },
  podium: {
    width: '100%',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: 'rgba(214, 181, 122, 0.34)',
    backgroundColor: 'rgba(7, 7, 9, 0.72)',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingTop: 12,
    paddingBottom: 14,
  },
  podiumSilver: { borderColor: '#C5C8CE', boxShadow: '0 0 18px rgba(197, 200, 206, 0.22)' },
  podiumBronze: { borderColor: '#C48A5A', boxShadow: '0 0 18px rgba(196, 138, 90, 0.22)' },
  podiumFirst: {
    borderColor: palette.champagne,
    backgroundColor: 'rgba(14, 12, 9, 0.88)',
    paddingTop: 14,
    paddingBottom: 18,
    boxShadow: '0 0 30px rgba(232, 200, 142, 0.48)',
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
  podiumPlaceFirst: { fontSize: 22 },
  podiumPlaceSilver: { color: '#C5C8CE' },
  podiumPlaceBronze: { color: '#C48A5A' },
  podiumAvatar: { alignItems: 'center', marginTop: 4, marginBottom: 6 },
  laurelFrame: { alignItems: 'center', justifyContent: 'center' },
  laurelSide: { position: 'absolute', opacity: 0.9 },
  laurelLeft: { zIndex: 0 },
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
  podiumScore: { marginTop: 2, color: palette.textChampagne, fontFamily: fonts.display, fontSize: 18 },
  podiumScoreFirst: { fontSize: 22 },
  podiumScoreSilver: { color: '#C5C8CE' },
  podiumScoreBronze: { color: '#C48A5A' },
  podiumPts: { fontSize: 11, letterSpacing: 0.4, fontFamily: fonts.display },
  honorStack: { marginTop: 8, alignItems: 'center', gap: 2 },
  honorLine: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  podiumCount: { color: palette.textChampagne, fontFamily: fonts.display, fontSize: 13 },
  podiumMeta: { color: palette.muted, fontFamily: fonts.display, fontSize: 8, lineHeight: 10, letterSpacing: 0.3, textAlign: 'center' },
  statusStrip: {
    marginTop: 14,
    minHeight: 52,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: palette.lineStrong,
    backgroundColor: 'rgba(10, 9, 7, 0.88)',
    paddingHorizontal: 12,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    boxShadow: '0 0 16px rgba(232, 200, 142, 0.2)',
  },
  statusLeft: { flexDirection: 'row', alignItems: 'center', gap: 7, flexShrink: 0 },
  statusRank: { color: palette.textChampagne, fontFamily: fonts.display, fontSize: 13, letterSpacing: 0.6 },
  statusDivider: { width: 1, alignSelf: 'stretch', backgroundColor: 'rgba(245, 242, 237, 0.28)' },
  statusRight: { flex: 1, gap: 2, minWidth: 0 },
  statusDelta: { fontFamily: fonts.display, fontSize: 12, letterSpacing: 0.5 },
  statusHint: { color: 'rgba(245, 242, 237, 0.55)', fontFamily: fonts.text, fontSize: 9, letterSpacing: 0.4 },
  empty: { marginTop: 22, color: palette.muted, fontFamily: fonts.text, fontSize: 14 },
  table: { marginTop: 16 },
  tableHead: { flexDirection: 'row', alignItems: 'center', paddingBottom: 8 },
  headText: { color: palette.faint, fontFamily: fonts.display, fontSize: 10, letterSpacing: 0.6 },
  tableRow: { minHeight: 52, flexDirection: 'row', alignItems: 'center', borderTopWidth: 1, borderTopColor: 'rgba(214, 181, 122, 0.12)' },
  tableSelf: {
    borderWidth: 1,
    borderColor: palette.champagne,
    borderRadius: 14,
    backgroundColor: 'rgba(232, 200, 142, 0.07)',
    marginVertical: 4,
    paddingHorizontal: 8,
    boxShadow: '0 0 16px rgba(232, 200, 142, 0.28)',
  },
  colPlace: { width: 54 },
  colUser: { flex: 1 },
  colScore: { width: 72, textAlign: 'right' },
  colHonor: { width: 52, alignItems: 'center', textAlign: 'center' },
  placeCell: { alignItems: 'center', justifyContent: 'center' },
  place: { color: palette.text, fontFamily: fonts.display, fontSize: 16 },
  placeSelf: { color: palette.textChampagne },
  user: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  userName: { flex: 1, color: palette.text, fontFamily: fonts.text, fontSize: 13 },
  userNameSelf: { color: palette.textChampagne, fontFamily: fonts.textMedium },
  points: { color: palette.text, fontFamily: fonts.display, fontSize: 13 },
  pointsSelf: { color: palette.textChampagne },
  honor: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 3 },
  honorValue: { color: palette.text, fontFamily: fonts.text, fontSize: 12 },
  trophyRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  trophyRowCompact: { gap: 4, flexWrap: 'wrap', justifyContent: 'center' },
  trophyChip: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  trophyValue: { fontFamily: fonts.textMedium, fontSize: 11 },
  friendsCard: {
    marginTop: 18,
    minHeight: 72,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: palette.lineStrong,
    backgroundColor: 'rgba(14, 12, 9, 0.82)',
    paddingHorizontal: 14,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    boxShadow: '0 0 18px rgba(232, 200, 142, 0.22)',
  },
  friendsCountWrap: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  friendsCount: { color: palette.textChampagne, fontFamily: fonts.display, fontSize: 18 },
  historyCard: {
    marginTop: 12,
    minHeight: 72,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: palette.lineStrong,
    backgroundColor: 'rgba(14, 12, 9, 0.82)',
    paddingHorizontal: 14,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    boxShadow: '0 0 18px rgba(232, 200, 142, 0.22)',
  },
  actionIcon: {
    width: 42,
    height: 42,
    borderRadius: 21,
    borderWidth: 1,
    borderColor: 'rgba(232,200,142,0.35)',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(232,200,142,0.06)',
  },
  actionCopy: { flex: 1, gap: 2 },
  historyTitle: { color: palette.textChampagne, fontFamily: fonts.display, fontSize: 13, letterSpacing: 0.8 },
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
