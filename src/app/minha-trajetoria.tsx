import { router } from 'expo-router';
import { useEffect, useState, useSyncExternalStore } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { AppScreen } from '@/components/app-screen';
import { evo } from '@/components/evolution-palette';
import {
  EvoButton,
  EvoCard,
  EvoDialog,
  EvoHeader,
  EvoTitle,
  EvolutionUnavailable,
  XpBar,
  XpGain,
  evoText,
  goBack,
  levelsHref,
  rulesHref,
} from '@/components/evolution-ui';
import { LevelBadge } from '@/components/level-badge';
import { LevelChart } from '@/components/level-chart';
import { ProfilePlanet } from '@/components/profile-planet';
import { fonts } from '@/constants/theme';
import { HISTORY_PAGE, creditIsNew, loadEvolutionHistory, markCreditAnimated, refreshEvolution, useEvolution } from '@/lib/evolution';
import {
  creditDetail,
  creditTitle,
  fullDate,
  relativeDate,
  storyItems,
  type EvolutionState,
  type LevelRecord,
  type XpEvent,
} from '@/lib/evolution-data';
import { getProfileSnapshot, subscribeProfile } from '@/lib/profile';
import { useRequireSession } from '@/lib/require-session';
import { visibleTrajectoryLevels } from '@/components/levels-board';
import { formatXp, levelLabel, levelName, levelNumber, levelRequirement, planProgress } from '@/lib/xp-rules';

export default function TrajectoryScreen() {
  const signedIn = useRequireSession();
  const profile = useSyncExternalStore(subscribeProfile, getProfileSnapshot, getProfileSnapshot);
  const { status, state } = useEvolution();
  if (!signedIn) {
    return <View style={styles.blank} />;
  }
  return (
    <AppScreen backgroundColor={evo.page} backdrop={<ProfilePlanet placement="low" />}>
      <EvoHeader journey={profile.journey} pill={state?.premium ? 'PREMIUM' : undefined} onBack={goBack} />
      <EvoTitle title="MINHA TRAJETÓRIA" subtitle={'Meu desempenho mostra meu momento.\nMeu nível conta minha história.'} />
      {state ? <Trajectory state={state} /> : status === 'loading' ? <Text style={[evoText.body, styles.loading]}>Lendo sua trajetória.</Text> : <EvolutionUnavailable onRetry={() => void refreshEvolution()} />}
      <View style={styles.actions}>
        <EvoButton tone="outline" label="VER TODOS OS NÍVEIS" onPress={() => router.push(levelsHref)} />
        <EvoButton tone="outline" label="COMO GANHAR XP?" onPress={() => router.push(rulesHref)} />
      </View>
    </AppScreen>
  );
}

function LastGain({ id, xp }: { id: number; xp: number }) {
  const [fresh] = useState(() => creditIsNew(id));
  useEffect(() => markCreditAnimated(id), [id]);
  return <XpGain xp={xp} size={18} animated={fresh} />;
}

function Trajectory({ state }: { state: EvolutionState }) {
  const [selected, setSelected] = useState<LevelRecord | null>(null);
  const progress = planProgress(state.balance, state.premium);
  const shownLevels = visibleTrajectoryLevels(state);
  return (
    <>
      <EvoCard>
        <View style={styles.hero}>
          <LevelBadge level={state.level} size={92} glow decorative />
          <View style={styles.flex}>
            <Text style={styles.number}>{`NÍVEL ${levelNumber(state.level)}`}</Text>
            <Text accessibilityLabel={levelLabel(state.level)} style={styles.name}>
              {levelName(state.level).toUpperCase()}
            </Text>
            <Text style={styles.balance}>{formatXp(state.balance)}</Text>
          </View>
        </View>
        <XpBar thick percent={progress.percent} label="Progresso até o próximo nível" />
        {progress.freeCap ? (
          <View style={styles.next}>
            <Text style={styles.nextText}>O plano gratuito chega até o Bronze. Seu XP continua guardado.</Text>
            <Text style={styles.nextName}>MÁXIMO DO GRATUITO</Text>
          </View>
        ) : progress.next && progress.target != null ? (
          <View style={styles.next}>
            <Text style={styles.nextText}>{`Faltam ${formatXp(progress.remaining)} para o próximo nível.`}</Text>
            <Text style={styles.nextName}>{`${levelName(progress.next)} · ${formatXp(progress.target)}`}</Text>
          </View>
        ) : (
          <Text style={styles.nextName}>NÍVEL MÁXIMO</Text>
        )}
        {progress.freeCap ? <EvoButton tone="outline" label="CONHECER PREMIUM" onPress={() => router.push('/premium')} /> : null}
        {state.lastCredit ? (
          <View style={styles.last}>
            <View style={styles.flex}>
              <Text style={styles.lastLabel}>Último crédito confirmado</Text>
              <Text style={styles.lastOrigin}>{`${relativeDate(state.lastCredit.referenceDate, state.today)} · ${creditTitle(state.lastCredit.category, state.lastCredit.metadata.days)}`}</Text>
            </View>
            <LastGain key={state.lastCredit.id} id={state.lastCredit.id} xp={state.lastCredit.xp} />
          </View>
        ) : null}
      </EvoCard>
      <EvoCard>
        <View style={styles.cardHead}>
          <Text style={[evoText.section, styles.flex]}>NÍVEL MAIS ALTO ALCANÇADO</Text>
          <View style={styles.pill}>
            <Text style={styles.pillLabel}>{levelName(state.level)}</Text>
          </View>
        </View>
        <LevelChart levels={shownLevels} today={state.today} onSelect={setSelected} />
        <Text style={styles.caption}>Cada degrau marca o dia em que você subiu de nível.</Text>
      </EvoCard>
      <Story state={state} />
      {selected ? (
        <EvoDialog onClose={() => setSelected(null)}>
          <View style={styles.detail}>
            <LevelBadge level={selected.level} size={150} glow caption="column" decorative />
            <Text style={evoText.body}>{`Alcançado em ${fullDate(selected.reachedOn)}`}</Text>
            <Text style={evoText.body}>{`Saldo no dia: ${formatXp(selected.balance)}`}</Text>
            <Text style={evoText.body}>{`Requisito do nível: ${formatXp(levelRequirement(selected.level))}`}</Text>
          </View>
        </EvoDialog>
      ) : null}
    </>
  );
}

/** O extrato só é lido quando o Premium abre. Os níveis e o último crédito já vêm no estado. */
function Story({ state }: { state: EvolutionState }) {
  const [events, setEvents] = useState<XpEvent[] | null>(null);
  const [more, setMore] = useState(true);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const latest = state.lastCredit ? [state.lastCredit] : [];
  const items = storyItems(visibleTrajectoryLevels(state), [...latest, ...(events ?? [])]);
  async function load() {
    setBusy(true);
    setNotice('');
    const last = events?.[events.length - 1];
    const page = await loadEvolutionHistory(last ? last.id : null);
    setBusy(false);
    if (!page) {
      setNotice('O extrato não pôde ser lido agora.');
      return;
    }
    setEvents([...(events ?? []), ...page]);
    setMore(page.length === HISTORY_PAGE);
  }
  return (
    <EvoCard style={styles.story}>
      <Text style={[evoText.section, styles.storyTitle]}>MINHA HISTÓRIA</Text>
      {items.map((item) =>
        item.kind === 'credit' ? (
          <View key={item.key} style={styles.row}>
            <View style={styles.flex}>
              <Text style={styles.rowText}>{`${relativeDate(item.date, state.today)} · ${creditTitle(item.event.category, item.event.metadata.days)}`}</Text>
              {events && creditDetail(item.event) ? <Text style={styles.rowDetail}>{creditDetail(item.event)}</Text> : null}
            </View>
            <XpGain xp={item.event.xp} size={16} />
          </View>
        ) : (
          <View key={item.key} style={styles.row}>
            <Text style={[styles.rowText, styles.flex]}>{`${relativeDate(item.date, state.today)} · Nível ${levelNumber(item.record.level)}`}</Text>
            <Text style={styles.rowLevel}>{levelName(item.record.level)}</Text>
          </View>
        ),
      )}
      {notice ? <Text style={evoText.body}>{notice}</Text> : null}
      {state.premium && more ? (
        <Pressable accessibilityRole="button" disabled={busy} onPress={() => void load()} style={styles.expand}>
          <Text style={styles.expandLabel}>{busy ? 'LENDO O EXTRATO' : events ? 'VER MAIS CRÉDITOS' : 'VER EXTRATO DETALHADO'}</Text>
        </Pressable>
      ) : null}
    </EvoCard>
  );
}

const styles = StyleSheet.create({
  blank: { flex: 1, backgroundColor: evo.page },
  flex: { flex: 1, minWidth: 0 },
  loading: { marginTop: 24 },
  hero: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  number: { color: evo.gold, fontFamily: fonts.display, fontSize: 13, letterSpacing: 1.3 },
  name: { color: evo.text, fontFamily: fonts.display, fontSize: 28, lineHeight: 34, letterSpacing: 0.5 },
  balance: { color: evo.gold, fontFamily: fonts.display, fontSize: 20, lineHeight: 26 },
  next: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', columnGap: 12, rowGap: 2 },
  nextText: { color: evo.muted, fontFamily: fonts.text, fontSize: 13, lineHeight: 19 },
  nextName: { color: evo.gold, fontFamily: fonts.display, fontSize: 14, lineHeight: 19 },
  last: { flexDirection: 'row', alignItems: 'center', gap: 12, borderTopWidth: 1, borderTopColor: evo.lineSoft, paddingTop: 12 },
  lastLabel: { color: evo.muted, fontFamily: fonts.text, fontSize: 12, lineHeight: 17 },
  lastOrigin: { color: evo.text, fontFamily: fonts.text, fontSize: 14, lineHeight: 20 },
  cardHead: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  pill: { borderRadius: 999, borderWidth: 1, borderColor: evo.line, paddingHorizontal: 10, paddingVertical: 4 },
  pillLabel: { color: evo.gold, fontFamily: fonts.display, fontSize: 13 },
  caption: { color: evo.muted, fontFamily: fonts.text, fontSize: 13, lineHeight: 19 },
  story: { gap: 0 },
  storyTitle: { marginBottom: 4 },
  row: { minHeight: 46, flexDirection: 'row', alignItems: 'center', gap: 12, borderBottomWidth: 1, borderBottomColor: evo.lineSoft, paddingVertical: 10 },
  rowText: { color: evo.text, fontFamily: fonts.text, fontSize: 14, lineHeight: 20 },
  rowDetail: { color: evo.muted, fontFamily: fonts.text, fontSize: 12, lineHeight: 17 },
  rowLevel: { color: evo.gold, fontFamily: fonts.display, fontSize: 16 },
  expand: { minHeight: 48, alignItems: 'center', justifyContent: 'center' },
  expandLabel: { color: evo.gold, fontFamily: fonts.display, fontSize: 14, letterSpacing: 0.8 },
  detail: { alignItems: 'center', gap: 6, paddingBottom: 8 },
  actions: { marginTop: 16, gap: 12 },
});
