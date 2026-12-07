import { Image, type ImageStyle } from 'expo-image';
import { createElement, useEffect, useRef, useState, type ReactNode } from 'react';
import { Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, useWindowDimensions, View, type GestureResponderEvent, type ViewStyle } from 'react-native';

import { DayPlanet } from '@/components/day-planet';
import { AppScreen } from '@/components/app-screen';
import { fonts } from '@/constants/theme';
import type { ActiveChallenge, ChallengeHistoryItem, ChallengeSnapshot } from '@/lib/desafios-api';
import {
  CHALLENGE_DURATIONS,
  COMMITMENT_LIMIT,
  PILLARS,
  appendSignaturePoint,
  buildObligations,
  canCheckIn,
  contractDayNumber,
  contractSpan,
  dayMarks,
  durationChoices,
  dueReminders,
  formatChallengeDate,
  obligationSummary,
  signatureIsValid,
  type ChallengeCommitment,
  type ChallengeDraft,
  type ChallengeDuration,
  type ChallengePillar,
  type SignatureStroke,
  type StoredChallengeDuration,
} from '@/lib/desafios';
import type { JourneyId } from '@/lib/profile';

const gold = '#E6D2AE';
const ink = '#161412';
const green = '#39FF73';
const red = '#E07A72';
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

const pillarName: Record<ChallengePillar, string> = { corpo: 'Corpo', mente: 'Mente', espirito: 'Espírito' };
const examples: Record<ChallengePillar, string> = {
  corpo: 'Ex.: Treinar 5x por semana.',
  mente: 'Ex.: Ler 15 minutos por dia.',
  espirito: 'Ex.: Meditar 10 minutos por dia.',
};
const weekNames = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];
const weekMarks = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'];

export type DesafiosScreenView = 'home' | 'edit' | 'contract' | 'track' | 'history' | 'document';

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
      <Text style={styles.modality}>{modality}</Text>
      <View style={styles.headerSpace} />
      {premium ? <View accessibilityLabel="Plano Premium" style={styles.premium}><Text style={styles.premiumText}>PREMIUM</Text></View> : null}
    </View>
  );
}

function TitleBlock() {
  return (
    <View style={styles.titleRow}>
      <Mark name="target" size={28} />
      <Text accessibilityRole="header" style={styles.title}>DESAFIOS</Text>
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
  const active = snapshot.active;
  const duration = active && (view === 'home' || view === 'track') ? active.durationDays : draft.durationDays;
  const [editor, setEditor] = useState<ChallengePillar | null>(null);
  const [draftText, setDraftText] = useState('');
  const [mode, setMode] = useState<'touch' | 'typed'>('touch');
  const [name, setName] = useState(snapshot.firstName);
  const [strokes, setStrokes] = useState<SignatureStroke[]>([]);
  const [accepted, setAccepted] = useState(false);
  const [detail, setDetail] = useState<ChallengePillar | null>(null);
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
    if (view === 'track' && active) {
      const day = contractDayNumber(active.startsOn, active.endsOn, today);
      const pendingToday = dueReminders({ status: active.status, obligations: active.obligations, checkins: active.checkins, today });
      return (
        <>
          <Text style={styles.trackLead}>Meus desafios em andamento</Text>
          <Banner journey={journey} badge={`Dia ${day} de ${active.durationDays} dias`} />
          {active.commitments.map((item) => (
            <Pressable key={item.pillar} accessibilityRole="button" accessibilityLabel={`Registrar ${pillarName[item.pillar]}`} onPress={() => setDetail(item.pillar)} style={styles.trackCard}>
              <Figure pillar={item.pillar} journey={journey} />
              <View style={styles.trackCopy}>
                <Text style={styles.trackPillar}>{pillarName[item.pillar].toUpperCase()}</Text>
                <Text style={styles.trackText}>{item.text}</Text>
                <View style={styles.dots}>
                  {dayMarks(active.startsOn, active.durationDays, item.pillar, active.checkins).map((done, index) => <View key={`${item.pillar}-${index}`} style={[styles.dot, done && styles.dotOn]} />)}
                </View>
              </View>
            </Pressable>
          ))}
          <View style={styles.actionRow}>
            <Square icon="pencil" label={'Editar\ndesafios'} onPress={() => setReplaceOpen(true)} />
            <Square icon="trophy" label={'Conquistas'} onPress={() => onView('history')} />
          </View>
          <Text style={styles.warning}>{`* ${active.durationDays} dias, nas condições assinadas. Uma obrigação não cumprida rescinde o contrato.`}</Text>
          {pendingToday.length > 0 ? <Text style={styles.note}>{`Pendente hoje: ${pendingToday.map((pillar) => pillarName[pillar]).join(', ')}.`}</Text> : null}
        </>
      );
    }
    if (view === 'history') {
      return (
        <>
          <Text accessibilityRole="header" style={styles.screenTitle}>HISTÓRICO DE DESAFIOS</Text>
          <View style={styles.countRow}>
            <View style={styles.countCard}><Mark name="trophy" /><Text style={styles.countLabel}>DESAFIOS{'\n'}CONQUISTADOS</Text><Text style={styles.countValue}>{snapshot.counts.concluded}</Text></View>
            <View style={[styles.countCard, styles.countDanger]}><Mark name="torn" color={red} /><Text style={styles.countLabel}>CONTRATOS{'\n'}RESCINDIDOS</Text><Text style={[styles.countValue, styles.countValueDanger]}>{snapshot.counts.rescinded}</Text></View>
          </View>
          <Text style={styles.section}>ÚLTIMOS DESAFIOS</Text>
          {snapshot.history.length === 0 ? <Text style={styles.note}>Nenhum contrato registrado.</Text> : snapshot.history.map((item) => <HistoryRow key={item.id} item={item} onPress={() => onOpenDocument(item.id)} />)}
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
      {view === 'home' || view === 'track' ? <TitleBlock /> : null}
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
      {detail && active ? (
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
        <Modal transparent animationType="fade" visible>
          <View style={styles.overlay}>
          <View style={styles.rescinded}>
            <Pressable accessibilityRole="button" accessibilityLabel="Fechar aviso" onPress={onHideNotice} style={styles.noticeClose}><Text style={styles.clearLabel}>×</Text></Pressable>
            <Mark name="torn" size={28} color="#F4F1EA" />
            <Text style={styles.rescindedTitle}>SEU CONTRATO{'\n'}FOI RESCINDIDO.</Text>
            <Text style={styles.rescindedCopy}>{`A meta de ${pillarName[snapshot.notice.pillar]} não foi cumprida até ${formatChallengeDate(snapshot.notice.failedOn)}. O contrato foi encerrado e o histórico permanece.`}</Text>
            <GoldButton label="ENTENDI" disabled={pending} onPress={onAcknowledge} />
          </View>
          </View>
        </Modal>
      ) : null}
    </AppScreen>
  );
}

function Figure({ pillar, journey }: { pillar: ChallengePillar; journey: JourneyId | null }) {
  const source = figureFor(pillar, journey);
  if (!source) {
    return <View style={styles.figure} />;
  }
  return <Image source={source} contentFit="contain" style={styles.figure as ImageStyle} accessibilityLabel={pillarName[pillar]} />;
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

function Square({ icon, label, onPress }: { icon: string; label: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label.replace('\n', ' ')} onPress={onPress} style={styles.square}>
      <Mark name={icon} size={18} />
      <Text style={styles.squareLabel}>{label}</Text>
    </Pressable>
  );
}

function HistoryRow({ item, onPress }: { item: ChallengeHistoryItem; onPress: () => void }) {
  const concluded = item.status === 'concluded';
  const rescinded = item.status === 'rescinded';
  const label = concluded ? 'Concluído' : rescinded ? 'Rescindido' : item.status === 'replaced' ? 'Encerrado' : 'Em andamento';
  const when = item.closedAt ? formatChallengeDate(item.closedAt.slice(0, 10)) : formatChallengeDate(item.startsOn);
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={styles.historyRow}>
      <Mark name={rescinded ? 'torn' : 'trophy'} color={rescinded ? red : gold} />
      <View style={styles.editCopy}>
        <Text style={styles.historyTitle}>{`Desafio de ${item.durationDays} dias`}</Text>
        <Text style={[styles.historyMeta, rescinded && styles.warning]}>{`${item.durationDays} dias · ${label} em ${when}`}</Text>
      </View>
    </Pressable>
  );
}

/** CSS touch-action is web-only; RN ViewStyle typings omit it. */
const padWebStyle = { touchAction: 'none' } as ViewStyle;

const styles = StyleSheet.create({
  header: { minHeight: 36, flexDirection: 'row', alignItems: 'center', gap: 8 },
  back: { width: 32, height: 32, alignItems: 'center', justifyContent: 'center' },
  modality: { color: '#F3EFE8', fontFamily: fonts.display, fontSize: 13, letterSpacing: 1 },
  premium: { borderRadius: 999, backgroundColor: gold, paddingHorizontal: 8, paddingVertical: 3 },
  premiumText: { color: ink, fontFamily: fonts.display, fontSize: 10, letterSpacing: 0.6 },
  headerSpace: { flex: 1 },
  titleRow: { marginTop: 8, flexDirection: 'row', alignItems: 'center', gap: 8 },
  title: { color: '#F7F4EF', fontFamily: fonts.display, fontSize: 34, letterSpacing: 0.5 },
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
  countRow: { marginTop: 12, flexDirection: 'row', gap: 8 },
  countCard: { flex: 1, minHeight: 110, borderRadius: 16, borderWidth: 1, borderColor: line, backgroundColor: card, padding: 10, gap: 6 },
  countDanger: { borderColor: 'rgba(224,122,114,0.7)' },
  countLabel: { color: '#F3EFE8', fontFamily: fonts.display, fontSize: 12, lineHeight: 15 },
  countValue: { color: gold, fontFamily: fonts.display, fontSize: 28 },
  countValueDanger: { color: red },
  historyRow: { marginTop: 8, borderRadius: 14, borderWidth: 1, borderColor: line, backgroundColor: card, padding: 10, flexDirection: 'row', gap: 8, alignItems: 'center' },
  historyTitle: { color: '#F3EFE8', fontFamily: fonts.display, fontSize: 14 },
  historyMeta: { color: green, fontFamily: fonts.text, fontSize: 12 },
  overlay: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(0,0,0,0.72)', alignItems: 'center', justifyContent: 'center', padding: 18 },
  dialog: { width: '100%', maxWidth: 420, borderRadius: 18, borderWidth: 1, borderColor: line, backgroundColor: '#100E0C', padding: 16 },
  editor: { marginTop: 10, minHeight: 90, borderRadius: 12, borderWidth: 1, borderColor: line, color: '#F3EFE8', fontFamily: fonts.text, padding: 10, textAlignVertical: 'top' },
  counter: { marginTop: 6, color: '#8C8882', fontFamily: fonts.text, fontSize: 12, textAlign: 'right' },
  rescinded: { width: '100%', maxWidth: 380, borderRadius: 18, borderWidth: 1, borderColor: '#A32632', backgroundColor: '#2A0A0E', padding: 18, alignItems: 'center', gap: 8 },
  noticeClose: { alignSelf: 'flex-end', minWidth: 32, minHeight: 32, alignItems: 'center', justifyContent: 'center' },
  rescindedTitle: { color: '#F7F4EF', fontFamily: fonts.display, fontSize: 28, lineHeight: 30, textAlign: 'center' },
  rescindedCopy: { color: '#F3EFE8', fontFamily: fonts.text, fontSize: 14, lineHeight: 20, textAlign: 'center' },
});
