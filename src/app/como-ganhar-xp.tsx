import { useState, useSyncExternalStore, type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { AppScreen } from '@/components/app-screen';
import { evo } from '@/components/evolution-palette';
import { EvoCard, EvoHeader, EvoTitle, Glyph, evoText, goBack } from '@/components/evolution-ui';
import { ProfilePlanet } from '@/components/profile-planet';
import { BalanceTable, ConsistencyTable, ContractsTable, HabitsTable, PlansTable, RankingTable } from '@/components/xp-tables';
import { fonts } from '@/constants/theme';
import { getProfileSnapshot, subscribeProfile } from '@/lib/profile';
import { useRequireSession } from '@/lib/require-session';
import { XP_RULES, formatXp } from '@/lib/xp-rules';

const paragraphs = [
  'XP são pontos de experiência que representam sua evolução dentro do UTime. Você ganha pontos ao cumprir seus hábitos, manter sua constância e desenvolver o equilíbrio entre Corpo, Mente e Espírito. No Premium, você também pode ganhar pontos cumprindo contratos e participando do ranking geral. Seus pontos ficam guardados na sua conta, mesmo que você interrompa uma sequência ou mude de plano.',
  'Em cada categoria, vale a maior faixa que você alcançar. Os pontos de categorias diferentes podem ser somados.',
];

const bestHabits = XP_RULES.habits[XP_RULES.habits.length - 1].xp;
const bestBalance = XP_RULES.balance[XP_RULES.balance.length - 1].xp;

const sections: { id: string; title: string; body: ReactNode; notes: string[] }[] = [
  {
    id: 'habitos',
    title: 'HÁBITOS DIÁRIOS',
    body: <HabitsTable />,
    notes: ['A hidratação não entra nessa conta. Dias sem hábitos previstos não rendem pontos.'],
  },
  {
    id: 'equilibrio',
    title: 'EQUILÍBRIO DOS TRÊS PILARES',
    body: <BalanceTable />,
    notes: [
      `Se você concluir 100% dos hábitos e alcançar 100% nos três pilares, receberá ${formatXp(bestHabits)} pelos hábitos e ${formatXp(bestBalance)} pelo equilíbrio. Isso representa ${formatXp(bestHabits + bestBalance)} no dia, além de outros bônus que você conquistar.`,
    ],
  },
  {
    id: 'constancia',
    title: 'BÔNUS DE CONSTÂNCIA',
    body: <ConsistencyTable />,
    notes: ['Cada marco é pago uma vez por sequência. O dia de hoje só conta depois de fechado.', 'Se uma sequência de hábitos terminar, você mantém todos os pontos que já conquistou.'],
  },
  {
    id: 'contratos',
    title: 'DESAFIOS E CONTRATOS',
    body: <ContractsTable />,
    notes: ['Cada contrato cumprido vale um selo e um crédito. Criar, assinar ou rescindir um contrato não rende pontos.'],
  },
  {
    id: 'circulo',
    title: 'BÔNUS DO CÍRCULO',
    body: <RankingTable />,
    notes: [
      'Vale somente o resultado final do ranking geral da semana, e apenas o maior bônus. Os rankings de amigos, do mês e do ano não rendem pontos.',
      'Os pontos de experiência são independentes da pontuação utilizada no ranking.',
    ],
  },
  { id: 'planos', title: 'GRATUITO E PREMIUM', body: <PlansTable />, notes: ['No plano gratuito, a evolução vai até o Bronze. No Premium, a evolução segue até o Zênite.'] },
];

export default function XpRulesScreen() {
  const signedIn = useRequireSession();
  const profile = useSyncExternalStore(subscribeProfile, getProfileSnapshot, getProfileSnapshot);
  const [open, setOpen] = useState<readonly string[]>(['habitos']);
  if (!signedIn) {
    return <View style={styles.blank} />;
  }
  return (
    <AppScreen backgroundColor={evo.page} backdrop={<ProfilePlanet placement="low" />}>
      <EvoHeader journey={profile.journey} pill="REGRAS" onBack={goBack} />
      <EvoTitle title="COMO GANHAR XP?" />
      <View style={styles.intro}>
        {paragraphs.map((text) => (
          <Text key={text} style={evoText.body}>
            {text}
          </Text>
        ))}
      </View>
      {sections.map((section) => {
        const expanded = open.includes(section.id);
        return (
          <EvoCard key={section.id} style={styles.section}>
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ expanded }}
              onPress={() => setOpen((current) => (expanded ? current.filter((id) => id !== section.id) : [...current, section.id]))}
              style={styles.head}>
              <Text style={styles.title}>{section.title}</Text>
              <Glyph name={expanded ? 'up' : 'down'} size={18} />
            </Pressable>
            {expanded ? (
              <View style={styles.body}>
                {section.body}
                {section.notes.map((note) => (
                  <Text key={note} style={evoText.body}>
                    {note}
                  </Text>
                ))}
              </View>
            ) : null}
          </EvoCard>
        );
      })}
      <EvoCard>
        <Text style={evoText.section}>QUANDO A ESTIMATIVA VIRA CRÉDITO</Text>
        <Text style={evoText.body}>
          Durante o dia, o aplicativo mostra só uma estimativa. Hábitos, equilíbrio e constância são confirmados quando o dia fecha, à meia-noite de Brasília. O contrato é confirmado depois do último dia, e o bônus do Círculo, no fechamento da semana. Crédito confirmado aparece em verde, com o sinal de mais.
        </Text>
      </EvoCard>
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  blank: { flex: 1, backgroundColor: evo.page },
  intro: { marginTop: 10, gap: 12 },
  section: { gap: 0, paddingVertical: 2 },
  head: { minHeight: 52, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  title: { flex: 1, color: evo.gold, fontFamily: fonts.display, fontSize: 16, letterSpacing: 0.9 },
  body: { gap: 12, paddingBottom: 14 },
});
