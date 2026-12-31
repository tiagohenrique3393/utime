import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { View } from 'react-native';

import { DesafiosExperience, type DesafiosScreenView } from '@/components/desafios-experience';
import { PremiumExperience } from '@/components/premium-experience';
import {
  acknowledgeChallenge,
  checkInChallenge,
  loadChallengeContract,
  loadChallengeState,
  replaceChallenge,
  saveChallengeDraft,
  signChallenge,
  type ActiveChallenge,
  type ChallengeSnapshot,
} from '@/lib/desafios-api';
import { emptyCommitments, fulfilledCheckins, isChallengeDuration, type ChallengeDraft, type ChallengePillar, type SignatureStroke } from '@/lib/desafios';
import { useAccountPlan } from '@/lib/account-plan';
import { getEvolution, holdContractCelebration, onAppReturn, onBrasiliaMidnight, refreshEvolution, subscribeEvolution } from '@/lib/evolution';
import type { SealRecord } from '@/lib/evolution-data';
import { todayKey } from '@/lib/habit-day';
import { getProfileSnapshot, subscribeProfile } from '@/lib/profile';
import { useRequireSession } from '@/lib/require-session';
import { getSessionUserId } from '@/lib/session-user';
import type { SealDays } from '@/lib/xp-rules';

/** Com os 450 ms de espera do anfitrião da comemoração, o quadro cumprido fica visível por cerca de 0,8 s. */
const FULFILLED_HOLD = 350;

const blank: ChallengeSnapshot = {
  plan: 'unavailable',
  today: todayKey(),
  firstName: '',
  draft: { durationDays: null, commitments: emptyCommitments() },
  active: null,
  notice: null,
  counts: { concluded: 0, rescinded: 0 },
  history: [],
  message: '',
};

function newKey() {
  const cryptoRef = globalThis.crypto;
  if (cryptoRef && typeof cryptoRef.randomUUID === 'function') {
    return cryptoRef.randomUUID();
  }
  const bytes = new Uint8Array(16);
  cryptoRef.getRandomValues(bytes);
  bytes[6] = (bytes[6] & 15) | 64;
  bytes[8] = (bytes[8] & 63) | 128;
  const hex = [...bytes].map((item) => item.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

export default function DesafiosScreen() {
  const signedIn = useRequireSession();
  const access = useAccountPlan();
  const profile = useSyncExternalStore(subscribeProfile, getProfileSnapshot, getProfileSnapshot);
  const [snapshot, setSnapshot] = useState<ChallengeSnapshot>(blank);
  const [view, setView] = useState<DesafiosScreenView>('home');
  const [document, setDocument] = useState<ActiveChallenge | null>(null);
  const [message, setMessage] = useState('');
  const [pending, setPending] = useState(false);
  const [noticeHidden, setNoticeHidden] = useState(false);
  const [fulfilled, setFulfilled] = useState<ActiveChallenge | null>(null);
  const [sealType, setSealType] = useState<SealDays | null>(null);
  const [seal, setSeal] = useState<SealRecord | null>(null);
  const [sealContract, setSealContract] = useState<ActiveChallenge | null>(null);
  const params = useLocalSearchParams<{ ver?: string; abrir?: string }>();
  const collectionRequest = params.ver === 'colecao' ? params.abrir ?? '1' : '';
  const stack = useRef<DesafiosScreenView[]>(['home']);
  const current = useRef<ActiveChallenge | null>(null);
  const owner = useRef<string | null>(null);
  const signKey = useRef(newKey());

  const load = useCallback(async (quiet = false) => {
    const userId = getSessionUserId();
    if (owner.current !== userId) {
      owner.current = userId;
      current.current = null;
    }
    const before = current.current;
    const next = await loadChallengeState();
    if (getSessionUserId() !== userId) {
      return;
    }
    if (next.plan === 'unavailable' && (quiet || before)) {
      // Queda de conexão: o último contrato lido continua na tela e a próxima volta tenta de novo.
      holdContractCelebration(null);
      if (!quiet) {
        setMessage(next.message);
      }
      return;
    }
    current.current = next.active;
    holdContractCelebration(next.active?.id ?? null);
    if (before && !next.active && next.history.some((item) => item.id === before.id && item.status === 'concluded')) {
      // Etapa 1: o quadro cumprido aparece antes; selo e XP já gravados liberam a comemoração.
      holdContractCelebration(before.id);
      const closed = await loadChallengeContract(before.id);
      const board = closed.contract ?? { ...before, status: 'concluded' as const };
      const obligations = board.obligations.length > 0 ? board.obligations : before.obligations;
      setFulfilled({ ...board, obligations, checkins: fulfilledCheckins(obligations, before.checkins) });
      void Promise.allSettled([refreshEvolution(), new Promise((done) => setTimeout(done, FULFILLED_HOLD))]).then(() => holdContractCelebration(null));
    } else if (next.active) {
      setFulfilled(null);
    }
    setSnapshot({ ...next, today: next.today || todayKey(), firstName: next.firstName || profile.firstName });
    if (next.message) {
      setMessage(next.message);
    }
  }, [profile.firstName]);

  useFocusEffect(useCallback(() => {
    if (!signedIn || access.plan !== 'premium') {
      return;
    }
    setNoticeHidden(false);
    void load();
    const refresh = () => {
      void load(true);
    };
    let asked = '';
    const stops = [
      onAppReturn(refresh),
      onBrasiliaMidnight(refresh),
      // O selo deste contrato já foi gravado por outra leitura: sincroniza o quadro na hora.
      subscribeEvolution(() => {
        const open = current.current?.id ?? '';
        if (open && asked !== open && getEvolution().state?.pending.seals.some((item) => item.contractId === open)) {
          asked = open;
          refresh();
        }
      }),
    ];
    return () => {
      stops.forEach((stop) => stop());
      holdContractCelebration(null);
      setFulfilled(null);
    };
  }, [signedIn, access, load]));

  useEffect(() => {
    if (!collectionRequest) {
      return;
    }
    const timer = setTimeout(() => {
      stack.current = ['home', 'history', 'collection'];
      setView('collection');
    }, 0);
    return () => clearTimeout(timer);
  }, [collectionRequest]);

  function open(next: DesafiosScreenView) {
    if (next === 'contract') {
      signKey.current = newKey();
    }
    stack.current = [...stack.current, next];
    setView(next);
  }

  async function onSeal(next: SealRecord) {
    setSeal(next);
    setSealContract(null);
    open('seal');
    const result = await loadChallengeContract(next.contractId);
    setSealContract(result.contract);
  }

  function back() {
    if (stack.current.length > 1) {
      stack.current = stack.current.slice(0, -1);
      setView(stack.current[stack.current.length - 1] ?? 'home');
      return;
    }
    router.navigate('/inicio');
  }

  async function onDraft(draft: ChallengeDraft) {
    setSnapshot((current) => ({ ...current, draft }));
    const error = await saveChallengeDraft(draft);
    if (error) {
      setMessage(error);
    }
  }

  async function onSign(input: { mode: 'touch' | 'typed'; name: string; strokes: SignatureStroke[] }) {
    if (!snapshot.draft.durationDays || pending) {
      return;
    }
    setPending(true);
    const result = await signChallenge({
      clientKey: signKey.current,
      durationDays: snapshot.draft.durationDays,
      commitments: snapshot.draft.commitments,
      signatureMode: input.mode,
      signatureText: input.name,
      signatureStrokes: input.strokes,
    });
    setPending(false);
    if (result.message) {
      setMessage(result.message);
      return;
    }
    setMessage('');
    await load();
    stack.current = ['home', 'track'];
    setView('track');
  }

  async function onCheckIn(pillar: ChallengePillar) {
    if (!snapshot.active || pending) {
      return;
    }
    setPending(true);
    const error = await checkInChallenge(snapshot.active.id, pillar);
    setPending(false);
    if (error) {
      setMessage(error);
      return;
    }
    setMessage('');
    await load();
  }

  async function onAcknowledge() {
    if (!snapshot.notice || pending) {
      return;
    }
    setPending(true);
    const error = await acknowledgeChallenge(snapshot.notice.id);
    setPending(false);
    if (error) {
      setMessage(error);
      return;
    }
    setNoticeHidden(true);
    setMessage('');
    await load();
  }

  async function onReplace() {
    if (!snapshot.active || pending) {
      return;
    }
    setPending(true);
    const error = await replaceChallenge(snapshot.active.id);
    setPending(false);
    if (error) {
      setMessage(error);
      return;
    }
    // Legado 30 não é mais selecionável: ao editar após rescisão/replace, força nova escolha.
    const durationDays = isChallengeDuration(snapshot.active.durationDays) ? snapshot.active.durationDays : null;
    const draft = { durationDays, commitments: snapshot.active.commitments };
    setMessage('');
    await load();
    setSnapshot((current) => ({ ...current, draft, active: null }));
    await saveChallengeDraft(draft);
    open('edit');
  }

  async function onOpenDocument(id: string) {
    setPending(true);
    const result = await loadChallengeContract(id);
    setPending(false);
    if (!result.contract) {
      setMessage(result.message);
      return;
    }
    setDocument(result.contract);
    open('document');
  }

  if (!signedIn) {
    return <View style={{ flex: 1, backgroundColor: '#050505' }} />;
  }

  if (access.plan === 'free') {
    return <PremiumExperience journey={profile.journey} onBack={() => router.navigate('/inicio')} />;
  }

  return (
    <DesafiosExperience
      snapshot={snapshot}
      access={access.plan}
      notice={access.notice}
      journey={profile.journey}
      view={view}
      document={document}
      fulfilled={fulfilled}
      sealType={sealType}
      seal={seal}
      sealContract={sealContract}
      onSealType={(days) => { setSealType(days); open('collection-type'); }}
      onSeal={(next) => { void onSeal(next); }}
      noticeVisible={Boolean(snapshot.notice) && !noticeHidden}
      message={message}
      pending={pending}
      onBack={back}
      onView={open}
      onDraft={(draft) => { void onDraft(draft); }}
      onSign={(input) => { void onSign(input); }}
      onCheckIn={(pillar) => { void onCheckIn(pillar); }}
      onAcknowledge={() => { void onAcknowledge(); }}
      onHideNotice={() => setNoticeHidden(true)}
      onReplace={() => { void onReplace(); }}
      onOpenDocument={(id) => { void onOpenDocument(id); }}
    />
  );
}
