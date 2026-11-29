import { router, type Href } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';

import { CircleAvatar } from '@/components/circle-avatar';
import { getOwnAvatarPath, isOwnAvatarReady, subscribeOwnAvatar } from '@/lib/avatar';
import { publicAvatarUrl } from '@/lib/avatar-store';
import { CircleMark } from '@/components/circle-icons';
import { circlePalette as palette } from '@/components/circle-palette';
import { fonts } from '@/constants/theme';
import { BONUS_CAP, DAY_CAP, essentialPoints, essentialSlots, formatCirclePoints, honorLabel, periodLabel, requirementMessage, type CirclePeriod } from '@/lib/circle';
import type { CircleEntry, CirclePerson, CircleState } from '@/lib/circle-api';
import { ordinalPlace, podiumCardWidths, podiumSlots, showsPodiumTrophy, visibleRanking } from '@/lib/circle-rank';
import { onPodium, rankDelta, type PositionDelta } from '@/lib/circle-trajectory';

const metal = {
  gold: '#E8C88E',
  silver: '#C5C8CE',
  bronze: '#C48A5A',
  up: '#3DDC84',
  down: '#E07A7A',
} as const;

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

function DeltaBadge({ delta }: { delta: PositionDelta }) {
  const tone = delta.kind === 'up' ? metal.up : delta.kind === 'down' ? metal.down : palette.textChampagne;
  return (
    <View style={[styles.deltaBadge, delta.kind === 'up' && styles.deltaUp, delta.kind === 'down' && styles.deltaDown]}>
      <Text style={[styles.deltaLabel, { color: tone }]}>{delta.label}</Text>
    </View>
  );
}

const kinds: { id: CirclePeriod; label: string }[] = [
  { id: 'semana', label: 'SEMANA' },
  { id: 'mes', label: 'MÊS' },
  { id: 'ano', label: 'ANO' },
];

function PodiumCard({ entry, featured, kind, uri }: { entry: CircleEntry; featured: boolean; kind: CirclePeriod; uri: string | null }) {
  const tone = entry.position === 1 ? 'gold' : entry.position === 2 ? 'silver' : 'bronze';
  return (
    <View style={[styles.podium, featured && styles.podiumFirst, tone === 'silver' && styles.podiumSilver, tone === 'bronze' && styles.podiumBronze]}>
      <Text style={[styles.podiumPlace, featured && styles.podiumPlaceFirst, tone === 'silver' && styles.podiumPlaceSilver, tone === 'bronze' && styles.podiumPlaceBronze]}>{ordinalPlace(entry.position)}</Text>
      <View style={styles.podiumAvatar}>
        {entry.position === 1 ? <CircleMark name="crown" size={featured ? 26 : 18} /> : null}
        <CircleAvatar size={featured ? 62 : 46} glow={entry.position === 1} uri={uri} />
      </View>
      <Text accessibilityLabel={entry.name} ellipsizeMode="tail" numberOfLines={2} style={styles.podiumName}>
        {entry.name}
      </Text>
      <Text style={[styles.podiumScore, featured && styles.podiumScoreFirst, tone === 'silver' && styles.podiumScoreSilver, tone === 'bronze' && styles.podiumScoreBronze]}>
        {formatCirclePoints(entry.score)}
        <Text style={styles.podiumPts}> PTS</Text>
      </Text>
      {showsPodiumTrophy(entry.podiums) ? (
        <View style={styles.honorStack}>
          <View style={styles.honorLine}>
            <CircleMark name="trophy" size={14} />
            <Text style={styles.podiumCount}>{entry.podiums}</Text>
          </View>
          <Text style={styles.podiumMeta}>{honorLabel(kind, entry.podiums, 'podium')}</Text>
        </View>
      ) : null}
    </View>
  );
}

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
  onKind: (kind: CirclePeriod) => void;
  onShift: (delta: number) => void;
  onScope: (scope: 'todos' | 'amigos') => void;
  onEnroll: () => void;
  onLeave: () => void;
  onRetry?: () => void;
  onBindLoadMore?: (loadMore: () => void) => void;
  plan: 'free' | 'premium';
}) {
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
  const podiumCount = (shownPodium >= 3 ? 3 : shownPodium === 2 ? 2 : 1) as 1 | 2 | 3;
  const frames = podiumCardWidths(useWindowDimensions().width, podiumCount);
  const confirmedFriends = faces.filter((face) => face.relation === 'friend').length;
  const mine = entries.find((entry) => entry.userId === userId) ?? null;
  const delta = rankDelta(previousRank ?? null, mine?.position ?? null);
  const podiumNow = mine ? onPodium(mine.position, mine.score) : false;
  useEffect(() => {
    onBindLoadMore?.(() => {
      setLimit((current) => (current < entries.length ? current + 20 : current));
    });
  });

  return (
    <View>
      <View style={styles.header}>
        <View style={styles.headerCopy}>
          <Text accessibilityRole="header" style={styles.title}>
            RANKING
          </Text>
          <Text style={styles.subtitle}>DISCIPLINA CONECTA PESSOAS</Text>
        </View>
        <View accessibilityLabel={plan === 'premium' ? 'Plano Premium' : 'Plano Gratuito'} style={styles.premium}>
          <Text style={styles.premiumLabel}>{plan === 'premium' ? 'PREMIUM' : 'GRATUITO'}</Text>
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
            <Text style={styles.historyLabel}>HISTÓRICO DE CONQUISTAS</Text>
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

          {shownPodium > 0 ? (
            <View style={styles.podiumRow}>
              {second ? (
                <Pressable accessibilityRole="button" accessibilityLabel={`Abrir perfil de ${second.name}`} onPress={() => router.push(`/perfil-publico?id=${second.userId}` as Href)} style={[styles.podiumHit, { width: frames.side }]}>
                  <PodiumCard entry={second} featured={false} kind={kind} uri={photoFor(second.userId, second.avatarPath)} />
                </Pressable>
              ) : null}
              {first ? (
                <Pressable accessibilityRole="button" accessibilityLabel={`Abrir perfil de ${first.name}`} onPress={() => router.push(`/perfil-publico?id=${first.userId}` as Href)} style={[styles.podiumHit, { width: frames.first }]}>
                  <PodiumCard entry={first} featured kind={kind} uri={photoFor(first.userId, first.avatarPath)} />
                </Pressable>
              ) : null}
              {third ? (
                <Pressable accessibilityRole="button" accessibilityLabel={`Abrir perfil de ${third.name}`} onPress={() => router.push(`/perfil-publico?id=${third.userId}` as Href)} style={[styles.podiumHit, { width: frames.side }]}>
                  <PodiumCard entry={third} featured={false} kind={kind} uri={photoFor(third.userId, third.avatarPath)} />
                </Pressable>
              ) : null}
            </View>
          ) : null}

          {mine ? (
            <View style={styles.mineCard}>
              <CircleAvatar size={48} glow={podiumNow} uri={photoFor(mine.userId, mine.avatarPath)} />
              <View style={styles.mineCopy}>
                <Text style={styles.mineEyebrow}>SUA POSIÇÃO ATUAL</Text>
                <Text style={styles.mineRank}>{`${ordinalPlace(mine.position)} LUGAR`}</Text>
                <Text style={styles.mineMeta}>{`${formatCirclePoints(mine.score)} PTS · ${scope === 'amigos' ? 'RANKING AMIGOS' : 'RANKING GERAL'}`}</Text>
                {podiumNow ? (
                  <View style={styles.podiumPill}>
                    <CircleMark name="crown" size={12} />
                    <Text style={styles.podiumPillLabel}>NO PÓDIO</Text>
                  </View>
                ) : null}
              </View>
              <DeltaBadge delta={delta} />
            </View>
          ) : null}

          {mine ? (
            <View style={styles.statusRow}>
              <View style={styles.statusPill}>
                <CircleMark name="crown" size={12} />
                <Text style={styles.statusPillLabel}>{`VOCÊ ESTÁ EM ${ordinalPlace(mine.position)}`}</Text>
              </View>
              <DeltaBadge delta={delta} />
            </View>
          ) : null}

          {entries.length === 0 && !notice && scope === 'todos' ? <Text style={styles.empty}>Nenhum participante neste período.</Text> : null}
          {entries.length === 0 && !notice && scope === 'amigos' ? <Text style={styles.empty}>{confirmedFriends === 0 ? 'Nenhum amigo confirmado neste período.' : 'Nenhum amigo neste período.'}</Text> : null}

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
                    {self ? <Text style={styles.mineLabel}>MINHA POSIÇÃO</Text> : null}
                    <View style={[styles.placeCell, styles.colPlace]}>
                      {entry.position === 1 ? <CircleMark name="crown" size={13} /> : null}
                      <Text style={[styles.place, self && styles.placeSelf]}>{ordinalPlace(entry.position)}</Text>
                    </View>
                    <Pressable accessibilityRole="button" accessibilityLabel={`Abrir perfil de ${entry.name}`} onPress={() => router.push(`/perfil-publico?id=${entry.userId}` as Href)} style={[styles.user, styles.colUser]}>
                      <CircleAvatar size={28} uri={photoFor(entry.userId, entry.avatarPath)} />
                      <Text numberOfLines={1} style={styles.userName}>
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

          {scope === 'amigos' ? (
            <View style={styles.friendsCard}>
              <Pressable accessibilityRole="button" accessibilityLabel="Adicionar amigos" onPress={() => router.push('/circulo-amigos' as Href)} style={styles.friendsHead}>
                <Text style={styles.cardTitle}>MEUS AMIGOS NO RANKING</Text>
                <View style={styles.friendsCountWrap}>
                  <Text style={styles.friendsCount}>{confirmedFriends}</Text>
                  <CircleMark name="chevron" size={16} />
                </View>
              </Pressable>
              <View style={styles.friendsBody}>
                <Pressable accessibilityRole="button" accessibilityLabel="Adicionar amigos" onPress={() => router.push('/circulo-amigos' as Href)} style={styles.addSide}>
                  <View style={styles.addFace}>
                    <CircleMark name="plus" size={16} />
                  </View>
                  <Text style={styles.addFaceCaption}>Adicionar amigos</Text>
                </Pressable>
                <View style={styles.friendsDivider} />
                <View style={styles.inviteSide}>
                  <CircleMark name="group" size={34} />
                  <Text style={styles.cardNote}>Convide amigos para competir e evoluir juntos.</Text>
                </View>
              </View>
            </View>
          ) : null}
          <Pressable accessibilityRole="button" onPress={() => router.push('/circulo-conquistas' as Href)} style={styles.historyCard}>
            <CircleMark name="trophy" size={28} />
            <View style={styles.historyCopy}>
              <Text style={styles.historyTitle}>HISTÓRICO DE CONQUISTAS</Text>
              <Text style={styles.historySub}>Veja suas vitórias, pódios e evolução no ranking.</Text>
            </View>
            <CircleMark name="chevron" size={18} />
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
  title: { color: palette.text, fontFamily: fonts.display, fontSize: 42, lineHeight: 44, letterSpacing: 2.4 },
  subtitle: { marginTop: 2, color: palette.textChampagne, fontFamily: fonts.display, fontSize: 12, letterSpacing: 1.5 },
  premium: {
    minHeight: 28,
    borderRadius: 999,
    backgroundColor: '#E6D2AE',
    paddingHorizontal: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  premiumLabel: { color: palette.ink, fontFamily: fonts.display, fontSize: 11, letterSpacing: 0.8 },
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
  infoCopy: { marginTop: 8, color: palette.muted, fontFamily: fonts.text, fontSize: 12, lineHeight: 17 },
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
    alignItems: 'center',
    justifyContent: 'center',
  },
  notice: { marginTop: 12, color: palette.muted, fontFamily: fonts.text, fontSize: 13, lineHeight: 18 },
  retry: { alignSelf: 'flex-start', minHeight: 36, justifyContent: 'center' },
  retryLabel: { color: palette.textChampagne, fontFamily: fonts.text, fontSize: 13 },
  historyLink: { marginTop: 14, minHeight: 36, justifyContent: 'center' },
  historyLabel: { color: palette.textChampagne, fontFamily: fonts.display, fontSize: 12, letterSpacing: 1 },
  historyCard: {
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
  historyCopy: { flex: 1, gap: 2 },
  historyTitle: { color: palette.textChampagne, fontFamily: fonts.display, fontSize: 13, letterSpacing: 0.8 },
  historySub: { color: palette.muted, fontFamily: fonts.text, fontSize: 12, lineHeight: 16 },
  mineCard: {
    marginTop: 16,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: palette.lineStrong,
    backgroundColor: 'rgba(10, 10, 12, 0.88)',
    paddingHorizontal: 12,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    boxShadow: '0 0 16px rgba(232, 200, 142, 0.18)',
  },
  mineCopy: { flex: 1, gap: 2 },
  mineEyebrow: { color: palette.muted, fontFamily: fonts.display, fontSize: 10, letterSpacing: 0.8 },
  mineRank: { color: palette.textChampagne, fontFamily: fonts.display, fontSize: 22, lineHeight: 26, letterSpacing: 0.6 },
  mineMeta: { color: palette.faint, fontFamily: fonts.text, fontSize: 11 },
  podiumPill: {
    marginTop: 4,
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: palette.champagne,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  podiumPillLabel: { color: palette.textChampagne, fontFamily: fonts.display, fontSize: 10, letterSpacing: 0.6 },
  statusRow: { marginTop: 10, flexDirection: 'row', flexWrap: 'wrap', gap: 8, alignItems: 'center' },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: palette.lineStrong,
    backgroundColor: 'rgba(8, 8, 10, 0.8)',
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  statusPillLabel: { color: palette.textChampagne, fontFamily: fonts.display, fontSize: 11, letterSpacing: 0.5 },
  deltaBadge: {
    borderRadius: 999,
    borderWidth: 1,
    borderColor: 'rgba(232, 200, 142, 0.35)',
    backgroundColor: 'rgba(8, 8, 10, 0.85)',
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  deltaUp: { borderColor: 'rgba(61, 220, 132, 0.55)', backgroundColor: 'rgba(61, 220, 132, 0.08)' },
  deltaDown: { borderColor: 'rgba(224, 122, 122, 0.55)', backgroundColor: 'rgba(224, 122, 122, 0.08)' },
  deltaLabel: { fontFamily: fonts.display, fontSize: 10, letterSpacing: 0.5 },
  trophyRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  trophyRowCompact: { gap: 4, flexWrap: 'wrap', justifyContent: 'center' },
  trophyChip: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  trophyValue: { fontFamily: fonts.textMedium, fontSize: 11 },
  mineLabel: { position: 'absolute', top: 2, left: 8, color: palette.champagne, fontFamily: fonts.display, fontSize: 8, letterSpacing: 0.6 },
  podiumRow: { marginTop: 18, width: '100%', flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'center', gap: 8 },
  podiumHit: { flexShrink: 0 },
  podium: {
    width: '100%',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: 'rgba(214, 181, 122, 0.34)',
    backgroundColor: 'rgba(7, 7, 9, 0.58)',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingTop: 12,
    paddingBottom: 14,
  },
  podiumSilver: { borderColor: '#C5C8CE' },
  podiumBronze: { borderColor: '#C48A5A' },
  podiumFirst: {
    borderColor: palette.champagne,
    backgroundColor: 'rgba(14, 12, 9, 0.82)',
    paddingTop: 16,
    paddingBottom: 18,
    boxShadow: '0 0 28px rgba(232, 200, 142, 0.42)',
  },
  podiumPlace: { color: palette.textChampagne, fontFamily: fonts.display, fontSize: 18, lineHeight: 20 },
  podiumPlaceFirst: { fontSize: 22 },
  podiumPlaceSilver: { color: '#C5C8CE' },
  podiumPlaceBronze: { color: '#C48A5A' },
  podiumAvatar: { alignItems: 'center', marginTop: 4, marginBottom: 6, gap: 2 },
  podiumName: {
    width: '100%',
    color: palette.text,
    fontFamily: fonts.display,
    fontSize: 13,
    lineHeight: 16,
    letterSpacing: 0.4,
    textAlign: 'center',
    textTransform: 'uppercase',
  },
  podiumScore: { marginTop: 2, color: palette.textChampagne, fontFamily: fonts.textMedium, fontSize: 16 },
  podiumScoreFirst: { fontSize: 20 },
  podiumScoreSilver: { color: '#C5C8CE' },
  podiumScoreBronze: { color: '#C48A5A' },
  podiumPts: { fontSize: 11, letterSpacing: 0.4 },
  honorStack: { marginTop: 8, alignItems: 'center', gap: 2 },
  honorLine: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  podiumCount: { color: palette.textChampagne, fontFamily: fonts.textMedium, fontSize: 13 },
  podiumMeta: { color: palette.muted, fontFamily: fonts.display, fontSize: 8, lineHeight: 10, letterSpacing: 0.3, textAlign: 'center' },
  empty: { marginTop: 22, color: palette.muted, fontFamily: fonts.text, fontSize: 14 },
  table: { marginTop: 16 },
  tableHead: { flexDirection: 'row', alignItems: 'center', paddingBottom: 8 },
  headText: { color: palette.faint, fontFamily: fonts.display, fontSize: 10, letterSpacing: 0.6 },
  tableRow: { minHeight: 52, position: 'relative', flexDirection: 'row', alignItems: 'center', borderTopWidth: 1, borderTopColor: 'rgba(214, 181, 122, 0.12)' },
  tableSelf: {
    borderWidth: 1,
    borderColor: palette.lineStrong,
    borderRadius: 14,
    backgroundColor: 'rgba(232, 200, 142, 0.05)',
    marginVertical: 4,
    paddingHorizontal: 8,
    paddingTop: 12,
    boxShadow: '0 0 14px rgba(232, 200, 142, 0.16)',
  },
  colPlace: { width: 54 },
  colUser: { flex: 1 },
  colScore: { width: 72, textAlign: 'right' },
  colHonor: { width: 52, alignItems: 'center', textAlign: 'center' },
  placeCell: { alignItems: 'center', justifyContent: 'center' },
  place: { color: palette.text, fontFamily: fonts.textMedium, fontSize: 16 },
  placeSelf: { color: palette.textChampagne },
  user: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  userName: { flex: 1, color: palette.text, fontFamily: fonts.text, fontSize: 13 },
  points: { color: palette.text, fontFamily: fonts.textMedium, fontSize: 13 },
  pointsSelf: { color: palette.textChampagne },
  honor: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 3 },
  honorValue: { color: palette.text, fontFamily: fonts.text, fontSize: 12 },
  friendsCard: { marginTop: 14, borderRadius: 16, borderWidth: 1, borderColor: palette.line, paddingHorizontal: 14, paddingVertical: 12, gap: 12 },
  friendsHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  friendsCountWrap: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  friendsCount: { color: palette.text, fontFamily: fonts.textMedium, fontSize: 20 },
  friendsBody: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  addSide: { width: 108, alignItems: 'center', gap: 6 },
  addFace: {
    width: 42,
    height: 42,
    borderRadius: 21,
    borderWidth: 1,
    borderColor: palette.champagne,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addFaceCaption: { color: palette.muted, fontFamily: fonts.text, fontSize: 11, lineHeight: 14, textAlign: 'center' },
  friendsDivider: { width: 1, alignSelf: 'stretch', backgroundColor: 'rgba(214, 181, 122, 0.2)' },
  inviteSide: { flex: 1, alignItems: 'center', gap: 6, paddingHorizontal: 4 },
  cardTitle: { flex: 1, color: palette.textChampagne, fontFamily: fonts.display, fontSize: 13, letterSpacing: 0.6 },
  cardNote: { color: palette.muted, fontFamily: fonts.text, fontSize: 12, lineHeight: 16, textAlign: 'center' },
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
