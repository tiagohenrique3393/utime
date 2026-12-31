import { useState, useSyncExternalStore } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { evo } from '@/components/evolution-palette';
import { DataRow, EvoButton, EvoCard, EvoTitle, EvolutionUnavailable, Glyph, XpGain, evoText } from '@/components/evolution-ui';
import { ContractSignature, FlipSeal, SealImage, pillarTitle } from '@/components/seal-view';
import { fonts } from '@/constants/theme';
import type { ActiveChallenge } from '@/lib/desafios-api';
import { getHeldContract, subscribeEvolution, useEvolution, useSeals } from '@/lib/evolution';
import { fullDate, sealTotals, type SealRecord } from '@/lib/evolution-data';
import { contractXp, formatGain, formatNumber, formatXp, isSealDays, sealDays, sealName, sealTitle, type SealDays } from '@/lib/xp-rules';

function Trophy({ size = 24 }: { size?: number }) {
  return (
    <View aria-hidden>
      <Svg width={size} height={size} viewBox="0 0 24 24">
        <Path
          d="M8 4h8v5a4 4 0 0 1-8 0V4ZM8 6H5.5A2.5 2.5 0 0 0 8 9.5M16 6h2.5A2.5 2.5 0 0 1 16 9.5M12 13v3M9 20h6"
          fill="none"
          stroke={evo.gold}
          strokeWidth={1.5}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </Svg>
    </View>
  );
}

/** Selo do contrato aberto. Só vira verde quando o servidor já gravou selo e XP. */
export function ContractSealCards({ contract, onSeal, onCollection }: { contract: ActiveChallenge; onSeal: (seal: SealRecord) => void; onCollection: () => void }) {
  const { state } = useEvolution();
  const seals = useSeals();
  const held = useSyncExternalStore(subscribeEvolution, getHeldContract, getHeldContract);
  if (!state) {
    return null;
  }
  const days = isSealDays(contract.durationDays) ? contract.durationDays : null;
  const won = seals.value?.find((seal) => seal.contractId === contract.id) ?? null;
  const favourite = state.sealCounts ? sealDays.filter((item) => (state.sealCounts?.[item] ?? 0) > 0).sort((a, b) => (state.sealCounts?.[b] ?? 0) - (state.sealCounts?.[a] ?? 0))[0] : undefined;
  return (
    <>
      {days ? (
        <Pressable
          accessibilityRole="button"
          accessibilityHint={won ? 'Abre o seu selo' : 'Abre a coleção de selos'}
          onPress={() => (won ? onSeal(won) : onCollection())}
          style={({ pressed }) => [styles.link, pressed && styles.pressed]}>
          <SealImage days={days} size={56} />
          <View style={styles.flex}>
            <Text style={styles.linkTitle}>{won ? 'CONTRATO CUMPRIDO' : 'SELO DO CONTRATO'}</Text>
            <Text style={styles.linkText}>{won ? `${sealName(days)} ×${state.sealCounts?.[days] ?? 1} · Ver meu selo` : `${sealTitle(days)} · Cumpra o contrato até o fim`}</Text>
          </View>
          {won ? <XpGain xp={won.xp} size={17} animated={held === contract.id} /> : <Text style={styles.expected}>{`${formatXp(contractXp(days))}\nprevistos`}</Text>}
          <Glyph name="next" />
        </Pressable>
      ) : null}
      <Pressable accessibilityRole="button" onPress={onCollection} style={({ pressed }) => [styles.link, pressed && styles.pressed]}>
        <Trophy size={30} />
        <View style={styles.flex}>
          <Text style={styles.linkTitle}>CONTRATOS CONCLUÍDOS</Text>
          <Text style={styles.linkText}>Ver minha coleção</Text>
        </View>
        {favourite ? <Text style={styles.count}>{`${sealName(favourite)} ×${state.sealCounts?.[favourite]}`}</Text> : null}
        <Glyph name="next" />
      </Pressable>
    </>
  );
}

/** Miniatura e XP recebido numa linha do histórico existente. */
export function HistorySealMark({ contractId }: { contractId: string }) {
  const seals = useSeals();
  const seal = seals.value?.find((item) => item.contractId === contractId);
  if (!seal) {
    return null;
  }
  return (
    <View style={styles.mark}>
      <SealImage days={seal.days} size={30} />
      {seal.historical ? null : <XpGain xp={seal.xp} size={14} />}
    </View>
  );
}

export function MySealsCard({ onCollection }: { onCollection: () => void }) {
  const { state } = useEvolution();
  const counts = state?.sealCounts;
  if (!counts) {
    return null;
  }
  return (
    <Pressable accessibilityRole="button" accessibilityHint="Abre a coleção de selos" onPress={onCollection} style={({ pressed }) => [styles.mine, pressed && styles.pressed]}>
      <View style={styles.mineHead}>
        <Trophy size={20} />
        <Text style={[styles.linkTitle, styles.flex]}>MEUS SELOS</Text>
        <View style={styles.pill}>
          <Text style={styles.pillLabel}>Ver coleção</Text>
          <Glyph name="next" size={11} />
        </View>
      </View>
      <View style={styles.mineRow}>
        {sealDays.map((days) => (
          <View key={days} style={styles.mineItem}>
            <SealImage days={days} size={52} dimmed={counts[days] === 0} />
            <Text style={styles.count}>{`×${counts[days]}`}</Text>
            <Text style={styles.mineDays}>{`${days} dias`}</Text>
          </View>
        ))}
      </View>
    </Pressable>
  );
}

export function SealCollection({ onType, onHistory }: { onType: (days: SealDays) => void; onHistory: () => void }) {
  const seals = useSeals();
  if (seals.status !== 'ready' || !seals.value) {
    return (
      <>
        <EvoTitle title="CONTRATOS CONCLUÍDOS" />
        {seals.status === 'loading' ? <Text style={[evoText.body, styles.loading]}>Lendo sua coleção.</Text> : <EvolutionUnavailable onRetry={seals.retry} />}
      </>
    );
  }
  const totals = sealTotals(seals.value);
  const xp = totals.reduce((sum, item) => sum + item.xp, 0);
  const amount = seals.value.length;
  return (
    <>
      <EvoTitle title="CONTRATOS CONCLUÍDOS" subtitle="Seu histórico de conquistas" />
      <View style={styles.total}>
        <Trophy size={24} />
        <Text style={[styles.flex, styles.totalCount]}>{`${formatNumber(amount)} ${amount === 1 ? 'CONTRATO' : 'CONTRATOS'}`}</Text>
        <Text style={styles.totalXp}>{xp > 0 ? `${formatXp(xp)} recebidos` : 'Nenhum XP recebido ainda'}</Text>
      </View>
      {totals.map((item) => (
        <Pressable
          key={item.days}
          accessibilityRole="button"
          accessibilityState={{ disabled: item.count === 0 }}
          disabled={item.count === 0}
          onPress={() => onType(item.days)}
          style={({ pressed }) => [styles.type, pressed && styles.pressed]}>
          <SealImage days={item.days} size={80} dimmed={item.count === 0} />
          <View style={styles.flex}>
            <Text style={styles.typeDays}>{`${item.days} DIAS`}</Text>
            <Text style={[styles.typeName, item.count === 0 && styles.muted]}>{sealName(item.days)}</Text>
            {item.count === 0 ? (
              <>
                <Text style={styles.never}>AINDA NÃO CONQUISTADO</Text>
                <Text style={styles.potential}>{`Ao concluir, ${formatXp(contractXp(item.days))}`}</Text>
              </>
            ) : item.xp > 0 ? (
              <XpGain xp={item.xp} size={15} />
            ) : (
              <Text style={styles.linkText}>Selo reconhecido, sem crédito de XP</Text>
            )}
          </View>
          <Text style={[styles.typeCount, item.count === 0 && styles.muted]}>{`×${item.count}`}</Text>
          {item.count > 0 ? <Glyph name="next" size={18} /> : null}
        </Pressable>
      ))}
      <EvoButton label="HISTÓRICO DE DESAFIOS" onPress={onHistory} style={styles.bottom} />
    </>
  );
}

export function SealTypeList({ days, onSeal }: { days: SealDays; onSeal: (seal: SealRecord) => void }) {
  const seals = useSeals();
  const items = (seals.value ?? []).filter((seal) => seal.days === days);
  return (
    <>
      <EvoTitle title={sealTitle(days).toUpperCase()} subtitle={`${days} dias · ${items.length} ${items.length === 1 ? 'contrato cumprido' : 'contratos cumpridos'}`} />
      {items.map((seal) => (
        <Pressable key={seal.id} accessibilityRole="button" accessibilityHint="Abre os detalhes do selo" onPress={() => onSeal(seal)} style={({ pressed }) => [styles.link, pressed && styles.pressed]}>
          <SealImage days={days} size={52} />
          <View style={styles.flex}>
            <Text style={styles.linkTitle}>{`Cumprido em ${fullDate(seal.endsOn)}`}</Text>
            <Text style={styles.linkText}>{`${fullDate(seal.startsOn)} a ${fullDate(seal.endsOn)}`}</Text>
          </View>
          {seal.historical || seal.xp <= 0 ? <Text style={styles.linkText}>Sem XP</Text> : <XpGain xp={seal.xp} size={16} />}
          <Glyph name="next" />
        </Pressable>
      ))}
    </>
  );
}

export function SealDetail({ seal, contract, onCollection }: { seal: SealRecord; contract: ActiveChallenge | null; onCollection: () => void }) {
  const { state } = useEvolution();
  const [flipped, setFlipped] = useState(false);
  return (
    <>
      <EvoTitle title={`MEU ${sealTitle(seal.days).toUpperCase()}`} subtitle={`${fullDate(seal.startsOn)} a ${fullDate(seal.endsOn)}`} />
      <View style={styles.stage}>
        <FlipSeal info={{ days: seal.days, xp: seal.xp, historical: seal.historical, count: state?.sealCounts?.[seal.days] ?? 1, contract }} size={190} flipped={flipped} />
      </View>
      {flipped ? null : (
        <>
          <EvoCard style={styles.table}>
            {(contract?.commitments ?? []).map((item) => (
              <DataRow key={item.pillar} label={pillarTitle[item.pillar]} value={item.text} />
            ))}
            {seal.historical || seal.xp <= 0 ? <DataRow label="Selo reconhecido" value="Sem crédito de XP" tone="text" last /> : <DataRow label="XP recebido" value={formatGain(seal.xp)} tone="green" last />}
          </EvoCard>
          <View style={styles.signature}>
            <ContractSignature contract={contract} />
          </View>
        </>
      )}
      <View style={styles.actions}>
        <EvoButton label={flipped ? 'VER FRENTE DO SELO' : 'VIRAR SELO'} onPress={() => setFlipped((value) => !value)} />
        <EvoButton tone="outline" label="VER COLEÇÃO" onPress={onCollection} />
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  pressed: { opacity: 0.8 },
  muted: { color: evo.muted },
  loading: { marginTop: 20 },
  link: {
    marginTop: 12,
    minHeight: 68,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: evo.line,
    backgroundColor: evo.card,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  linkTitle: { color: evo.text, fontFamily: fonts.display, fontSize: 16, lineHeight: 21, letterSpacing: 0.5 },
  linkText: { color: evo.muted, fontFamily: fonts.text, fontSize: 13, lineHeight: 18 },
  expected: { color: evo.gold, fontFamily: fonts.display, fontSize: 15, lineHeight: 18, textAlign: 'right' },
  count: { color: evo.gold, fontFamily: fonts.display, fontSize: 16 },
  mark: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  mine: { marginTop: 14, borderRadius: 14, borderWidth: 1, borderColor: evo.line, backgroundColor: evo.card, padding: 14, gap: 14 },
  mineHead: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  mineRow: { flexDirection: 'row', justifyContent: 'space-between', gap: 4 },
  mineItem: { flex: 1, alignItems: 'center', gap: 2 },
  mineDays: { color: evo.muted, fontFamily: fonts.text, fontSize: 12 },
  pill: { flexDirection: 'row', alignItems: 'center', gap: 4, borderRadius: 999, borderWidth: 1, borderColor: evo.line, paddingHorizontal: 11, paddingVertical: 5 },
  pillLabel: { color: evo.gold, fontFamily: fonts.display, fontSize: 13 },
  total: { marginTop: 14, minHeight: 60, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 12, borderRadius: 14, borderWidth: 1, borderColor: evo.line, backgroundColor: evo.card, paddingHorizontal: 14, paddingVertical: 12 },
  totalCount: { minWidth: 110, color: evo.text, fontFamily: fonts.display, fontSize: 20, letterSpacing: 0.4 },
  totalXp: { color: evo.gold, fontFamily: fonts.display, fontSize: 15 },
  type: { marginTop: 12, minHeight: 104, flexDirection: 'row', alignItems: 'center', gap: 14, borderRadius: 14, borderWidth: 1, borderColor: evo.line, backgroundColor: evo.card, paddingHorizontal: 12, paddingVertical: 10 },
  typeDays: { color: evo.gold, fontFamily: fonts.display, fontSize: 12, letterSpacing: 1 },
  typeName: { color: evo.text, fontFamily: fonts.display, fontSize: 22, lineHeight: 27 },
  never: { color: evo.muted, fontFamily: fonts.display, fontSize: 12, lineHeight: 17, letterSpacing: 0.6 },
  potential: { color: evo.gold, fontFamily: fonts.display, fontSize: 14, lineHeight: 19 },
  typeCount: { color: evo.gold, fontFamily: fonts.display, fontSize: 24 },
  bottom: { marginTop: 16 },
  stage: { marginTop: 26, marginBottom: 12, alignItems: 'center' },
  table: { gap: 0, paddingVertical: 4 },
  signature: { marginTop: 14, alignItems: 'center' },
  actions: { marginTop: 18, gap: 12 },
});
