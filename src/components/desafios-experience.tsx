import { Image, type ImageStyle } from 'expo-image';
import { createElement, useEffect, useRef, useState, type ReactNode } from 'react';
import { Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, useWindowDimensions, View, type GestureResponderEvent, type ViewStyle } from 'react-native';

import { DayPlanet } from '@/components/day-planet';
import { AppScreen } from '@/components/app-screen';
import { ContractSealCards, HistorySealMark, MySealsCard, SealCollection, SealDetail, SealTypeList } from '@/components/seal-collection';
import { useReducedMotion } from '@/components/motion';
import { fonts, goldFill } from '@/constants/theme';
import type { ActiveChallenge, ChallengeHistoryItem, ChallengeSnapshot } from '@/lib/desafios-api';
import {
  CHALLENGE_DURATIONS,
  COMMITMENT_LIMIT,
  PILLARS,
  addDays,
  allObligationsMet,
  appendSignaturePoint,
  buildObligations,
  canCheckIn,
  contractDayNumber,
  contractSpan,
  datesBetween,
  dayMarks,
  durationChoices,
  formatChallengeDate,
  isChallengeMilestoneDay,
  obligationSummary,
  pillarTodayStatus,
  signatureIsValid,
  todayCommitmentsDone,
  type ChallengeCommitment,
  type ChallengeDraft,
  type ChallengeDuration,
  type ChallengePillar,
  type SignatureStroke,
  type StoredChallengeDuration,
} from '@/lib/desafios';
import type { SealRecord } from '@/lib/evolution-data';
import type { JourneyId } from '@/lib/profile';
import type { SealDays } from '@/lib/xp-rules';

const gold = '#E6D2AE';
const ink = '#161412';
const green = '#39FF73';
const red = '#D64545';
const redSoft = '#E07A72';
const card = 'rgba(12, 11, 10, 0.92)';
const line = 'rgba(230, 210, 174, 0.42)';

const banners = {
  metime: require('@/assets/desafios/banner-mantime.jpg'),
  womantime: require('@/assets/desafios/banner-womantime.jpg'),
};
const figures = {
  metime: require('@/assets/pillars/corpo-mantime.png'),
  womantime: require('@/assets/pillars/corpo-womantime.png'),
  mente: require('@/assets/pillars/mente.png'),
  espirito: require('@/assets/pillars/espirito.png'),
};
const challengeArt = {
  trophy: require('@/assets/desafios/trophy-laurels.png'),
  trophySm: require('@/assets/desafios/trophy-laurels-sm.png'),
  torn: require('@/assets/desafios/torn-contract.png'),
  tornSm: require('@/assets/desafios/torn-contract-sm.png'),
  wax: require('@/assets/desafios/wax-seal.png'),
  paper: require('@/assets/desafios/torn-paper-modal.jpg'),
};

const pillarName: Record<ChallengePillar, string> = { corpo: 'Corpo', mente: 'Mente', espirito: 'Espírito' };
const examples: Record<ChallengePillar, string> = {
  corpo: 'Ex.: Treinar 5x por semana.',
  mente: 'Ex.: Ler 15 minutos por dia.',
  espirito: 'Ex.: Meditar 10 minutos por dia.',
};
const weekNames = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];
const weekMarks = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'];

export type DesafiosScreenView =
  | 'home'
  | 'edit'
  | 'contract'
  | 'track'
  | 'history'
  | 'history-concluded'
  | 'history-rescinded'
  | 'collection'
  | 'collection-type'
  | 'seal'
  | 'document';

function svg(size: number, ...children: ReactNode[]) {
  return createElement('svg', { width: size, height: size, viewBox: '0 0 24 24', 'aria-hidden': true }, ...children);
}

function stroke(color = gold) {
  return { fill: 'none', stroke: color, strokeWidth: 1.6, strokeLinecap: 'round', strokeLinejoin: 'round' };
}

function Mark({ name, size = 18, color = gold }: { name: string; size?: number; color?: string }) {
  if (Platform.OS !== 'web') {
    return <View style={{ width: size, height: size }} />;
  }
  const pen = stroke(color);
  if (name === 'target') {
    return svg(size, createElement('circle', { cx: 12, cy: 12, r: 7, ...pen }), createElement('circle', { cx: 12, cy: 12, r: 2, fill: color, stroke: 'none' }), createElement('path', { d: 'M12 2.5V6M12 18v3.5M2.5 12H6M18 12h3.5', ...pen }));
  }
  if (name === 'crown') {
    return svg(size, createElement('path', { d: 'M4 16.5 6 8l4 3.5L12 6l2 5.5L18 8l2 8.5', ...pen }), createElement('path', { d: 'M5 19h14', ...pen }));
  }
  if (name === 'back') {
    return svg(size, createElement('path', { d: 'M14.5 5.5 8 12l6.5 6.5', ...pen }));
  }
  if (name === 'layers') {
    return svg(size, createElement('path', { d: 'M4 8.5h16v9H4z', ...pen }), createElement('path', { d: 'M7 8.5V6h10v2.5', ...pen }));
  }
  if (name === 'calendar') {
    return svg(size, createElement('rect', { x: 4, y: 5.5, width: 16, height: 13, rx: 2, ...pen }), createElement('path', { d: 'M4 9.5h16M8 4.5v3M16 4.5v3', ...pen }));
  }
  if (name === 'flag') {
    return svg(size, createElement('path', { d: 'M6 20V4.5M6 5h10l-2 3.2 2 3.3H6', ...pen }));
  }
  if (name === 'play') {
    return svg(size, createElement('path', { d: 'M8 5.5v13l11-6.5L8 5.5Z', ...pen }));
  }
  if (name === 'pencil') {
    return svg(size, createElement('path', { d: 'M13.2 5.4 18.6 10.8 8.2 21.2H2.8v-5.4L13.2 5.4Z', ...pen }), createElement('path', { d: 'M11.4 7.2 16.8 12.6', ...pen }));
  }
  if (name === 'trophy') {
    return svg(size, createElement('path', { d: 'M8 4h8v5a4 4 0 0 1-8 0V4Z', ...pen }), createElement('path', { d: 'M8 6H5.5A2.5 2.5 0 0 0 8 9.5M16 6h2.5A2.5 2.5 0 0 1 16 9.5M12 13v3M9 20h6', ...pen }));
  }
  if (name === 'torn') {
    return svg(size, createElement('path', { d: 'M7 3.5h8l2 2.2V20l-2-1.2-2 1.2-2-1.2-2 1.2-2-1.2V3.5Z', ...pen }), createElement('path', { d: 'M9 9h6M9 12.5h6', ...pen }));
  }
  if (name === 'clock') {
    return svg(size, createElement('circle', { cx: 12, cy: 12, r: 7.5, ...pen }), createElement('path', { d: 'M12 8.2V12l2.8 1.8', ...pen }));
  }
  if (name === 'star') {
    return svg(size, createElement('path', { d: 'M12 3.5 13.2 9.2 19 10.2 14.6 14l1.4 5.6L12 16.8 8 19.6 9.4 14 5 10.2l5.8-1L12 3.5Z', fill: color, stroke: 'none' }));
  }
  if (name === 'spark') {
    return svg(
      size,
      createElement('path', {
        d: 'M12 2.2 13.15 10.2 21.2 12 13.15 13.8 12 21.8 10.85 13.8 2.8 12 10.85 10.2Z',
        fill: color,
        stroke: 'none',
      }),
    );
  }
  if (name === 'check') {
    return svg(size, createElement('path', { d: 'M5 12.5 9.2 17 19 7', ...stroke(color) }));
  }
  if (name === 'briefcase') {
    return svg(
      size,
      createElement('rect', { x: 3.5, y: 8, width: 17, height: 12, rx: 2, ...pen }),
      createElement('path', { d: 'M9 8V6.5A1.5 1.5 0 0 1 10.5 5h3A1.5 1.5 0 0 1 15 6.5V8M3.5 12.5h17', ...pen }),
    );
  }
  return svg(size, createElement('path', { d: 'M5 12.5 9.2 17 19 7', ...stroke(color) }));
}

function figureFor(pillar: ChallengePillar, journey: JourneyId | null) {
  if (pillar === 'mente') {
    return figures.mente;
  }
  if (pillar === 'espirito') {
    return figures.espirito;
  }
  if (journey === 'womantime') {
    return figures.womantime;
  }
  if (journey === 'metime') {
    return figures.metime;
  }
  return null;
}

function Banner({ journey, badge = '' }: { journey: JourneyId | null; badge?: string }) {
  return (
    <View style={styles.bannerShell}>
      <View style={styles.banner}>
        {journey ? (
          <Image
            source={banners[journey]}
            contentFit="cover"
            contentPosition="center"
            style={styles.bannerImage as ImageStyle}
            accessibilityLabel={journey === 'womantime' ? 'Woman Time' : 'Man Time'}
          />
        ) : null}
        <View style={styles.bannerVeil} />
        {badge ? (
          <View style={styles.dayBadge}>
            <Text style={styles.dayBadgeText}>{badge}</Text>
          </View>
        ) : null}
      </View>
    </View>
  );
}

function GoldButton({ label, onPress, disabled = false }: { label: string; onPress: () => void; disabled?: boolean }) {
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [styles.goldButton, (pressed || disabled) && styles.pressed]}>
      <Text style={styles.goldLabel}>{label}</Text>
    </Pressable>
  );
}

function DurationRow({
  value,
  onChange,
  disabled = false,
  showHint = false,
}: {
  value: StoredChallengeDuration | null;
  onChange?: (value: ChallengeDuration) => void;
  disabled?: boolean;
  showHint?: boolean;
}) {
  const options = durationChoices(value);
  return (
    <View style={styles.durationBlock}>
      {showHint ? (
        <View style={styles.durationHintRow}>
          <View style={styles.durationHintLine} />
          <Text style={styles.durationHint}>Escolha quantos dias do seu desafio</Text>
          <View style={styles.durationHintLine} />
        </View>
      ) : null}
      <View style={styles.durationRow}>
        {options.map((item) => {
          const selected = value === item;
          const selectable = (CHALLENGE_DURATIONS as readonly number[]).includes(item);
          return (
            <Pressable
              key={item}
              accessibilityRole="button"
              accessibilityState={{ selected, disabled: disabled || !selectable }}
              disabled={disabled || !selectable}
              onPress={() => {
                if (selectable) {
                  onChange?.(item as ChallengeDuration);
                }
              }}
              style={[styles.duration, selected && styles.durationOn]}>
              <Text style={[styles.durationLabel, selected && styles.durationLabelOn]}>{item} dias</Text>
            </Pressable>
          );
        })}
      </View>
      <View style={styles.durationTrack} accessibilityRole="adjustable" accessibilityLabel="Barra de duração do desafio">
        <View style={styles.durationTrackLine} />
        {options.map((item) => {
          const selected = value === item;
          const selectable = (CHALLENGE_DURATIONS as readonly number[]).includes(item);
          return (
            <Pressable
              key={`dot-${item}`}
              accessibilityRole="button"
              accessibilityLabel={`${item} dias`}
              accessibilityState={{ selected, disabled: disabled || !selectable }}
              disabled={disabled || !selectable}
              onPress={() => {
                if (selectable) {
                  onChange?.(item as ChallengeDuration);
                }
              }}
              style={styles.durationDotHit}>
              <View style={[styles.durationDot, selected && styles.durationDotOn]} />
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

function Header({ journey, premium, onBack }: { journey: JourneyId | null; premium: boolean; onBack: () => void }) {
  const modality = journey === 'womantime' ? 'WOMAN TIME' : journey === 'metime' ? 'MAN TIME' : 'JORNADA';
  return (
    <View style={styles.header}>
      <Pressable accessibilityRole="button" accessibilityLabel="Voltar" onPress={onBack} style={styles.back}>
        <Mark name="back" size={18} />
      </Pressable>
      <Text style={styles.modality} accessibilityRole="header">{modality}</Text>
      {premium ? (
        <View accessibilityLabel="Plano Premium" style={styles.premiumOutline}>
          <Text style={styles.premiumOutlineText}>PREMIUM</Text>
        </View>
      ) : (
        <View style={styles.headerSpace} />
      )}
    </View>
  );
}

function TitleBlock({ subtitle }: { subtitle?: string }) {
  return (
    <View style={styles.titleBlock}>
      <View style={styles.titleRow}>
        <Mark name="target" size={28} />
        <Text accessibilityRole="header" style={styles.title}>DESAFIOS</Text>
      </View>
      {subtitle ? <Text style={styles.titleSubtitle}>{subtitle}</Text> : null}
    </View>
  );
}

function SignaturePad({ strokes, onChange }: { strokes: SignatureStroke[]; onChange: (strokes: SignatureStroke[]) => void }) {
  const size = useRef({ width: 1, height: 1 });
  const drawn = useRef(strokes);
  useEffect(() => {
    if (strokes.length === 0) {
      drawn.current = [];
    }
  }, [strokes]);
  function point(event: GestureResponderEvent) {
    const width = Math.max(size.current.width, 1);
    const height = Math.max(size.current.height, 1);
    return {
      x: event.nativeEvent.locationX / width,
      y: event.nativeEvent.locationY / height,
    };
  }
  function draw(event: GestureResponderEvent, phase: 'start' | 'move') {
    const next = appendSignaturePoint(drawn.current, point(event), phase);
    drawn.current = next;
    onChange(next);
  }
  const lines = strokes.map((stroke, index) => stroke.length > 0 && (
    createElement('polyline', {
      key: index,
      points: stroke.map((item) => `${item.x * 300} ${item.y * 120}`).join(' '),
      fill: 'none',
      stroke: gold,
      strokeWidth: 2.4,
      strokeLinecap: 'round',
      strokeLinejoin: 'round',
    })
  ));
  return (
    <View
      accessibilityLabel="Área de assinatura"
      style={[styles.pad, Platform.OS === 'web' ? padWebStyle : null]}
      onLayout={(event) => {
        size.current = { width: event.nativeEvent.layout.width, height: event.nativeEvent.layout.height };
      }}
      onStartShouldSetResponder={() => true}
      onMoveShouldSetResponder={() => true}
      onResponderTerminationRequest={() => false}
      onResponderGrant={(event) => draw(event, 'start')}
      onResponderMove={(event) => draw(event, 'move')}>
      {Platform.OS === 'web'
        ? createElement('svg', { width: '100%', height: '100%', viewBox: '0 0 300 120', preserveAspectRatio: 'none', style: { touchAction: 'none' } }, lines)
        : <Text style={styles.padNote}>{strokes.some((stroke) => stroke.length > 1) ? 'Assinatura registrada' : 'Desenhe aqui'}</Text>}
    </View>
  );
}

export function DesafiosExperience({
  snapshot,
  access,
  notice = '',
  journey,
  view,
  document,
  fulfilled = null,
  sealType = null,
  seal = null,
  sealContract = null,
  onSealType = () => undefined,
  onSeal = () => undefined,
  noticeVisible,
  message,
  pending,
  onBack,
  onView,
  onDraft,
  onSign,
  onCheckIn,
  onAcknowledge,
  onHideNotice,
  onReplace,
  onOpenDocument,
}: {
  snapshot: ChallengeSnapshot;
  access: 'unknown' | 'free' | 'premium';
  notice?: string;
  journey: JourneyId | null;
  view: DesafiosScreenView;
  document: ActiveChallenge | null;
  fulfilled?: ActiveChallenge | null;
  sealType?: SealDays | null;
  seal?: SealRecord | null;
  sealContract?: ActiveChallenge | null;
  onSealType?: (days: SealDays) => void;
  onSeal?: (seal: SealRecord) => void;
  noticeVisible: boolean;
  message: string;
  pending: boolean;
  onBack: () => void;
  onView: (view: DesafiosScreenView) => void;
  onDraft: (draft: ChallengeDraft) => void;
  onSign: (input: { mode: 'touch' | 'typed'; name: string; strokes: SignatureStroke[] }) => void;
  onCheckIn: (pillar: ChallengePillar) => void;
  onAcknowledge: () => void;
  onHideNotice: () => void;
  onReplace: () => void;
  onOpenDocument: (id: string) => void;
}) {
  const draft = snapshot.draft;
  const active = snapshot.active ?? fulfilled;
  const duration = active && (view === 'home' || view === 'track') ? active.durationDays : draft.durationDays;
  const [editor, setEditor] = useState<ChallengePillar | null>(null);
  const [draftText, setDraftText] = useState('');
  const [mode, setMode] = useState<'touch' | 'typed'>('touch');
  const [name, setName] = useState(snapshot.firstName);
  const [strokes, setStrokes] = useState<SignatureStroke[]>([]);
  const [accepted, setAccepted] = useState(false);
  const [detail, setDetail] = useState<ChallengePillar | null>(null);
  // Aberto antes de cumprir tudo, o quadro sai da frente assim que a última obrigação é confirmada.
  const [detailAfterDone, setDetailAfterDone] = useState(false);
  const openDetail = (pillar: ChallengePillar) => {
    setDetailAfterDone(Boolean(active && allObligationsMet(active)));
    setDetail(pillar);
  };
  const [replaceOpen, setReplaceOpen] = useState(false);
  const [formNotice, setFormNotice] = useState('');
  const [fullTerms, setFullTerms] = useState(false);
  const frame = useWindowDimensions();
  const today = snapshot.today;
  function missingSetup() {
    const start = today || '2026-01-01';
    if (!draft.durationDays) {
      return 'Escolha a duração: 7, 14, 21 ou 28 dias.';
    }
    const built = buildObligations(draft.commitments, start, draft.durationDays);
    return built.ok ? '' : built.message;
  }
  const preview = draft.durationDays && today ? buildObligations(draft.commitments, today, draft.durationDays) : null;
  const previewEnd = draft.durationDays && today ? contractSpan(today, draft.durationDays).endsOn : '';

  function updateCommitment(pillar: ChallengePillar, patch: Partial<ChallengeCommitment>) {
    onDraft({
      ...draft,
      commitments: draft.commitments.map((item) => (item.pillar === pillar ? { ...item, ...patch, pillar } : item)),
    });
  }

  const body = (() => {
    if (access === 'unknown') {
      return <Text style={styles.note}>{notice || 'Carregando os desafios.'}</Text>;
    }
    if (access !== 'premium') {
      return <Text style={styles.note}>Desafios é uma função Premium. A aba permanece visível, mas o contrato e os registros ficam bloqueados.</Text>;
    }
    if (snapshot.plan === 'unavailable') {
      return <Text style={styles.note}>{snapshot.message || 'Desafios ainda não está disponível nesta conta.'}</Text>;
    }
    if (view === 'edit') {
      return (
        <>
          <Text accessibilityRole="header" style={styles.screenTitle}>EDITAR DESAFIOS</Text>
          <Text style={styles.lead}>Defina seus 3 desafios{'\n'}(um para cada pilar).</Text>
          {PILLARS.map((pillar) => {
            const item = draft.commitments.find((entry) => entry.pillar === pillar) ?? { pillar, text: '', frequency: { kind: 'daily' as const } };
            return (
              <View key={pillar} style={styles.editCard}>
                <Figure pillar={pillar} journey={journey} />
                <View style={styles.editCopy}>
                  <Text style={styles.editTitle}>{`${pillarName[pillar].toUpperCase()} (obrigatório)`}</Text>
                  <Text numberOfLines={2} style={item.text ? styles.homeText : styles.example}>{item.text || examples[pillar]}</Text>
                </View>
                <Pressable accessibilityRole="button" accessibilityLabel={`Editar ${pillarName[pillar]}`} onPress={() => { setEditor(pillar); setDraftText(item.text); }} style={styles.pencil}>
                  <Mark name="pencil" size={16} />
                  <Text style={styles.pencilLabel}>Editar</Text>
                </Pressable>
              </View>
            );
          })}
          <View style={styles.sectionRow}><Mark name="calendar" size={16} /><Text style={styles.section}>DURAÇÃO DO DESAFIO</Text></View>
          <DurationRow value={draft.durationDays} disabled={Boolean(active)} onChange={(value) => onDraft({ ...draft, durationDays: value })} />
          <GoldButton label="ASSINAR CONTRATO" disabled={pending} onPress={() => {
            const problem = missingSetup();
            if (problem) {
              setFormNotice(problem);
              return;
            }
            setFormNotice('');
            onView('contract');
          }} />
          {formNotice ? <Text style={styles.warning}>{formNotice}</Text> : null}
        </>
      );
    }
    if (view === 'contract' || view === 'document') {
      const reading = view === 'document' ? document : null;
      const commitments = reading ? reading.commitments : draft.commitments;
      const spanDays = reading ? reading.durationDays : draft.durationDays;
      const starts = reading ? reading.startsOn : today;
      const ends = reading ? reading.endsOn : previewEnd;
      const plan = reading ? { ok: true as const, obligations: reading.obligations } : preview;
      const signedName = reading?.signatureMode === 'typed' ? reading.signatureText : name;
      return (
        <>
          <Text accessibilityRole="header" style={styles.screenTitle}>CONTRATO COMIGO MESMO</Text>
          <Text style={styles.lead}>{`Desafio Pessoal | ${spanDays ?? '—'} dias`}</Text>
          <ScrollView style={{ maxHeight: Math.max(150, Math.min(240, frame.height - 430)) }} contentContainerStyle={styles.paper}>
            <Text style={styles.clause}>
              {`Eu, ${snapshot.firstName || signedName || 'usuário'}, firmo o compromisso de realizar um desafio pessoal nos três pilares, pelo período de ${spanDays ?? '—'} dias.`}
            </Text>
            <Text style={styles.clauseTitle}>OBJETIVO</Text>
            <Text style={styles.clause}>Cumprir as metas definidas nos três pilares.</Text>
            {commitments.map((item) => <Text key={item.pillar} style={styles.clause}>{`${pillarName[item.pillar].toUpperCase()}: ${item.text || '—'}`}</Text>)}
            <Text style={styles.clauseTitle}>PRAZO</Text>
            <Text style={styles.clause}>{`${spanDays ?? '—'} dias. Início em ${starts ? formatChallengeDate(starts) : '—'} e término em ${ends ? formatChallengeDate(ends) : '—'}, no horário de Brasília.`}</Text>
            <Text style={styles.clauseTitle}>CONSTÂNCIA</Text>
            <Text style={styles.clause}>Cumprir as metas nas condições acordadas. {plan && plan.ok ? '' : 'Defina a frequência antes de assinar.'}</Text>
            <Text style={styles.clauseTitle}>DESCUMPRIMENTO</Text>
            <Text style={styles.clause}>O não cumprimento de uma obrigação exigível rescinde o contrato automaticamente.</Text>
            <Text style={styles.clauseTitle}>CONCORDÂNCIA</Text>
            <Text style={styles.clause}>Declaro que li e aceito este compromisso. Versão desafios-1.</Text>
            {fullTerms ? <Text style={styles.clause}>O primeiro dia é a data da assinatura. O último dia se encerra à meia-noite seguinte, no horário de Brasília. Uma obrigação exigível não cumprida até o fim da janela rescinde o contrato inteiro. Dias sem obrigação não contam como falha. Este registro é um compromisso pessoal no aplicativo.</Text> : null}
            <Pressable accessibilityRole="button" onPress={() => setFullTerms((value) => !value)}><Text style={styles.clearLabel}>{fullTerms ? 'Ocultar texto completo' : 'Ver texto completo'}</Text></Pressable>
          </ScrollView>
          {reading ? (
            <Text style={styles.signatureText}>{reading.signatureMode === 'typed' ? reading.signatureText : 'Assinatura desenhada na tela'}</Text>
          ) : (
            <>
              <Text style={styles.attention}>ATENÇÃO: Não cumprir uma meta obrigatória no prazo combinado rescinde automaticamente o contrato.</Text>
              <View style={styles.modeRow}>
                <Pressable accessibilityRole="button" accessibilityState={{ selected: mode === 'touch' }} onPress={() => setMode('touch')} style={[styles.mode, mode === 'touch' && styles.modeOn]}><Text style={[styles.modeLabel, mode === 'touch' && styles.modeLabelOn]}>Touchscreen</Text></Pressable>
                <Pressable accessibilityRole="button" accessibilityState={{ selected: mode === 'typed' }} onPress={() => setMode('typed')} style={[styles.mode, mode === 'typed' && styles.modeOn]}><Text style={[styles.modeLabel, mode === 'typed' && styles.modeLabelOn]}>Digitar nome</Text></Pressable>
              </View>
              {mode === 'touch' ? <SignaturePad strokes={strokes} onChange={setStrokes} /> : (
                <TextInput accessibilityLabel="Nome da assinatura" value={name} onChangeText={setName} placeholder="Nome completo" placeholderTextColor="#8C8882" style={styles.input} />
              )}
              <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: accepted }} onPress={() => setAccepted((value) => !value)} style={styles.accept}>
                <View style={[styles.box, accepted && styles.boxOn]} />
                <Text style={styles.acceptLabel}>Li e aceito o contrato.</Text>
              </Pressable>
              <View style={styles.signRow}>
                <Pressable accessibilityRole="button" onPress={() => { setStrokes([]); if (mode === 'typed') setName(''); }} style={styles.clear}><Text style={styles.clearLabel}>Limpar</Text></Pressable>
                <Pressable
                  accessibilityRole="button"
                  disabled={pending}
                  onPress={() => {
                    const problem = missingSetup()
                      || (!accepted ? 'Confirme que leu e aceitou o contrato.' : '')
                      || (!signatureIsValid(mode, name, strokes) ? (mode === 'touch' ? 'Desenhe a assinatura na área indicada.' : 'Digite o nome com pelo menos 2 caracteres.') : '');
                    if (problem) {
                      setFormNotice(problem);
                      return;
                    }
                    setFormNotice('');
                    onSign({ mode, name, strokes });
                  }}
                  style={({ pressed }) => [styles.signButton, (pressed || pending) && styles.pressed]}>
                  <Text style={styles.goldLabel}>{pending ? 'SALVANDO' : 'ASSINAR E SALVAR'}</Text>
                </Pressable>
              </View>
              {formNotice ? <Text style={styles.warning}>{formNotice}</Text> : null}
            </>
          )}
        </>
      );
    }
    if ((view === 'track' || view === 'home') && active) {
      const day = contractDayNumber(active.startsOn, active.endsOn, today);
      const doneToday = todayCommitmentsDone({
        status: active.status,
        obligations: active.obligations,
        checkins: active.checkins,
        today,
      });
      return (
        <>
          <ContractHeroCard
            journey={journey}
            day={day}
            durationDays={active.durationDays}
          />
          {active.status === 'concluded' || (doneToday === PILLARS.length && allObligationsMet(active)) ? (
            <View accessibilityLiveRegion="polite">
              <Text style={[styles.dailySummary, styles.dailySummaryDone]}>3 DE 3 COMPROMISSOS CUMPRIDOS</Text>
              {active.status === 'concluded' ? null : (
                <Text style={styles.closingNote}>
                  {`Tudo cumprido. A confirmação do contrato é automática depois do último dia, ${formatChallengeDate(active.endsOn)}, à meia-noite de Brasília.`}
                </Text>
              )}
            </View>
          ) : (
            <Text style={styles.dailySummary} accessibilityRole="text">
              {`HOJE | ${doneToday} de 3 compromissos cumpridos`}
            </Text>
          )}
          {active.commitments.map((item) => (
            <PillarTrackCard
              key={item.pillar}
              item={item}
              journey={journey}
              active={active}
              today={today}
              pending={pending}
              onTodayPress={() => openDetail(item.pillar)}
            />
          ))}
          <View style={styles.outlineRow}>
            <OutlineAction
              icon="pencil"
              label="VER CONTRATO"
              onPress={() => onOpenDocument(active.id)}
            />
            <OutlineAction
              icon="trophy"
              label="HISTÓRICO"
              onPress={() => onView('history')}
            />
          </View>
          {active.status === 'active' ? (
            <Pressable accessibilityRole="button" onPress={() => setReplaceOpen(true)} style={styles.replaceLink}>
              <Text style={styles.replaceLinkLabel}>Encerrar e criar outro</Text>
            </Pressable>
          ) : null}
          <Text style={styles.trackFootnote}>{`* ${active.durationDays} dias, nas condições assinadas. Uma obrigação não cumprida rescinde o contrato.`}</Text>
          <ContractSealCards contract={active} onSeal={onSeal} onCollection={() => onView('collection')} />
        </>
      );
    }
    if (view === 'history') {
      const recent = snapshot.history
        .filter((item) => item.status === 'concluded' || item.status === 'rescinded')
        .slice(0, 3);
      return (
        <>
          <View style={styles.historyTitleRow}>
            <Mark name="target" size={22} />
            <Text accessibilityRole="header" style={styles.historyScreenTitle}>HISTÓRICO DE DESAFIOS</Text>
          </View>
          <Text style={styles.historyLead}>Acompanhe seus contratos, conquistas e aprendizados.</Text>
          <View style={styles.countRow}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Desafios conquistados"
              onPress={() => onView('history-concluded')}
              style={({ pressed }) => [styles.countCard, styles.countGold, pressed && styles.pressed]}>
              <View style={styles.countGlowGold} />
              <Image source={challengeArt.trophySm} contentFit="contain" style={styles.countArt as ImageStyle} accessibilityLabel="Troféu" />
              <Text style={[styles.countLabel, styles.countLabelGold]}>DESAFIOS{'\n'}CONQUISTADOS</Text>
              <Text style={styles.countValue}>{snapshot.counts.concluded}</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Contratos rescindidos"
              onPress={() => onView('history-rescinded')}
              style={({ pressed }) => [styles.countCard, styles.countDanger, pressed && styles.pressed]}>
              <View style={styles.countGlowRed} />
              <Image source={challengeArt.tornSm} contentFit="contain" style={styles.countArt as ImageStyle} accessibilityLabel="Contrato rasgado" />
              <Text style={[styles.countLabel, styles.countLabelRed]}>CONTRATOS{'\n'}RESCINDIDOS</Text>
              <Text style={[styles.countValue, styles.countValueDanger]}>{snapshot.counts.rescinded}</Text>
            </Pressable>
          </View>
          <View style={styles.sectionRow}>
            <Mark name="clock" size={16} />
            <Text style={styles.section}>ÚLTIMOS REGISTROS</Text>
          </View>
          {recent.length === 0 ? (
            <Text style={styles.note}>Seu histórico de desafios aparecerá aqui.</Text>
          ) : (
            recent.map((item) => <RecentHistoryRow key={item.id} item={item} onPress={() => onOpenDocument(item.id)} />)
          )}
          <MySealsCard onCollection={() => onView('collection')} />
        </>
      );
    }
    if (view === 'collection') {
      return <SealCollection onType={onSealType} onHistory={() => onView('history')} />;
    }
    if (view === 'collection-type' && sealType) {
      return <SealTypeList days={sealType} onSeal={onSeal} />;
    }
    if (view === 'seal' && seal) {
      return <SealDetail key={seal.id} seal={seal} contract={sealContract} onCollection={() => onView('collection')} />;
    }
    if (view === 'history-concluded') {
      const items = snapshot.history.filter((item) => item.status === 'concluded');
      return (
        <>
          <View style={styles.historyHero}>
            <View style={styles.historyHeroGlowGold} />
            <Image source={challengeArt.trophy} contentFit="contain" style={styles.historyHeroArt as ImageStyle} accessibilityLabel="Troféu com louros" />
          </View>
          <Text accessibilityRole="header" style={[styles.historyScreenTitle, styles.historyScreenTitleGold, styles.historyHeroTitle]}>DESAFIOS CONQUISTADOS</Text>
          <Text style={styles.historyLeadCenter}>Todos os desafios concluídos com sucesso.</Text>
          {items.length === 0 ? (
            <Text style={styles.noteCenter}>Você ainda não conquistou nenhum desafio.</Text>
          ) : (
            items.map((item) => (
              <HistoryListRow
                key={item.id}
                item={item}
                tone="concluded"
                onPress={() => onOpenDocument(item.id)}
              />
            ))
          )}
        </>
      );
    }
    if (view === 'history-rescinded') {
      const items = snapshot.history.filter((item) => item.status === 'rescinded');
      return (
        <>
          <View style={styles.historyHero}>
            <View style={styles.historyHeroGlowRed} />
            <Image source={challengeArt.torn} contentFit="contain" style={styles.historyHeroArt as ImageStyle} accessibilityLabel="Contrato rasgado" />
          </View>
          <Text accessibilityRole="header" style={[styles.historyScreenTitle, styles.historyHeroTitle]}>CONTRATOS RESCINDIDOS</Text>
          <Text style={styles.historyLeadCenter}>Desafios não concluídos dentro do prazo.</Text>
          {items.length === 0 ? (
            <Text style={styles.noteCenter}>Você não possui contratos rescindidos.</Text>
          ) : (
            items.map((item) => (
              <HistoryListRow
                key={item.id}
                item={item}
                tone="rescinded"
                onPress={() => onOpenDocument(item.id)}
              />
            ))
          )}
        </>
      );
    }
    return (
      <>
        <Banner journey={journey} />
        <View style={styles.sectionRow}>
          <Mark name="briefcase" size={16} />
          <Text style={styles.section}>SEUS DESAFIOS</Text>
        </View>
        <View style={styles.homeRow}>
          {PILLARS.map((pillar) => (
            <View key={pillar} style={styles.homeCard}>
              <View style={styles.homeCardGlowTop} />
              <Figure pillar={pillar} journey={journey} />
              <Text style={styles.homeName}>{pillarName[pillar].toUpperCase()}</Text>
              <View style={styles.homeCardGlowBottom} />
            </View>
          ))}
        </View>
        <View style={styles.sectionRow}>
          <Mark name="calendar" size={16} />
          <Text style={styles.section}>DURAÇÃO DO DESAFIO</Text>
        </View>
        <DurationRow
          value={duration}
          disabled={Boolean(active)}
          showHint
          onChange={(value) => onDraft({ ...draft, durationDays: value })}
        />
        <View style={styles.rule}>
          <Mark name="flag" size={14} />
          <Text style={styles.ruleText}>REGRA DO DESAFIO | 3 pilares, 3 metas, até o fim do prazo.</Text>
        </View>
        <Pressable
          accessibilityRole="button"
          onPress={() => {
            if (active) {
              onView('track');
              return;
            }
            const problem = missingSetup();
            if (problem) {
              setFormNotice(problem);
              onView('edit');
              return;
            }
            setFormNotice('');
            onView('contract');
          }}
          style={({ pressed }) => [styles.goldButton, styles.ctaButton, pressed && styles.pressed]}>
          <Text style={styles.goldLabel}>INICIAR / ACOMPANHAR DESAFIOS</Text>
        </Pressable>
        {formNotice && !active ? <Text style={styles.warning}>{formNotice}</Text> : null}
      </>
    );
  })();

  const editing = draft.commitments.find((item) => item.pillar === editor);
  return (
    <AppScreen tight backgroundColor="#050505" backdrop={<DayPlanet />}>
      <Header journey={journey} premium={access === 'premium'} onBack={onBack} />
      {view === 'home' || view === 'track' ? (
        <TitleBlock subtitle={active ? (active.status === 'concluded' ? 'Contrato concluído' : 'Meu contrato em andamento') : undefined} />
      ) : null}
      {body}
      {message ? <Text style={styles.note}>{message}</Text> : null}
      {editor && editing ? (
        <Modal transparent animationType="fade" visible onRequestClose={() => setEditor(null)}>
          <View style={styles.overlay}>
          <View style={styles.dialog}>
            <Text style={styles.screenTitle}>{`EDITAR ${pillarName[editor].toUpperCase()}`}</Text>
            <TextInput accessibilityLabel={`Compromisso de ${pillarName[editor]}`} multiline value={draftText} onChangeText={(value) => setDraftText([...value].slice(0, COMMITMENT_LIMIT).join(''))} placeholder={examples[editor]} placeholderTextColor="#8C8882" style={styles.editor} />
            <Text style={styles.counter}>{`${[...draftText].length}/${COMMITMENT_LIMIT}`}</Text>
            <FrequencyEditor commitment={editing} onChange={(frequency) => updateCommitment(editor, { frequency })} />
            <GoldButton label="GUARDAR TEXTO" onPress={() => { updateCommitment(editor, { text: draftText.trim() }); setEditor(null); }} />
          </View>
          </View>
        </Modal>
      ) : null}
      {detail && active && (detailAfterDone || !allObligationsMet(active)) ? (
        <Modal transparent animationType="fade" visible onRequestClose={() => setDetail(null)}>
          <View style={styles.overlay}>
          <View style={styles.dialog}>
            <Text style={styles.screenTitle}>{pillarName[detail].toUpperCase()}</Text>
            <Text style={styles.clause}>{obligationSummary(detail, active.obligations)}</Text>
            <GoldButton label="CUMPRI HOJE" disabled={pending || canCheckIn({ status: active.status, startsOn: active.startsOn, endsOn: active.endsOn, pillar: detail, obligations: active.obligations, checkins: active.checkins, today }) !== ''} onPress={() => onCheckIn(detail)} />
            <Pressable accessibilityRole="button" onPress={() => setDetail(null)} style={styles.clear}><Text style={styles.clearLabel}>Fechar</Text></Pressable>
          </View>
          </View>
        </Modal>
      ) : null}
      {replaceOpen ? (
        <Modal transparent animationType="fade" visible onRequestClose={() => setReplaceOpen(false)}>
          <View style={styles.overlay}>
          <View style={styles.dialog}>
            <Text style={styles.screenTitle}>ENCERRAR CONTRATO</Text>
            <Text style={styles.clause}>O contrato ativo será encerrado. Ele não conta como conquista nem como rescisão por falha, e o histórico permanece. Os textos atuais viram rascunho e só passam a valer com uma nova assinatura.</Text>
            <GoldButton label={pending ? 'ENCERRANDO' : 'ENCERRAR E CRIAR OUTRO'} disabled={pending} onPress={() => { setReplaceOpen(false); onReplace(); }} />
            <Pressable accessibilityRole="button" onPress={() => setReplaceOpen(false)} style={styles.clear}><Text style={styles.clearLabel}>Voltar</Text></Pressable>
          </View>
          </View>
        </Modal>
      ) : null}
      {noticeVisible && snapshot.notice ? (
        <Modal transparent animationType="fade" visible onRequestClose={onHideNotice}>
          <View style={styles.overlay}>
            <View style={styles.rescindedShell}>
              <Image source={challengeArt.paper} contentFit="cover" style={styles.rescindedPaper as ImageStyle} accessibilityLabel="Papel rasgado" />
              <View style={styles.rescindedTear} />
              <Pressable accessibilityRole="button" accessibilityLabel="Fechar aviso" onPress={onHideNotice} style={styles.noticeClose}>
                <Text style={styles.noticeCloseLabel}>×</Text>
              </Pressable>
              <Text style={styles.rescindedContractLabel}>C O N T R A T O</Text>
              <View style={styles.rescindedEmblem}>
                <Image source={challengeArt.tornSm} contentFit="contain" style={styles.rescindedEmblemArt as ImageStyle} />
              </View>
              <Text style={styles.rescindedStatus}>DESAFIO ENCERRADO</Text>
              <Text style={styles.rescindedTitle}>CONTRATO RESCINDIDO</Text>
              <Text style={styles.rescindedCopy}>{`A meta de ${pillarName[snapshot.notice.pillar]} não foi cumprida dentro do prazo.`}</Text>
              <View style={styles.rescindedPillarCard}>
                <Mark name="star" size={16} color={gold} />
                <View style={styles.rescindedPillarCopy}>
                  <Text style={styles.rescindedPillarName}>{pillarName[snapshot.notice.pillar].toUpperCase()}</Text>
                  <Text style={styles.rescindedPillarDate}>{`Prazo encerrado em ${formatChallengeDate(snapshot.notice.failedOn)}.`}</Text>
                </View>
              </View>
              <View style={styles.rescindedHistoryRow}>
                <Mark name="clock" size={12} color="#C8C2B8" />
                <Text style={styles.rescindedHistory}>Seu histórico permanece salvo.</Text>
              </View>
              <Pressable
                accessibilityRole="button"
                disabled={pending}
                onPress={onAcknowledge}
                style={({ pressed }) => [styles.rescindedButton, (pressed || pending) && styles.pressed]}>
                <Text style={styles.goldLabel}>ENTENDI</Text>
              </Pressable>
              <Image source={challengeArt.wax} contentFit="contain" style={styles.rescindedWax as ImageStyle} accessibilityLabel="Selo de cera quebrado" />
            </View>
          </View>
        </Modal>
      ) : null}
    </AppScreen>
  );
}

function Figure({ pillar, journey, size = 'default' }: { pillar: ChallengePillar; journey: JourneyId | null; size?: 'default' | 'track' }) {
  const source = figureFor(pillar, journey);
  const box = size === 'track' ? styles.figureTrack : styles.figure;
  if (!source) {
    return <View style={box} />;
  }
  return <Image source={source} contentFit="contain" style={box as ImageStyle} accessibilityLabel={pillarName[pillar]} />;
}

/** Escala leve das cápsulas do banner sem alterar altura do cartão. */
function heroCapsuleScale(width: number) {
  if (width >= 900) {
    return 1.06;
  }
  if (width >= 420) {
    return 1;
  }
  if (width >= 360) {
    return 0.94;
  }
  return 0.88;
}

function ContractHeroOverlays({ day, durationDays }: { day: number; durationDays: StoredChallengeDuration }) {
  const { width } = useWindowDimensions();
  const scale = heroCapsuleScale(width);
  /** Título discreto; dia bem mais alto/pesado — contraste da referência. */
  const titleSize = Math.round(9.5 * scale * 10) / 10;
  const daySize = Math.round(17.5 * scale * 10) / 10;
  const titlePadV = Math.max(4, Math.round(4.5 * scale));
  const titlePadH = Math.max(9, Math.round(10 * scale));
  const dayPadV = Math.max(6, Math.round(7.5 * scale));
  const dayPadH = Math.max(12, Math.round(14 * scale));

  return (
    <View style={[styles.heroCopy, styles.heroCopyPassive]}>
      <View
        style={[
          styles.heroTitleCapsule,
          { paddingHorizontal: titlePadH, paddingVertical: titlePadV },
        ]}>
        <Text
          style={[styles.heroTitleText, { fontSize: titleSize, letterSpacing: 0.65 * scale }]}
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={0.76}>
          CONTRATO COMIGO MESMO
        </Text>
      </View>
      <View
        style={[
          styles.heroDayCapsule,
          { paddingHorizontal: dayPadH, paddingVertical: dayPadV },
        ]}>
        <Text
          style={[styles.heroDayText, { fontSize: daySize, letterSpacing: 0.35 * scale }]}
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={0.76}>
          {`DIA ${day} DE ${durationDays}`}
        </Text>
      </View>
    </View>
  );
}

function ContractHeroCard({
  journey,
  day,
  durationDays,
}: {
  journey: JourneyId | null;
  day: number;
  durationDays: StoredChallengeDuration;
}) {
  return (
    <View style={styles.heroCard} accessibilityLabel={`Contrato comigo mesmo, dia ${day} de ${durationDays}`}>
      {journey ? (
        <Image
          source={banners[journey]}
          contentFit="cover"
          contentPosition="center"
          style={styles.heroImage as ImageStyle}
          accessibilityLabel={journey === 'womantime' ? 'Woman Time' : 'Man Time'}
        />
      ) : (
        <View style={styles.heroFallback} />
      )}
      <View style={styles.heroVeil} />
      <ContractHeroOverlays day={day} durationDays={durationDays} />
    </View>
  );
}

function OutlineAction({ icon, label, onPress }: { icon: string; label: string; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => [styles.outlineButton, pressed && styles.pressed]}>
      <Mark name={icon} size={16} />
      <Text style={styles.outlineLabel}>{label}</Text>
    </Pressable>
  );
}

function PillarTrackCard({
  item,
  journey,
  active,
  today,
  pending,
  onTodayPress,
}: {
  item: ChallengeCommitment;
  journey: JourneyId | null;
  active: ActiveChallenge;
  today: string;
  pending: boolean;
  onTodayPress: () => void;
}) {
  const status = pillarTodayStatus({
    status: active.status,
    obligations: active.obligations,
    checkins: active.checkins,
    pillar: item.pillar,
    today,
  });
  const marks = dayMarks(active.startsOn, active.durationDays, item.pillar, active.checkins);
  const doneCount = marks.filter(Boolean).length;
  const checkMessage = canCheckIn({
    status: active.status,
    startsOn: active.startsOn,
    endsOn: active.endsOn,
    pillar: item.pillar,
    obligations: active.obligations,
    checkins: active.checkins,
    today,
  });
  const canTapToday = !pending && checkMessage === '';

  return (
    <View style={styles.pillarCard}>
      <View style={styles.pillarBody}>
        <View style={styles.pillarFigureRing}>
          <Figure pillar={item.pillar} journey={journey} size="track" />
        </View>
        <View style={styles.pillarDivider} />
        <View style={styles.pillarCopy}>
          <View style={styles.pillarTitleRow}>
            <View style={styles.pillarTitleBlock}>
              <Text style={styles.pillarName}>{pillarName[item.pillar].toUpperCase()}</Text>
              <Text style={styles.pillarCommitment} numberOfLines={2}>{item.text}</Text>
            </View>
            {active.status === 'concluded' ? (
              <View style={styles.statusBadge} accessibilityLabel="Cumprido">
                <Mark name="check" size={12} color="#66EFAA" />
                <Text style={styles.fulfilledLabel}>Cumprido</Text>
              </View>
            ) : (
              <PillarStatusBadge status={status} />
            )}
          </View>
          <DaySquareGrid
            startsOn={active.startsOn}
            durationDays={active.durationDays}
            today={today}
            marks={marks}
            canTapToday={canTapToday}
            onTodayPress={onTodayPress}
            pillarLabel={pillarName[item.pillar]}
          />
          <Text style={[styles.pillarCounter, active.status === 'concluded' && styles.fulfilledLabel]}>{`${doneCount} / ${active.durationDays} dias`}</Text>
        </View>
      </View>
    </View>
  );
}

function PillarStatusBadge({ status }: { status: 'done' | 'pending' | 'free' }) {
  if (status === 'done') {
    return (
      <View style={styles.statusBadge} accessibilityLabel="Feito hoje">
        <View style={styles.statusDotDone}>
          <Mark name="check" size={10} color={ink} />
        </View>
        <Text style={styles.statusDoneLabel}>Feito hoje</Text>
      </View>
    );
  }
  if (status === 'pending') {
    return (
      <View style={styles.statusBadge} accessibilityLabel="Pendente hoje">
        <View style={styles.statusDotPending} />
        <Text style={styles.statusPendingLabel}>Pendente hoje</Text>
      </View>
    );
  }
  return (
    <View style={styles.statusBadge} accessibilityLabel="Sem obrigação hoje">
      <View style={styles.statusDotFree} />
      <Text style={styles.statusPendingLabel}>Sem obrigação hoje</Text>
    </View>
  );
}

function DaySquareGrid({
  startsOn,
  durationDays,
  today,
  marks,
  canTapToday,
  onTodayPress,
  pillarLabel,
}: {
  startsOn: string;
  durationDays: StoredChallengeDuration;
  today: string;
  marks: boolean[];
  canTapToday: boolean;
  onTodayPress: () => void;
  pillarLabel: string;
}) {
  const reduced = useReducedMotion();
  const [width, setWidth] = useState(0);
  const dates = datesBetween(startsOn, addDays(startsOn, durationDays - 1));
  const gap = 3;
  const columns = 7;
  /** Cap so tablets/wide cards never inflate squares into button-like tiles. */
  const maxSize = 20;
  const minSize = 14;
  const raw = width > 0 ? Math.floor((width - gap * (columns - 1)) / columns) : 18;
  const size = Math.max(minSize, Math.min(maxSize, raw));

  return (
    <View
      style={[styles.dayGrid, { gap }]}
      onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
      accessibilityLabel={`Grade de ${durationDays} dias de ${pillarLabel}`}>
      {dates.map((date, index) => {
        const dayNumber = index + 1;
        const done = Boolean(marks[index]);
        const isToday = date === today;
        const isFuture = date > today;
        const milestone = isChallengeMilestoneDay(dayNumber, durationDays);
        const showStar = milestone && (!isToday || done);
        const square = (
          <DaySquare
            size={size}
            dayNumber={dayNumber}
            done={done}
            isToday={isToday}
            isFuture={isFuture}
            showStar={showStar}
            milestone={milestone}
            reducedMotion={reduced}
          />
        );
        if (isToday) {
          return (
            <Pressable
              key={date}
              accessibilityRole="button"
              accessibilityLabel={
                done
                  ? `${pillarLabel}, dia ${dayNumber}, feito hoje`
                  : canTapToday
                    ? `${pillarLabel}, dia ${dayNumber}, registrar check-in`
                    : `${pillarLabel}, dia ${dayNumber}, pendente`
              }
              disabled={!canTapToday}
              onPress={onTodayPress}
              hitSlop={6}
              style={{ width: size, height: size }}>
              {square}
            </Pressable>
          );
        }
        return (
          <View key={date} style={{ width: size, height: size }} importantForAccessibility="no-hide-descendants">
            {square}
          </View>
        );
      })}
    </View>
  );
}

function DaySquare({
  size,
  dayNumber,
  done,
  isToday,
  isFuture,
  showStar,
  milestone,
  reducedMotion,
}: {
  size: number;
  dayNumber: number;
  done: boolean;
  isToday: boolean;
  isFuture: boolean;
  showStar: boolean;
  milestone: boolean;
  reducedMotion: boolean;
}) {
  const radius = Math.max(3, Math.round(size * 0.2));
  const completed = done;
  const todayPending = isToday && !done;
  const markSize = Math.max(8, Math.round(size * 0.48));
  const numberSize = Math.max(8, Math.round(size * 0.48));
  const webMotion =
    Platform.OS === 'web' && !reducedMotion
      ? ({ transition: 'box-shadow 220ms ease, background-color 180ms ease' } as ViewStyle)
      : null;

  return (
    <View
      style={[
        styles.daySquare,
        webMotion,
        {
          width: size,
          height: size,
          borderRadius: radius,
        },
        completed && styles.daySquareDone,
        completed && milestone && styles.daySquareMilestoneDone,
        todayPending && styles.daySquareToday,
        !completed && !todayPending && styles.daySquareIdle,
        isFuture && styles.daySquareFuture,
      ]}>
      {completed && !showStar ? <Mark name="check" size={markSize} color={ink} /> : null}
      {showStar ? <Mark name="spark" size={markSize} color={completed ? ink : 'rgba(230,210,174,0.55)'} /> : null}
      {!completed && !showStar ? (
        <Text
          style={[
            styles.dayNumber,
            { fontSize: numberSize, lineHeight: numberSize + 1 },
            todayPending && styles.dayNumberToday,
            isFuture && styles.dayNumberFuture,
          ]}>
          {dayNumber}
        </Text>
      ) : null}
      {todayPending && milestone ? (
        <View style={styles.dayStarHint}>
          <Mark name="spark" size={Math.max(6, Math.round(size * 0.3))} color="rgba(230,210,174,0.45)" />
        </View>
      ) : null}
    </View>
  );
}

function FrequencyEditor({ commitment, onChange }: { commitment: ChallengeCommitment; onChange: (frequency: ChallengeCommitment['frequency']) => void }) {
  const kind = commitment.frequency.kind;
  return (
    <View>
      <View style={styles.freqRow}>
        {([['daily', 'Todos os dias'], ['weekdays', 'Dias'], ['weekly', 'Semana'], ['deadline', 'Prazo']] as const).map(([id, label]) => (
          <Pressable key={id} accessibilityRole="button" accessibilityState={{ selected: kind === id }} onPress={() => {
            if (id === 'daily') onChange({ kind: 'daily' });
            if (id === 'weekdays') onChange({ kind: 'weekdays', days: commitment.frequency.kind === 'weekdays' ? commitment.frequency.days : [] });
            if (id === 'weekly') onChange({ kind: 'weekly', times: commitment.frequency.kind === 'weekly' ? commitment.frequency.times : 3 });
            if (id === 'deadline') onChange({ kind: 'deadline', date: commitment.frequency.kind === 'deadline' ? commitment.frequency.date : '' });
          }} style={[styles.freq, kind === id && styles.freqOn]}>
            <Text style={styles.freqLabel}>{label}</Text>
          </Pressable>
        ))}
      </View>
      {commitment.frequency.kind === 'weekdays' ? (
        <View style={styles.freqRow}>
          {weekMarks.map((mark, index) => {
            const selected = commitment.frequency.kind === 'weekdays' && commitment.frequency.days.includes(index);
            return (
              <Pressable key={weekNames[index]} accessibilityRole="button" accessibilityLabel={weekNames[index]} accessibilityState={{ selected }} onPress={() => {
                if (commitment.frequency.kind !== 'weekdays') return;
                const days = selected ? commitment.frequency.days.filter((day) => day !== index) : [...commitment.frequency.days, index];
                onChange({ kind: 'weekdays', days });
              }} style={[styles.dayChip, selected && styles.dayChipOn]}>
                <Text style={[styles.freqLabel, selected && styles.modeLabelOn]}>{mark}</Text>
              </Pressable>
            );
          })}
        </View>
      ) : null}
      {commitment.frequency.kind === 'weekly' ? (
        <View style={styles.freqRow}>
          <Pressable accessibilityRole="button" accessibilityLabel="Diminuir meta semanal" onPress={() => commitment.frequency.kind === 'weekly' && onChange({ kind: 'weekly', times: Math.max(1, commitment.frequency.times - 1) })} style={styles.dayChip}><Text style={styles.freqLabel}>-</Text></Pressable>
          <Text style={styles.freqLabel}>{`${commitment.frequency.times} vezes por semana`}</Text>
          <Pressable accessibilityRole="button" accessibilityLabel="Aumentar meta semanal" onPress={() => commitment.frequency.kind === 'weekly' && onChange({ kind: 'weekly', times: Math.min(7, commitment.frequency.times + 1) })} style={styles.dayChip}><Text style={styles.freqLabel}>+</Text></Pressable>
        </View>
      ) : null}
      {commitment.frequency.kind === 'deadline' ? (
        <TextInput accessibilityLabel="Data do prazo" value={commitment.frequency.date} onChangeText={(value) => onChange({ kind: 'deadline', date: value })} placeholder="AAAA-MM-DD" placeholderTextColor="#8C8882" style={styles.input} />
      ) : null}
    </View>
  );
}

function historyWhen(item: ChallengeHistoryItem) {
  return item.closedAt ? formatChallengeDate(item.closedAt.slice(0, 10)) : formatChallengeDate(item.startsOn);
}

function RecentHistoryRow({ item, onPress }: { item: ChallengeHistoryItem; onPress: () => void }) {
  const rescinded = item.status === 'rescinded';
  const when = historyWhen(item);
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={[styles.historyRow, rescinded ? styles.historyRowRed : styles.historyRowGold]}>
      <Image
        source={rescinded ? challengeArt.tornSm : challengeArt.trophySm}
        contentFit="contain"
        style={styles.historyRowArt as ImageStyle}
        accessibilityLabel={rescinded ? 'Contrato rasgado' : 'Troféu'}
      />
      <View style={styles.editCopy}>
        <Text style={styles.historyTitle}>{`Desafio de ${item.durationDays} dias`}</Text>
        <Text style={[styles.historyMeta, rescinded ? styles.historyMetaRed : styles.historyMetaGreen]}>
          {rescinded ? `Rescindido em ${when}` : `Conquistado em ${when}`}
        </Text>
      </View>
      {rescinded ? null : <HistorySealMark contractId={item.id} />}
    </Pressable>
  );
}

function HistoryListRow({
  item,
  tone,
  onPress,
}: {
  item: ChallengeHistoryItem;
  tone: 'concluded' | 'rescinded';
  onPress: () => void;
}) {
  const when = historyWhen(item);
  const rescinded = tone === 'rescinded';
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={[styles.historyListRow, rescinded ? styles.historyListRowRed : styles.historyListRowGold]}>
      <Image
        source={rescinded ? challengeArt.tornSm : challengeArt.trophySm}
        contentFit="contain"
        style={styles.historyListArt as ImageStyle}
        accessibilityLabel={rescinded ? 'Contrato rasgado' : 'Troféu'}
      />
      <View style={styles.editCopy}>
        <Text style={styles.historyTitle}>{`Desafio de ${item.durationDays} dias`}</Text>
        <Text style={styles.historyListMeta}>
          {rescinded
            ? `${item.durationDays} dias · Rescindido em ${when}`
            : `${item.durationDays} dias · Concluído em ${when}`}
        </Text>
      </View>
      <View style={[styles.statusPill, rescinded ? styles.statusPillRed : styles.statusPillGreen]}>
        <Text style={styles.statusPillLabel}>{rescinded ? '✕ Rescindido' : '✓ Concluído'}</Text>
      </View>
    </Pressable>
  );
}

/** CSS touch-action is web-only; RN ViewStyle typings omit it. */
const padWebStyle = { touchAction: 'none' } as ViewStyle;

const styles = StyleSheet.create({
  header: { minHeight: 36, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  back: { width: 72, height: 32, alignItems: 'flex-start', justifyContent: 'center' },
  modality: {
    flex: 1,
    color: '#F3EFE8',
    fontFamily: fonts.display,
    fontSize: 13,
    letterSpacing: 1,
    textAlign: 'center',
  },
  premium: { borderRadius: 999, backgroundColor: gold, paddingHorizontal: 8, paddingVertical: 3 },
  premiumText: { color: ink, fontFamily: fonts.display, fontSize: 10, letterSpacing: 0.6 },
  premiumOutline: {
    minWidth: 72,
    alignItems: 'center',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: gold,
    backgroundColor: 'rgba(8,7,6,0.55)',
    paddingHorizontal: 9,
    paddingVertical: 4,
  },
  premiumOutlineText: { color: gold, fontFamily: fonts.display, fontSize: 10, letterSpacing: 0.8 },
  headerSpace: { width: 72 },
  titleBlock: { marginTop: 8, gap: 2 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  title: { color: gold, fontFamily: fonts.display, fontSize: 34, letterSpacing: 0.5 },
  titleSubtitle: { marginLeft: 36, color: '#F3EFE8', fontFamily: fonts.text, fontSize: 14, lineHeight: 18 },
  heroCard: {
    marginTop: 12,
    minHeight: 118,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(230,210,174,0.72)',
    overflow: 'hidden',
    backgroundColor: '#100E0C',
    justifyContent: 'flex-end',
  },
  heroImage: { ...StyleSheet.absoluteFill, width: '100%', height: '100%' },
  heroFallback: { ...StyleSheet.absoluteFill, backgroundColor: '#14110E' },
  heroVeil: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'transparent',
    experimental_backgroundImage: 'linear-gradient(90deg, rgba(5,5,5,0.88) 0%, rgba(5,5,5,0.55) 42%, rgba(5,5,5,0.18) 100%)',
  },
  heroCopy: {
    alignSelf: 'flex-start',
    alignItems: 'flex-start',
    maxWidth: '78%',
    marginTop: 'auto',
    paddingLeft: 12,
    paddingRight: 10,
    paddingBottom: 12,
    paddingTop: 0,
    gap: 7,
  },
  heroCopyPassive: {
    pointerEvents: 'none',
  },
  heroTitleCapsule: {
    alignSelf: 'flex-start',
    borderRadius: 999,
    borderWidth: 1,
    borderColor: 'rgba(236, 214, 170, 0.95)',
    backgroundColor: 'rgba(10, 8, 7, 0.44)',
  },
  heroTitleText: {
    color: '#FFFFFF',
    fontFamily: fonts.montserratSemiBold,
    textTransform: 'uppercase',
    textAlign: 'left',
  },
  heroDayCapsule: {
    alignSelf: 'flex-start',
    borderRadius: 999,
    backgroundColor: '#E28F2A',
    experimental_backgroundImage: 'linear-gradient(98deg, #FFE39A 0%, #F6C45A 28%, #E99832 62%, #D47818 100%)',
    boxShadow: '0 0 10px rgba(255, 196, 90, 0.72), 0 0 22px rgba(232, 150, 40, 0.55)',
  },
  heroDayText: {
    color: '#FFFFFF',
    fontFamily: fonts.montserratExtraBold,
    textTransform: 'uppercase',
    textAlign: 'left',
  },
  dailySummary: {
    marginTop: 10,
    color: gold,
    fontFamily: fonts.display,
    fontSize: 12,
    letterSpacing: 0.6,
  },
  dailySummaryDone: { fontSize: 15, lineHeight: 20, letterSpacing: 0.8 },
  closingNote: { marginTop: 3, color: '#BAB7B2', fontFamily: fonts.text, fontSize: 12, lineHeight: 17 },
  fulfilledLabel: { color: '#66EFAA', fontFamily: fonts.text, fontSize: 11 },
  pillarCard: {
    marginTop: 10,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(230,210,174,0.55)',
    backgroundColor: 'rgba(10,9,8,0.94)',
    paddingVertical: 10,
    paddingHorizontal: 10,
  },
  pillarBody: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  pillarFigureRing: {
    width: 58,
    height: 58,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: 'rgba(120,170,220,0.35)',
    backgroundColor: 'rgba(8,12,18,0.9)',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    marginTop: 2,
  },
  figureTrack: { width: 48, height: 48 },
  pillarDivider: { width: StyleSheet.hairlineWidth, alignSelf: 'stretch', backgroundColor: 'rgba(230,210,174,0.32)', marginVertical: 2 },
  pillarCopy: { flex: 1, gap: 6, minWidth: 0 },
  pillarTitleRow: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 6 },
  pillarTitleBlock: { flex: 1, gap: 2, minWidth: 0 },
  pillarName: { color: gold, fontFamily: fonts.display, fontSize: 12, letterSpacing: 0.7 },
  pillarCommitment: { color: '#F3EFE8', fontFamily: fonts.text, fontSize: 12, lineHeight: 16 },
  statusBadge: { flexDirection: 'row', alignItems: 'center', gap: 4, flexShrink: 0, marginTop: 1 },
  statusDotPending: {
    width: 9,
    height: 9,
    borderRadius: 999,
    borderWidth: 1.3,
    borderColor: 'rgba(200,194,184,0.75)',
    backgroundColor: 'transparent',
  },
  statusDotFree: {
    width: 9,
    height: 9,
    borderRadius: 999,
    borderWidth: 1.1,
    borderColor: 'rgba(200,194,184,0.4)',
    backgroundColor: 'transparent',
  },
  statusDotDone: {
    width: 11,
    height: 11,
    borderRadius: 999,
    backgroundColor: gold,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statusPendingLabel: { color: '#B7B1A8', fontFamily: fonts.text, fontSize: 10 },
  statusDoneLabel: { color: gold, fontFamily: fonts.text, fontSize: 10 },
  dayGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    width: '100%',
    maxWidth: 7 * 20 + 6 * 3,
    alignSelf: 'flex-start',
  },
  daySquare: {
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    overflow: 'hidden',
  },
  daySquareDone: {
    backgroundColor: gold,
    borderColor: gold,
  },
  daySquareMilestoneDone: {
    boxShadow: '0 0 8px rgba(230,210,174,0.5)',
  },
  daySquareToday: {
    backgroundColor: '#0A0908',
    borderColor: gold,
    borderWidth: 1.6,
    boxShadow: '0 0 8px rgba(230,210,174,0.42)',
  },
  daySquareIdle: {
    backgroundColor: '#0A0908',
    borderColor: 'rgba(230,210,174,0.38)',
  },
  daySquareFuture: {
    backgroundColor: '#080706',
    borderColor: 'rgba(230,210,174,0.28)',
  },
  dayNumber: { color: '#C8C2B8', fontFamily: fonts.display, letterSpacing: 0.1, textAlign: 'center' },
  dayNumberToday: { color: gold },
  dayNumberFuture: { color: 'rgba(200,194,184,0.65)' },
  dayStarHint: { position: 'absolute', right: 0, bottom: 0, opacity: 0.85 },
  pillarCounter: {
    alignSelf: 'flex-end',
    color: '#C8C2B8',
    fontFamily: fonts.text,
    fontSize: 10,
    marginTop: 2,
  },
  outlineRow: { marginTop: 14, flexDirection: 'row', gap: 10 },
  outlineButton: {
    flex: 1,
    minHeight: 48,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(230,210,174,0.75)',
    backgroundColor: 'rgba(8,7,6,0.92)',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 10,
  },
  outlineLabel: { color: gold, fontFamily: fonts.display, fontSize: 12, letterSpacing: 0.6 },
  replaceLink: { marginTop: 10, alignSelf: 'center', minHeight: 36, justifyContent: 'center', paddingHorizontal: 8 },
  replaceLinkLabel: { color: '#9A958C', fontFamily: fonts.text, fontSize: 12, textDecorationLine: 'underline' },
  trackFootnote: { marginTop: 8, color: '#8C8882', fontFamily: fonts.text, fontSize: 11, lineHeight: 15 },
  bannerShell: {
    marginTop: 12,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(230,210,174,0.72)',
    boxShadow: '0 0 18px rgba(230,210,174,0.28)',
    overflow: 'hidden',
  },
  banner: {
    width: '100%',
    aspectRatio: 1400 / 269,
    minHeight: 108,
    maxHeight: 168,
    backgroundColor: '#14110E',
    overflow: 'hidden',
  },
  bannerImage: { width: '100%', height: '100%' },
  bannerVeil: {
    ...StyleSheet.absoluteFill,
    borderWidth: 1,
    borderColor: 'rgba(230,210,174,0.18)',
    backgroundColor: 'rgba(0,0,0,0.04)',
  },
  dayBadge: {
    position: 'absolute',
    right: 10,
    bottom: 10,
    borderRadius: 999,
    backgroundColor: 'rgba(12,11,10,0.72)',
    borderWidth: 1,
    borderColor: line,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  dayBadgeText: { color: '#F3EFE8', fontFamily: fonts.text, fontSize: 12 },
  trackLead: { marginTop: -2, color: '#B7B1A8', fontFamily: fonts.text, fontSize: 13 },
  sectionRow: { marginTop: 16, flexDirection: 'row', alignItems: 'center', gap: 8 },
  section: { color: gold, fontFamily: fonts.display, fontSize: 13, letterSpacing: 0.8 },
  homeRow: { marginTop: 10, flexDirection: 'row', gap: 8 },
  homeCard: {
    flex: 1,
    minHeight: 150,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(230,210,174,0.55)',
    backgroundColor: 'rgba(8,7,6,0.94)',
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: 12,
    paddingBottom: 12,
    paddingHorizontal: 6,
    gap: 8,
    overflow: 'hidden',
    boxShadow: '0 0 14px rgba(230,210,174,0.16)',
  },
  homeCardGlowTop: {
    position: 'absolute',
    top: 0,
    left: 8,
    right: 8,
    height: 2,
    borderRadius: 2,
    backgroundColor: 'rgba(230,210,174,0.55)',
  },
  homeCardGlowBottom: {
    position: 'absolute',
    bottom: 0,
    left: 8,
    right: 8,
    height: 2,
    borderRadius: 2,
    backgroundColor: 'rgba(230,210,174,0.35)',
  },
  figure: { width: 78, height: 86 },
  homeName: { color: '#F7F4EF', fontFamily: fonts.display, fontSize: 12, letterSpacing: 0.8, textAlign: 'center' },
  homeText: { color: '#C8C2B8', fontFamily: fonts.text, fontSize: 11, lineHeight: 14, textAlign: 'center' },
  durationBlock: { marginTop: 10, gap: 10 },
  durationHintRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  durationHintLine: { flex: 1, height: StyleSheet.hairlineWidth, backgroundColor: 'rgba(230,210,174,0.55)' },
  durationHint: {
    color: '#C8C2B8',
    fontFamily: fonts.text,
    fontSize: 12,
    fontStyle: 'italic',
    textAlign: 'center',
  },
  durationRow: { flexDirection: 'row', gap: 8 },
  duration: {
    flex: 1,
    minHeight: 36,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: 'rgba(230,210,174,0.7)',
    backgroundColor: 'rgba(8,7,6,0.9)',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  durationOn: {
    backgroundColor: gold,
    borderColor: gold,
    boxShadow: '0 0 14px rgba(230,210,174,0.45)',
  },
  durationLabel: { color: '#F3EFE8', fontFamily: fonts.display, fontSize: 12, letterSpacing: 0.2 },
  durationLabelOn: { color: ink },
  durationTrack: {
    marginTop: 2,
    marginHorizontal: 10,
    height: 22,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    position: 'relative',
  },
  durationTrackLine: {
    position: 'absolute',
    left: 8,
    right: 8,
    height: 1.5,
    borderRadius: 2,
    backgroundColor: 'rgba(230,210,174,0.7)',
  },
  durationDotHit: {
    width: 28,
    height: 28,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 1,
  },
  durationDot: {
    width: 11,
    height: 11,
    borderRadius: 999,
    borderWidth: 1.5,
    borderColor: gold,
    backgroundColor: '#050505',
  },
  durationDotOn: {
    backgroundColor: gold,
    boxShadow: '0 0 10px rgba(230,210,174,0.75)',
  },
  rule: {
    marginTop: 14,
    minHeight: 40,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(230,210,174,0.55)',
    backgroundColor: 'rgba(10,9,8,0.94)',
    paddingHorizontal: 12,
    paddingVertical: 8,
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center',
  },
  ruleText: { flex: 1, color: '#F3EFE8', fontFamily: fonts.text, fontSize: 11, lineHeight: 15 },
  goldButton: {
    marginTop: 14,
    minHeight: 52,
    borderRadius: 999,
    backgroundColor: gold,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  ctaButton: {
    backgroundColor: '#E8C88E',
    boxShadow: '0 0 22px rgba(230,210,174,0.42)',
  },
  playButton: { flexDirection: 'row', gap: 8 },
  goldLabel: {
    color: ink,
    fontFamily: fonts.display,
    fontSize: 14,
    letterSpacing: 0.6,
    textAlign: 'center',
  },
  pressed: { opacity: 0.74 },
  note: { marginTop: 14, color: '#C8C2B8', fontFamily: fonts.text, fontSize: 14, lineHeight: 20 },
  warning: { marginTop: 10, color: red, fontFamily: fonts.text, fontSize: 12, lineHeight: 16 },
  screenTitle: { marginTop: 8, color: '#F7F4EF', fontFamily: fonts.display, fontSize: 26, letterSpacing: 0.4 },
  lead: { marginTop: 4, color: '#B7B1A8', fontFamily: fonts.text, fontSize: 14, lineHeight: 18 },
  editCard: { marginTop: 10, borderRadius: 16, borderWidth: 1, borderColor: line, backgroundColor: card, padding: 10, flexDirection: 'row', gap: 8, alignItems: 'center' },
  editCopy: { flex: 1, gap: 4 },
  editTitle: { color: '#F3EFE8', fontFamily: fonts.display, fontSize: 13, letterSpacing: 0.4 },
  example: { color: '#8C8882', fontFamily: fonts.text, fontSize: 12, lineHeight: 16 },
  pencil: { alignItems: 'center', gap: 2, minWidth: 42 },
  pencilLabel: { color: gold, fontFamily: fonts.text, fontSize: 10 },
  freqRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 4, marginTop: 4 },
  freq: { borderRadius: 999, borderWidth: 1, borderColor: line, paddingHorizontal: 6, paddingVertical: 3 },
  freqOn: { backgroundColor: 'rgba(230, 210, 174, 0.18)' },
  freqLabel: { color: gold, fontFamily: fonts.text, fontSize: 10 },
  dayChip: { width: 24, height: 24, borderRadius: 12, borderWidth: 1, borderColor: line, alignItems: 'center', justifyContent: 'center' },
  dayChipOn: { backgroundColor: gold },
  paper: { borderRadius: 16, borderWidth: 1, borderColor: line, backgroundColor: card, paddingHorizontal: 12, paddingVertical: 8, gap: 2 },
  clauseTitle: { marginTop: 6, color: gold, fontFamily: fonts.display, fontSize: 11, letterSpacing: 0.5 },
  clause: { color: '#E7E1D8', fontFamily: fonts.text, fontSize: 12, lineHeight: 16 },
  attention: { marginTop: 8, color: red, fontFamily: fonts.text, fontSize: 12, lineHeight: 16 },
  modeRow: { flexDirection: 'row', gap: 8 },
  mode: { flex: 1, minHeight: 36, borderRadius: 999, borderWidth: 1, borderColor: line, alignItems: 'center', justifyContent: 'center' },
  modeOn: { backgroundColor: gold },
  modeLabel: { color: '#F3EFE8', fontFamily: fonts.display, fontSize: 12 },
  modeLabelOn: { color: ink },
  pad: { height: 96, marginTop: 8, borderRadius: 12, borderWidth: 1, borderColor: line, backgroundColor: '#080807', overflow: 'hidden' },
  padNote: { color: '#8C8882', fontFamily: fonts.text, textAlign: 'center', marginTop: 48 },
  input: { minHeight: 42, borderRadius: 12, borderWidth: 1, borderColor: line, color: '#F3EFE8', fontFamily: fonts.text, paddingHorizontal: 12 },
  signatureText: { color: gold, fontFamily: fonts.text, fontSize: 20, lineHeight: 26 },
  accept: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 6 },
  box: { width: 16, height: 16, borderRadius: 4, borderWidth: 1, borderColor: gold },
  boxOn: { backgroundColor: gold },
  acceptLabel: { color: '#F3EFE8', fontFamily: fonts.text, fontSize: 13 },
  signRow: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  clear: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 8 },
  clearLabel: { color: '#C8C2B8', fontFamily: fonts.text, fontSize: 13 },
  signButton: { flex: 1, minHeight: 48, borderRadius: 999, backgroundColor: gold, alignItems: 'center', justifyContent: 'center' },
  dayLabel: { marginTop: 8, color: gold, fontFamily: fonts.display, fontSize: 14, letterSpacing: 0.6 },
  trackCard: { marginTop: 10, borderRadius: 16, borderWidth: 1, borderColor: line, backgroundColor: card, padding: 10, flexDirection: 'row', gap: 8 },
  trackCopy: { flex: 1 },
  trackPillar: { color: gold, fontFamily: fonts.display, fontSize: 12, letterSpacing: 0.6 },
  trackText: { color: '#F3EFE8', fontFamily: fonts.text, fontSize: 13, lineHeight: 17 },
  dots: { marginTop: 8, flexDirection: 'row', flexWrap: 'wrap', gap: 4 },
  dot: { width: 9, height: 9, borderRadius: 5, borderWidth: 1, borderColor: 'rgba(243,239,232,0.45)' },
  dotOn: { backgroundColor: green, borderColor: green },
  actionRow: { marginTop: 12, flexDirection: 'row', gap: 8 },
  square: { flex: 1, minHeight: 92, borderRadius: 16, borderWidth: 1, borderColor: line, backgroundColor: card, alignItems: 'center', justifyContent: 'center', gap: 6, padding: 6 },
  squareLabel: { color: '#F3EFE8', fontFamily: fonts.display, fontSize: 11, lineHeight: 13, textAlign: 'center' },
  countRow: { marginTop: 14, flexDirection: 'row', gap: 10 },
  countCard: {
    flex: 1,
    minHeight: 168,
    borderRadius: 18,
    borderWidth: 1.5,
    backgroundColor: 'rgba(8,7,6,0.96)',
    paddingTop: 14,
    paddingBottom: 12,
    paddingHorizontal: 10,
    gap: 4,
    alignItems: 'center',
    overflow: 'hidden',
  },
  countGold: {
    borderColor: 'rgba(230,210,174,0.85)',
    boxShadow: '0 0 18px rgba(230,210,174,0.28)',
  },
  countDanger: {
    borderColor: 'rgba(214,69,69,0.85)',
    boxShadow: '0 0 18px rgba(214,69,69,0.28)',
  },
  countGlowGold: {
    position: 'absolute',
    top: -20,
    width: 90,
    height: 90,
    borderRadius: 999,
    backgroundColor: 'rgba(230,210,174,0.16)',
  },
  countGlowRed: {
    position: 'absolute',
    top: -20,
    width: 90,
    height: 90,
    borderRadius: 999,
    backgroundColor: 'rgba(214,69,69,0.16)',
  },
  countArt: { width: 58, height: 58, marginBottom: 2 },
  countLabel: { color: '#F3EFE8', fontFamily: fonts.display, fontSize: 11, lineHeight: 14, letterSpacing: 0.4, textAlign: 'center' },
  countLabelGold: { color: gold },
  countLabelRed: { color: '#F0C4C0' },
  countValue: { marginTop: 2, color: gold, fontFamily: fonts.display, fontSize: 34, lineHeight: 36 },
  countValueDanger: { color: red },
  historyTitleRow: { marginTop: 8, flexDirection: 'row', alignItems: 'center', gap: 8 },
  historyScreenTitle: { color: '#F7F4EF', fontFamily: fonts.display, fontSize: 24, letterSpacing: 0.4, flexShrink: 1 },
  historyScreenTitleGold: { color: gold },
  historyLead: { marginTop: 6, color: '#B7B1A8', fontFamily: fonts.text, fontSize: 13, lineHeight: 18 },
  historyLeadCenter: { marginTop: 4, marginBottom: 8, color: '#B7B1A8', fontFamily: fonts.text, fontSize: 13, lineHeight: 18, textAlign: 'center' },
  historyHero: { marginTop: 8, alignItems: 'center', justifyContent: 'center', minHeight: 150 },
  historyHeroGlowGold: {
    position: 'absolute',
    width: 160,
    height: 160,
    borderRadius: 999,
    backgroundColor: 'rgba(230,210,174,0.14)',
  },
  historyHeroGlowRed: {
    position: 'absolute',
    width: 160,
    height: 160,
    borderRadius: 999,
    backgroundColor: 'rgba(214,69,69,0.16)',
  },
  historyHeroArt: { width: 132, height: 132 },
  historyHeroTitle: { marginTop: 4, textAlign: 'center', alignSelf: 'center' },
  noteCenter: { marginTop: 18, color: '#C8C2B8', fontFamily: fonts.text, fontSize: 14, lineHeight: 20, textAlign: 'center' },
  historyRow: {
    marginTop: 8,
    borderRadius: 14,
    borderWidth: 1,
    backgroundColor: card,
    padding: 10,
    flexDirection: 'row',
    gap: 10,
    alignItems: 'center',
  },
  historyRowGold: { borderColor: 'rgba(230,210,174,0.55)' },
  historyRowRed: { borderColor: 'rgba(214,69,69,0.65)', backgroundColor: 'rgba(42,10,14,0.55)' },
  historyRowArt: { width: 36, height: 36 },
  historyTitle: { color: '#F3EFE8', fontFamily: fonts.display, fontSize: 14 },
  historyMeta: { fontFamily: fonts.text, fontSize: 12 },
  historyMetaGreen: { color: green },
  historyMetaRed: { color: redSoft },
  historyListRow: {
    marginTop: 8,
    borderRadius: 14,
    borderWidth: 1,
    backgroundColor: card,
    paddingVertical: 10,
    paddingHorizontal: 10,
    flexDirection: 'row',
    gap: 10,
    alignItems: 'center',
  },
  historyListRowGold: { borderColor: 'rgba(230,210,174,0.7)' },
  historyListRowRed: { borderColor: 'rgba(214,69,69,0.7)', backgroundColor: 'rgba(42,10,14,0.45)' },
  historyListArt: { width: 40, height: 40 },
  historyListMeta: { color: '#9A958C', fontFamily: fonts.text, fontSize: 12 },
  statusPill: { borderRadius: 999, paddingHorizontal: 8, paddingVertical: 5 },
  statusPillGreen: { backgroundColor: '#1F8A4C' },
  statusPillRed: { backgroundColor: '#A32632' },
  statusPillLabel: { color: '#F7F4EF', fontFamily: fonts.display, fontSize: 11, letterSpacing: 0.2 },
  overlay: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(0,0,0,0.78)', alignItems: 'center', justifyContent: 'center', padding: 18 },
  dialog: { width: '100%', maxWidth: 420, borderRadius: 18, borderWidth: 1, borderColor: line, backgroundColor: '#100E0C', padding: 16 },
  editor: { marginTop: 10, minHeight: 90, borderRadius: 12, borderWidth: 1, borderColor: line, color: '#F3EFE8', fontFamily: fonts.text, padding: 10, textAlignVertical: 'top' },
  counter: { marginTop: 6, color: '#8C8882', fontFamily: fonts.text, fontSize: 12, textAlign: 'right' },
  rescindedShell: {
    width: '100%',
    maxWidth: 360,
    minHeight: 460,
    borderRadius: 18,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(163,38,50,0.65)',
    backgroundColor: '#1A0C0E',
    paddingHorizontal: 18,
    paddingTop: 14,
    paddingBottom: 22,
    alignItems: 'center',
  },
  rescindedPaper: { ...StyleSheet.absoluteFill, opacity: 0.55 },
  rescindedTear: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: '48%',
    width: 3,
    marginLeft: -1.5,
    backgroundColor: 'rgba(0,0,0,0.55)',
    boxShadow: '0 0 10px rgba(0,0,0,0.65)',
  },
  noticeClose: {
    position: 'absolute',
    top: 8,
    right: 8,
    zIndex: 2,
    minWidth: 36,
    minHeight: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  noticeCloseLabel: { color: '#F7F4EF', fontFamily: fonts.display, fontSize: 26, lineHeight: 28 },
  rescindedContractLabel: {
    marginTop: 8,
    color: '#D7D0C6',
    fontFamily: fonts.textMedium,
    fontSize: 12,
    letterSpacing: 4,
    textAlign: 'center',
  },
  rescindedEmblem: {
    marginTop: 12,
    width: 72,
    height: 72,
    borderRadius: 999,
    borderWidth: 2,
    borderColor: 'rgba(214,69,69,0.9)',
    backgroundColor: 'rgba(90,14,20,0.92)',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    boxShadow: '0 0 16px rgba(214,69,69,0.35)',
  },
  rescindedEmblemArt: { width: 46, height: 46 },
  rescindedStatus: {
    marginTop: 14,
    color: red,
    fontFamily: fonts.display,
    fontSize: 13,
    letterSpacing: 1.2,
    textAlign: 'center',
  },
  rescindedTitle: {
    marginTop: 4,
    color: '#F7F4EF',
    fontFamily: fonts.display,
    fontSize: 28,
    lineHeight: 30,
    letterSpacing: 0.4,
    textAlign: 'center',
  },
  rescindedCopy: {
    marginTop: 8,
    color: '#F3EFE8',
    fontFamily: fonts.text,
    fontSize: 14,
    lineHeight: 20,
    textAlign: 'center',
    maxWidth: 280,
  },
  rescindedPillarCard: {
    marginTop: 14,
    width: '100%',
    borderRadius: 999,
    borderWidth: 1,
    borderColor: 'rgba(214,69,69,0.55)',
    backgroundColor: 'rgba(72,12,18,0.88)',
    paddingVertical: 10,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    boxShadow: '0 0 14px rgba(214,69,69,0.28)',
  },
  rescindedPillarCopy: { flex: 1, gap: 2 },
  rescindedPillarName: { color: '#F7F4EF', fontFamily: fonts.display, fontSize: 14, letterSpacing: 0.6 },
  rescindedPillarDate: { color: '#D7D0C6', fontFamily: fonts.text, fontSize: 12 },
  rescindedHistoryRow: { marginTop: 12, flexDirection: 'row', alignItems: 'center', gap: 6 },
  rescindedHistory: { color: '#C8C2B8', fontFamily: fonts.text, fontSize: 12 },
  rescindedButton: {
    marginTop: 16,
    width: '100%',
    minHeight: 50,
    borderRadius: 14,
    ...goldFill,
    alignItems: 'center',
    justifyContent: 'center',
    boxShadow: '0 0 18px rgba(230,210,174,0.35)',
  },
  rescindedWax: {
    position: 'absolute',
    right: 10,
    bottom: 10,
    width: 64,
    height: 64,
    opacity: 0.95,
  },
});
