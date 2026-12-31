import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { CircleMark } from '@/components/circle-icons';
import { evo } from '@/components/evolution-palette';
import { EvoButton, EvoCard, EvoDialog, Glyph, XpBar, XpInfoCard, balanceLine, evoText, rulesHref, trajectoryHref } from '@/components/evolution-ui';
import { LevelBadge } from '@/components/level-badge';
import { ConsistencyTable, RankingTable } from '@/components/xp-tables';
import { fonts } from '@/constants/theme';
import { useEvolution, usePeriodXp, useWeeklyBonus } from '@/lib/evolution';
import { weeklyBonusCopy } from '@/lib/evolution-data';
import { periodStartKey } from '@/lib/evolution-period';
import {
  XP_RULES,
  balanceXp,
  formatNumber,
  formatXp,
  habitsXp,
  levelLabel,
  levelName,
  levelNumber,
  planProgress,
  nextConsistencyGoal,
  type PillarCount,
} from '@/lib/xp-rules';

function progressLabel(balance: number, target: number | null) {
  return target == null ? `${formatXp(balance)}, nível máximo` : `${formatXp(balance)} de ${formatXp(target)}`;
}

/** Cartão compacto da tela Hoje. Só aparece com o nível confirmado pelo servidor. */
export function HomeEvolutionCard({ wide }: { wide: boolean }) {
  const { state } = useEvolution();
  if (!state) {
    return null;
  }
  const progress = planProgress(state.balance, state.premium);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${levelLabel(state.level)}. ${progress.freeCap ? `${formatXp(state.balance)}, máximo do gratuito` : progressLabel(state.balance, progress.target)}. Abrir Minha Trajetória`}
      onPress={() => router.push(trajectoryHref)}
      style={({ pressed }) => [styles.home, wide && styles.homeWide, pressed && styles.pressed]}>
      <LevelBadge level={state.level} size={wide ? 84 : 50} glow={wide} decorative />
      <View style={styles.flex}>
        <View style={styles.line}>
          <Text style={[styles.number, wide && styles.numberWide]}>{`NÍVEL ${levelNumber(state.level)}`}</Text>
          <Glyph name="next" size={wide ? 15 : 12} />
        </View>
        <Text style={[styles.homeName, wide && styles.homeNameWide]}>{levelName(state.level).toUpperCase()}</Text>
        <XpBar percent={progress.percent} label={progressLabel(state.balance, progress.target)} />
        <Text style={[styles.homeXp, wide && styles.homeXpWide]}>{progress.freeCap ? `${formatXp(state.balance)}\nMÁXIMO DO GRATUITO` : progress.target == null ? `${formatXp(state.balance)}\nNÍVEL MÁXIMO` : balanceLine(state.balance, progress.target)}</Text>
      </View>
    </Pressable>
  );
}

export function ProfileEvolutionCard() {
  const { state } = useEvolution();
  if (!state) {
    return null;
  }
  const progress = planProgress(state.balance, state.premium);
  return (
    <View style={styles.profile}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${levelLabel(state.level)}, ${progressLabel(state.balance, progress.target)}. Abrir Minha Trajetória`}
        onPress={() => router.push(trajectoryHref)}
        style={({ pressed }) => [styles.profileTop, pressed && styles.pressed]}>
        <LevelBadge level={state.level} size={56} decorative />
        <View style={styles.flex}>
          <Text style={styles.profileName}>{levelName(state.level).toUpperCase()}</Text>
          <Text style={styles.profileXp}>{progress.freeCap ? 'Máximo do gratuito' : balanceLine(state.balance, progress.target)}</Text>
          <View style={styles.profileBar}>
            <XpBar percent={progress.percent} label={progressLabel(state.balance, progress.target)} />
          </View>
        </View>
        <Text style={styles.profileLevel}>{`Nível ${levelNumber(state.level)}`}</Text>
      </Pressable>
      <View style={styles.links}>
        <Pressable accessibilityRole="link" onPress={() => router.push(trajectoryHref)} style={styles.link}>
          <Text style={styles.linkLabel}>MINHA TRAJETÓRIA</Text>
        </Pressable>
        <View style={styles.linkRule} />
        <Pressable accessibilityRole="link" onPress={() => router.push(rulesHref)} style={styles.link}>
          <Text style={styles.linkLabel}>COMO GANHAR XP?</Text>
        </Pressable>
      </View>
    </View>
  );
}

const closing = 'Crédito ao fechar o dia, no horário de Brasília.';

/** Meu Dia: estimativa com a contagem oficial do dia. */
export function HabitsEstimateCard({ done, planned }: { done: number; planned: number }) {
  const { state } = useEvolution();
  if (!state) {
    return null;
  }
  const xp = habitsXp(done, planned);
  return (
    <XpInfoCard
      title="XP DE HÁBITOS"
      caption="Estimativa de hoje"
      expected={xp > 0 ? formatXp(xp) : undefined}
      detail={planned === 0 ? 'Nenhum hábito previsto para hoje.' : xp > 0 ? closing : `Conclua pelo menos ${XP_RULES.habits[0].minPercent}% dos hábitos para ganhar XP hoje.`}
      hint="Abre as regras de XP"
      onPress={() => router.push(rulesHref)}
    />
  );
}

const periodTitle = { dia: 'XP DO DIA', semana: 'XP DA SEMANA', mes: 'XP DO MÊS', ano: 'XP DO ANO' } as const;

export function PeriodXpCard({ period, today, done, planned, pillars }: { period: 'dia' | 'semana' | 'mes' | 'ano'; today: string; done: number; planned: number; pillars: readonly PillarCount[] }) {
  const { state } = useEvolution();
  const loaded = usePeriodXp(today ? periodStartKey(period, today) : '', today);
  if (!state) {
    return null;
  }
  const estimate = habitsXp(done, planned) + balanceXp(pillars);
  const total = loaded.value?.total ?? null;
  return (
    <EvoCard>
      <XpInfoLine title={periodTitle[period]} status={loaded.status} total={total} onRetry={loaded.retry} />
      {estimate > 0 ? (
        <View style={styles.estimate}>
          <View style={styles.flex}>
            <Text style={styles.estimateLabel}>Estimativa de hoje</Text>
            <Text style={styles.small}>{closing}</Text>
          </View>
          <Text style={styles.estimateValue}>{formatXp(estimate)}</Text>
        </View>
      ) : null}
      <EvoButton tone="outline" label="VER MINHA TRAJETÓRIA" onPress={() => router.push(trajectoryHref)} />
    </EvoCard>
  );
}

function XpInfoLine({ title, status, total, onRetry }: { title: string; status: 'loading' | 'ready' | 'error'; total: number | null; onRetry: () => void }) {
  const text =
    status === 'loading' ? 'Lendo os créditos confirmados.' : status === 'error' ? 'Os créditos não puderam ser lidos agora.' : total ? 'Créditos confirmados no período' : 'Nenhum crédito confirmado neste período ainda.';
  return (
    <View style={styles.estimateTop}>
      <View style={styles.flex}>
        <Text style={styles.cardTitle}>{title}</Text>
        <Text style={styles.small}>{text}</Text>
      </View>
      {total ? <Text style={styles.confirmed}>{`+${formatXp(total)}`}</Text> : null}
      {status === 'error' ? (
        <Pressable accessibilityRole="button" onPress={onRetry} style={styles.retry}>
          <Text style={styles.linkLabel}>TENTAR DE NOVO</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

export function BalanceXpCard({ period, today }: { period: 'semana' | 'mes' | 'ano'; today: string }) {
  const { state } = useEvolution();
  const [open, setOpen] = useState(false);
  const loaded = usePeriodXp(today ? periodStartKey(period, today) : '', today);
  if (!state) {
    return null;
  }
  const xp = loaded.value?.categories.daily_balance ?? 0;
  const [meta, full] = XP_RULES.balance;
  const caption = loaded.status === 'loading' ? 'Lendo os créditos confirmados.' : loaded.status === 'error' ? 'Os créditos não puderam ser lidos agora.' : xp > 0 ? 'Créditos confirmados no período' : 'Nenhum crédito confirmado neste período ainda.';
  return (
    <>
      <XpInfoCard title="XP DE EQUILÍBRIO" caption={caption} gain={xp} hint="Explica o bônus de equilíbrio" onPress={() => setOpen(true)} />
      {open ? (
        <EvoDialog title="XP DE EQUILÍBRIO" onClose={() => setOpen(false)}>
          <Text style={evoText.body}>
            {`Alcance pelo menos ${meta.minPercent}% nos três pilares no mesmo dia para ganhar ${formatXp(meta.xp)}. Complete os três pilares em ${full.minPercent}% para ganhar ${formatXp(full.xp)}.`}
          </Text>
        </EvoDialog>
      ) : null}
    </>
  );
}

const dayCount = (value: number) => `${formatNumber(value)} ${value === 1 ? 'dia' : 'dias'}`;

export function ConsistencyXpCard() {
  const { state } = useEvolution();
  const [open, setOpen] = useState(false);
  if (!state) {
    return null;
  }
  const days = state.streakDays;
  const goal = nextConsistencyGoal(days);
  const left = goal ? goal.days - days : 0;
  return (
    <>
      <XpInfoCard
        title="CONSTÂNCIA DE HÁBITOS"
        caption={days > 0 ? `${dayCount(days)} ${days === 1 ? 'confirmado' : 'seguidos confirmados'}` : 'Nenhum dia confirmado na sequência atual'}
        expected={goal ? formatXp(goal.xp) : undefined}
        percent={goal ? (days * 100) / goal.days : 100}
        detail={goal ? `Próximo bônus aos ${dayCount(goal.days)}. ${left === 1 ? 'Falta 1 dia' : `Faltam ${dayCount(left)}`}. O resultado de hoje ainda pode mudar.` : 'Você passou por todos os marcos desta sequência.'}
        hint="Abre a tabela de marcos"
        onPress={() => setOpen(true)}
      />
      {open ? (
        <EvoDialog title="BÔNUS DE CONSTÂNCIA" onClose={() => setOpen(false)}>
          <Text style={evoText.body}>Conte os dias seguidos com pelo menos 70% dos hábitos. Cada marco é pago uma vez por sequência.</Text>
          <ConsistencyTable />
          <Text style={evoText.body}>Se uma sequência de hábitos terminar, você mantém todos os pontos que já conquistou.</Text>
        </EvoDialog>
      ) : null}
    </>
  );
}

export function WeeklyBonusRow({ week, scope, revision }: { week: string; scope: 'todos' | 'amigos'; revision: string }) {
  const { state } = useEvolution();
  const [open, setOpen] = useState(false);
  const loaded = useWeeklyBonus(scope === 'todos' ? week : null, revision);
  if (!state) {
    return null;
  }
  const friends = scope === 'amigos';
  const bonus = loaded.value;
  if (!friends && !bonus) {
    return null;
  }
  const copy = !friends && bonus
    ? weeklyBonusCopy(bonus, week)
    : { title: 'BÔNUS SÓ NO RANKING GERAL', detail: 'O ranking entre amigos não rende XP.', value: 'Ver regras' };
  return (
    <>
      <Pressable accessibilityRole="button" accessibilityHint="Abre a tabela de bônus" onPress={() => setOpen(true)} style={({ pressed }) => [styles.bonus, pressed && styles.pressed]}>
        <CircleMark name="trophy" size={20} color={evo.gold} />
        <View style={styles.flex}>
          <Text style={styles.cardTitle}>{copy.title}</Text>
          <Text style={styles.small}>{copy.detail}</Text>
        </View>
        <Text style={[styles.bonusValue, bonus?.confirmed && bonus.xp ? styles.green : null]}>{copy.value}</Text>
        <Glyph name="next" size={14} />
      </Pressable>
      {open ? (
        <EvoDialog title="BÔNUS DO CÍRCULO" onClose={() => setOpen(false)}>
          <Text style={evoText.body}>
            {friends
              ? 'Somente o resultado final do ranking geral da semana rende XP. O ranking entre amigos, o mensal e o anual não rendem.'
              : bonus?.ineligible
              ? `${copy.detail} Vale somente o resultado final do ranking geral de cada semana.`
              : 'Vale somente o resultado final do ranking geral da semana. Até o fechamento, o bônus é provisório e pode mudar.'}
          </Text>
          <RankingTable />
          <Text style={evoText.body}>Vale apenas o maior bônus. Os pontos de experiência são independentes da pontuação utilizada no ranking.</Text>
        </EvoDialog>
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  pressed: { opacity: 0.8 },
  green: { color: evo.green },
  home: {
    minHeight: 70,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: evo.line,
    backgroundColor: 'rgba(11, 11, 13, 0.86)',
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  homeWide: { minHeight: 118, gap: 16, borderRadius: 18, paddingHorizontal: 16, paddingVertical: 14 },
  line: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  number: { color: evo.gold, fontFamily: fonts.display, fontSize: 11, lineHeight: 14, letterSpacing: 1.2 },
  numberWide: { fontSize: 13, lineHeight: 17 },
  homeName: { marginBottom: 5, color: evo.text, fontFamily: fonts.display, fontSize: 17, lineHeight: 21, letterSpacing: 0.4 },
  homeNameWide: { marginBottom: 8, fontSize: 24, lineHeight: 29 },
  homeXp: { marginTop: 4, color: evo.muted, fontFamily: fonts.display, fontSize: 12, lineHeight: 15 },
  homeXpWide: { marginTop: 7, fontSize: 14, lineHeight: 18 },
  profile: { borderRadius: 16, borderWidth: 1, borderColor: evo.line, backgroundColor: evo.card, overflow: 'hidden' },
  profileTop: { flexDirection: 'row', alignItems: 'center', gap: 14, padding: 14 },
  profileName: { color: evo.text, fontFamily: fonts.display, fontSize: 18, lineHeight: 23, letterSpacing: 0.5 },
  profileXp: { color: evo.muted, fontFamily: fonts.text, fontSize: 13, lineHeight: 18 },
  profileBar: { marginTop: 7 },
  profileLevel: { color: evo.gold, fontFamily: fonts.display, fontSize: 16 },
  links: { flexDirection: 'row', borderTopWidth: 1, borderTopColor: evo.lineSoft },
  link: { flex: 1, minHeight: 46, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6 },
  linkRule: { width: 1, backgroundColor: evo.lineSoft },
  linkLabel: { color: evo.gold, fontFamily: fonts.display, fontSize: 13, letterSpacing: 0.7, textAlign: 'center' },
  cardTitle: { color: evo.gold, fontFamily: fonts.display, fontSize: 14, letterSpacing: 0.8 },
  small: { marginTop: 2, color: evo.muted, fontFamily: fonts.text, fontSize: 13, lineHeight: 18 },
  estimateTop: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  estimate: { flexDirection: 'row', alignItems: 'center', gap: 12, borderTopWidth: 1, borderTopColor: evo.lineSoft, paddingTop: 12 },
  estimateLabel: { color: evo.text, fontFamily: fonts.text, fontSize: 14 },
  estimateValue: { color: evo.gold, fontFamily: fonts.display, fontSize: 18 },
  confirmed: { color: evo.green, fontFamily: fonts.display, fontSize: 20 },
  retry: { minHeight: 44, justifyContent: 'center' },
  bonus: {
    marginTop: 4,
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 6,
  },
  bonusValue: { color: evo.gold, fontFamily: fonts.display, fontSize: 15 },
});
