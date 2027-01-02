import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Animated, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';

import { evo } from '@/components/evolution-palette';
import { EvoButton, XpGain, evoText } from '@/components/evolution-ui';
import { useReducedMotion } from '@/components/motion';
import { ZenithPath } from '@/components/zenith-path';
import { fonts } from '@/constants/theme';
import { levelArt } from '@/lib/evolution-assets';
import { HISTORY_PAGE, loadEvolutionHistory } from '@/lib/evolution';
import {
  creditDetail,
  creditTitle,
  relativeDate,
  storyItems,
  type EvolutionState,
  type XpEvent,
} from '@/lib/evolution-data';
import { openPremiumScreen } from '@/lib/premium-nav';
import {
  percentCopy,
  remainingCopy,
  trajectoryCardProgress,
} from '@/lib/trajectory-visual';
import { formatXp, levelName, levelNumber, type LevelId } from '@/lib/xp-rules';

export function TrajectoryView({ state, historyEnabled }: { state: EvolutionState; historyEnabled: boolean }) {
  const [selected, setSelected] = useState<LevelId>(state.level);
  const reduced = useReducedMotion();
  const [enter] = useState(() => new Animated.Value(0));
  const [bar] = useState(() => new Animated.Value(0));
  const progress = trajectoryCardProgress(state.balance, state.premium);
  const compact = useWindowDimensions().width < 360;

  useEffect(() => {
    if (reduced) {
      enter.setValue(1);
      bar.setValue(1);
      return;
    }
    const fade = Animated.timing(enter, { toValue: 1, duration: 420, useNativeDriver: false });
    const fill = Animated.timing(bar, { toValue: 1, duration: 520, useNativeDriver: false });
    fade.start();
    fill.start();
    return () => {
      fade.stop();
      fill.stop();
    };
  }, [bar, enter, reduced]);

  return (
    <Animated.View style={{ opacity: enter, transform: [{ translateY: enter.interpolate({ inputRange: [0, 1], outputRange: [8, 0] }) }] }}>
      <View style={styles.header}>
        <Text accessibilityRole="header" style={[styles.title, compact && styles.titleCompact]}>
          MINHA TRAJETÓRIA
        </Text>
        <Text style={styles.counter}>{`${levelNumber(state.level)} / 10`}</Text>
      </View>

      <View style={styles.levelCard}>
        <View style={styles.hero}>
          <View style={styles.heroBadge}>
            <View style={styles.heroGlow} />
            <Image source={levelArt[state.level]} contentFit="contain" style={styles.heroArt} />
          </View>
          <View style={styles.heroCopy}>
            <Text style={styles.kicker}>{`NÍVEL ${levelNumber(state.level)}`}</Text>
            <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.72} style={[styles.levelName, compact && styles.levelNameCompact]}>
              {levelName(state.level).toUpperCase()}
            </Text>
          </View>
          <Text style={[styles.xp, compact && styles.xpCompact]}>{formatXp(state.balance)}</Text>
        </View>
        <View style={styles.track}>
          <Animated.View
            style={[
              styles.trackFill,
              {
                width: bar.interpolate({
                  inputRange: [0, 1],
                  outputRange: ['0%', `${Math.max(0, Math.min(100, progress.percent))}%`],
                }),
              },
            ]}
          />
        </View>
        <View style={styles.progressMeta}>
          <Text style={styles.remain}>{remainingCopy(progress)}</Text>
          <Text style={styles.percent}>{percentCopy(progress)}</Text>
        </View>
      </View>

      <View style={styles.pathCard}>
        <View style={styles.pathHead}>
          <Text style={styles.pathTitle}>CAMINHO ATÉ O ZÊNITE</Text>
          <View accessibilityRole="text" accessibilityLabel={state.premium ? 'Plano Premium' : 'Plano gratuito'} style={[styles.plan, state.premium && styles.planPremium]}>
            <Text style={[styles.planLabel, state.premium && styles.planLabelPremium]}>{state.premium ? 'PREMIUM' : 'GRATUITO'}</Text>
          </View>
        </View>
        <ZenithPath
          balance={state.balance}
          premium={state.premium}
          current={state.level}
          selected={selected}
          onSelect={setSelected}
          onPremium={() => openPremiumScreen('/minha-trajetoria')}
        />
      </View>

      <Story state={state} historyEnabled={historyEnabled} />

      <View style={styles.actions}>
        <EvoButton
          tone="outline"
          label={state.premium ? 'VER TODOS OS NÍVEIS' : 'MEUS NÍVEIS'}
          onPress={() => router.push('/niveis')}
          style={styles.action}
        />
        <EvoButton tone="outline" label="COMO GANHAR XP?" onPress={() => router.push('/como-ganhar-xp')} style={styles.action} />
      </View>
    </Animated.View>
  );
}

function Story({ state, historyEnabled }: { state: EvolutionState; historyEnabled: boolean }) {
  const [events, setEvents] = useState<XpEvent[] | null>(null);
  const [more, setMore] = useState(true);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const latest = state.lastCredit ? [state.lastCredit] : [];
  const visibleLevels = state.premium ? state.levels : state.levels.filter((item) => item.level <= 2);
  const items = storyItems(visibleLevels, [...latest, ...(events ?? [])]);
  const stamp = items[0] ? relativeDate(items[0].date, state.today) : '';

  async function load() {
    if (!historyEnabled) {
      return;
    }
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
    <View style={styles.story}>
      <View style={styles.storyHead}>
        <Text style={styles.storyTitle}>MINHA HISTÓRIA</Text>
        {stamp ? <Text style={styles.storyStamp}>{stamp.toUpperCase()}</Text> : null}
      </View>
      {items.length === 0 ? <Text style={styles.empty}>Sua história aparece aqui quando houver créditos ou níveis registrados.</Text> : null}
      {items.map((item) =>
        item.kind === 'credit' ? (
          <View key={item.key} style={styles.storyCard}>
            <View style={styles.check}>
              <Text style={styles.checkMark}>✓</Text>
            </View>
            <View style={styles.flex}>
              <Text style={styles.storyName}>{creditTitle(item.event.category, item.event.metadata.days)}</Text>
              {creditDetail(item.event) ? <Text style={styles.storyDetail}>{creditDetail(item.event)}</Text> : <Text style={styles.storyDetail}>{relativeDate(item.date, state.today)}</Text>}
            </View>
            <XpGain xp={item.event.xp} size={16} />
          </View>
        ) : (
          <View key={item.key} style={styles.storyCard}>
            <Image source={levelArt[item.record.level]} contentFit="contain" style={styles.storyArt} />
            <View style={styles.flex}>
              <Text style={styles.storyName}>Nível alcançado</Text>
              <Text style={styles.storyDetail}>{`Nível ${levelNumber(item.record.level)}`}</Text>
            </View>
            <Text style={styles.storyLevel}>{levelName(item.record.level)}</Text>
          </View>
        ),
      )}
      {notice ? <Text style={evoText.body}>{notice}</Text> : null}
      {historyEnabled && state.premium && more ? (
        <Pressable accessibilityRole="button" disabled={busy} onPress={() => void load()} style={styles.expand}>
          <Text style={styles.expandLabel}>{busy ? 'LENDO O EXTRATO' : events ? 'VER MAIS CRÉDITOS' : 'VER EXTRATO DETALHADO'}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  header: { minHeight: 44, flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', gap: 12 },
  title: { flex: 1, color: evo.text, fontFamily: fonts.display, fontSize: 28, lineHeight: 32, letterSpacing: 0.6 },
  titleCompact: { fontSize: 22, lineHeight: 26 },
  counter: { color: evo.gold, fontFamily: fonts.display, fontSize: 14, letterSpacing: 1, paddingBottom: 4 },
  levelCard: {
    marginTop: 14,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: 'rgba(214, 176, 106, 0.55)',
    backgroundColor: 'rgba(12, 10, 8, 0.92)',
    paddingHorizontal: 14,
    paddingVertical: 14,
    gap: 12,
  },
  hero: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  heroBadge: { width: 72, height: 72, alignItems: 'center', justifyContent: 'center' },
  heroGlow: {
    position: 'absolute',
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: 'rgba(232, 196, 120, 0.12)',
    boxShadow: '0 0 18px rgba(232, 196, 120, 0.28)',
  },
  heroArt: { width: 72, height: 72 },
  heroCopy: { flex: 1, minWidth: 0 },
  kicker: { color: 'rgba(235, 209, 163, 0.72)', fontFamily: fonts.display, fontSize: 12, letterSpacing: 1.2 },
  levelName: { color: evo.text, fontFamily: fonts.displayBold, fontSize: 26, lineHeight: 30, letterSpacing: 0.4 },
  levelNameCompact: { fontSize: 20, lineHeight: 24 },
  xp: { color: evo.green, fontFamily: fonts.display, fontSize: 20, letterSpacing: 0.3 },
  xpCompact: { fontSize: 16 },
  track: { height: 4, borderRadius: 99, backgroundColor: 'rgba(235, 209, 163, 0.16)', overflow: 'hidden', justifyContent: 'center' },
  trackFill: { height: '100%', borderRadius: 99, backgroundColor: '#E8C478' },
  progressMeta: { flexDirection: 'row', justifyContent: 'space-between', gap: 10 },
  remain: { flex: 1, color: evo.muted, fontFamily: fonts.text, fontSize: 12, lineHeight: 16 },
  percent: { color: evo.gold, fontFamily: fonts.display, fontSize: 13 },
  pathCard: {
    marginTop: 14,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: 'rgba(214, 176, 106, 0.4)',
    backgroundColor: 'rgba(8, 8, 10, 0.94)',
    paddingHorizontal: 12,
    paddingTop: 12,
    paddingBottom: 10,
    overflow: 'visible',
    width: '100%',
  },
  pathHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 6 },
  pathTitle: { flex: 1, color: evo.gold, fontFamily: fonts.display, fontSize: 14, letterSpacing: 1 },
  plan: { borderRadius: 999, borderWidth: 1, borderColor: 'rgba(186, 183, 178, 0.45)', paddingHorizontal: 10, paddingVertical: 4 },
  planPremium: { borderColor: 'rgba(232, 196, 120, 0.8)' },
  planLabel: { color: evo.muted, fontFamily: fonts.display, fontSize: 11, letterSpacing: 0.8 },
  planLabelPremium: { color: evo.gold },
  story: { marginTop: 18, gap: 8 },
  storyHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  storyTitle: { color: evo.text, fontFamily: fonts.display, fontSize: 16, letterSpacing: 0.8 },
  storyStamp: { color: evo.muted, fontFamily: fonts.display, fontSize: 12, letterSpacing: 0.8 },
  empty: { color: evo.muted, fontFamily: fonts.text, fontSize: 13, lineHeight: 19, paddingVertical: 8 },
  storyCard: {
    minHeight: 62,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: evo.lineSoft,
    backgroundColor: 'rgba(11, 11, 13, 0.88)',
    paddingHorizontal: 12,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  check: { width: 28, height: 28, borderRadius: 14, backgroundColor: 'rgba(102, 239, 170, 0.16)', alignItems: 'center', justifyContent: 'center' },
  checkMark: { color: evo.green, fontSize: 14, lineHeight: 16 },
  storyArt: { width: 28, height: 28 },
  storyName: { color: evo.text, fontFamily: fonts.textMedium, fontSize: 14, lineHeight: 18 },
  storyDetail: { color: evo.muted, fontFamily: fonts.text, fontSize: 12, lineHeight: 16 },
  storyLevel: { color: '#F0D7A2', fontFamily: fonts.display, fontSize: 16 },
  expand: { minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  expandLabel: { color: evo.gold, fontFamily: fonts.display, fontSize: 13, letterSpacing: 0.8 },
  actions: { marginTop: 16, flexDirection: 'row', gap: 10 },
  action: { flex: 1, paddingHorizontal: 8 },
});
