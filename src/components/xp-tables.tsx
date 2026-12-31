import { StyleSheet, Text, View } from 'react-native';

import { evo } from '@/components/evolution-palette';
import { fonts } from '@/constants/theme';
import { XP_RULES, formatNumber, formatXp, isSealDays, sealTitle } from '@/lib/xp-rules';

function RuleTable({ head, rows }: { head: [string, string]; rows: { key: string; label: string; value: string }[] }) {
  return (
    <View style={styles.table}>
      <View style={styles.row}>
        <Text style={styles.head}>{head[0]}</Text>
        <Text style={[styles.head, styles.right]}>{head[1]}</Text>
      </View>
      {rows.map((row) => (
        <View key={row.key} accessible accessibilityLabel={`${row.label}: ${row.value}`} style={[styles.row, styles.rule]}>
          <Text style={styles.label}>{row.label}</Text>
          <Text style={[styles.value, styles.right]}>{row.value}</Text>
        </View>
      ))}
    </View>
  );
}

export function HabitsTable() {
  const rows = XP_RULES.habits.map((band, index) => {
    const next = XP_RULES.habits[index + 1];
    return { key: String(band.minPercent), label: next ? `De ${band.minPercent}% a menos de ${next.minPercent}%` : `${band.minPercent}%`, value: formatXp(band.xp) };
  });
  return <RuleTable head={['HÁBITOS CONCLUÍDOS', 'XP DO DIA']} rows={rows} />;
}

export function BalanceTable() {
  return (
    <RuleTable
      head={['CORPO, MENTE E ESPÍRITO', 'XP DO DIA']}
      rows={XP_RULES.balance.map((band) => ({
        key: String(band.minPercent),
        label: band.minPercent === 100 ? 'Os três em 100%' : `Os três com pelo menos ${band.minPercent}%`,
        value: formatXp(band.xp),
      }))}
    />
  );
}

export function ConsistencyTable() {
  return (
    <RuleTable
      head={['DIAS SEGUIDOS COM 70% OU MAIS', 'BÔNUS']}
      rows={XP_RULES.consistency.map((item) => ({ key: String(item.days), label: `${formatNumber(item.days)} dias`, value: formatXp(item.xp) }))}
    />
  );
}

export function ContractsTable() {
  return (
    <RuleTable
      head={['CONTRATO CUMPRIDO', 'XP']}
      rows={XP_RULES.contracts.map((item) => ({
        key: String(item.days),
        label: isSealDays(item.days) ? `${item.days} dias · ${sealTitle(item.days)}` : `${item.days} dias`,
        value: formatXp(item.xp),
      }))}
    />
  );
}

export function RankingTable() {
  const { podium, top, participation } = XP_RULES.ranking;
  return (
    <RuleTable
      head={['RESULTADO FINAL DA SEMANA', 'BÔNUS']}
      rows={[
        ...podium.map((item) => ({ key: `p${item.position}`, label: `${item.position}º lugar`, value: formatXp(item.xp) })),
        ...top.map((item) => ({ key: `t${item.maxPercent}`, label: `Top ${item.maxPercent}%`, value: formatXp(item.xp) })),
        { key: 'participation', label: 'Participação válida', value: formatXp(participation) },
      ]}
    />
  );
}

const planRows: [string, boolean, boolean][] = [
  ['XP de hábitos diários', true, true],
  ['XP de equilíbrio', true, true],
  ['Bônus de constância', true, true],
  ['Nível, insígnia e trajetória', true, true],
  ['Evolução até Bronze', true, true],
  ['Evolução até Zênite', false, true],
  ['XP e selos de contratos', false, true],
  ['XP do ranking geral semanal', false, true],
  ['Extrato detalhado de XP', false, true],
];

export function PlansTable() {
  return (
    <View style={styles.table}>
      <View style={styles.row}>
        <Text style={styles.head}>RECURSO</Text>
        <Text style={[styles.head, styles.plan]}>GRATUITO</Text>
        <Text style={[styles.head, styles.plan]}>PREMIUM</Text>
      </View>
      {planRows.map(([label, free, premium]) => (
        <View
          key={label}
          accessible
          accessibilityLabel={`${label}: gratuito, ${free ? 'sim' : 'não'}; Premium, ${premium ? 'sim' : 'não'}`}
          style={[styles.row, styles.rule]}>
          <Text style={styles.label}>{label}</Text>
          <Text style={[styles.value, styles.plan, !free && styles.off]}>{free ? 'Sim' : 'Não'}</Text>
          <Text style={[styles.value, styles.plan, !premium && styles.off]}>{premium ? 'Sim' : 'Não'}</Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  table: { borderRadius: 12, borderWidth: 1, borderColor: evo.lineSoft, backgroundColor: 'rgba(235, 209, 163, 0.03)', paddingHorizontal: 12 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10 },
  rule: { borderTopWidth: 1, borderTopColor: evo.lineSoft },
  head: { flex: 1, color: evo.gold, fontFamily: fonts.display, fontSize: 12, letterSpacing: 0.8 },
  label: { flex: 1, color: evo.text, fontFamily: fonts.text, fontSize: 14, lineHeight: 19 },
  value: { color: evo.gold, fontFamily: fonts.display, fontSize: 16 },
  right: { flexGrow: 0, flexShrink: 0, flexBasis: 'auto', textAlign: 'right' },
  plan: { flexGrow: 0, flexShrink: 0, flexBasis: 66, textAlign: 'center' },
  off: { color: evo.muted },
});
