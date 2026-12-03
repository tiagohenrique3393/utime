import { router, useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState, useSyncExternalStore } from 'react';
import { AppState, Text, View } from 'react-native';

import { AppScreen } from '@/components/app-screen';
import { CircleBoard } from '@/components/circle-board';
import { CircleDialog } from '@/components/circle-dialog';
import { CirclePlanet } from '@/components/circle-planet';
import { LegacyRanking } from '@/components/legacy-ranking';
import { PremiumExperience } from '@/components/premium-experience';
import { fonts, ui } from '@/constants/theme';
import { useAccountPlan } from '@/lib/account-plan';
import { getSessionUserId } from '@/lib/accounts';
import { periodStart, preferOfficialBoard, shiftPeriod, type CirclePeriod } from '@/lib/circle';
import {
  circleFailureMessage,
  circleUnavailable,
  applyAvatars,
  enrollCircle,
  fetchAvatarMap,
  fetchCircleBoard,
  fetchCircleFaces,
  fetchCircleState,
  leaveCircle,
  type CircleEntry,
  type CirclePerson,
  type CircleState,
} from '@/lib/circle-api';
import { previousPeriodStart } from '@/lib/circle-trajectory';
import { todayKey } from '@/lib/habit-day';
import { getProfileSnapshot, subscribeProfile } from '@/lib/profile';
import { useRequireSession } from '@/lib/require-session';

const page = '#050505';

export default function CircleScreen() {
  const signedIn = useRequireSession();
  const access = useAccountPlan();
  const profile = useSyncExternalStore(subscribeProfile, getProfileSnapshot, getProfileSnapshot);
  const [mode, setMode] = useState<'loading' | 'legacy' | 'circle'>('loading');
  const [state, setState] = useState<CircleState>({ enrolled: false, handle: '', joinedAt: null, alta: 0, media: 0, baixa: 0, ready: false, returning: false });
  const [kind, setKind] = useState<CirclePeriod>('semana');
  const [start, setStart] = useState('');
  const [scope, setScope] = useState<'todos' | 'amigos'>('todos');
  const [entries, setEntries] = useState<CircleEntry[]>([]);
  const [faces, setFaces] = useState<CirclePerson[]>([]);
  const [previousRank, setPreviousRank] = useState<number | null>(null);
  const [priorRankSource, setPriorRankSource] = useState<'found' | 'absent' | 'unavailable'>('unavailable');
  const [notice, setNotice] = useState('');
  const [leaveOpen, setLeaveOpen] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [welcomeOpen, setWelcomeOpen] = useState(false);
  const loadMore = useRef<() => void>(() => undefined);
  const loadGeneration = useRef(0);
  const appliedAt = useRef('');

  const load = useCallback(async (nextKind: CirclePeriod, nextStart: string, nextScope: 'todos' | 'amigos') => {
    const generation = loadGeneration.current + 1;
    loadGeneration.current = generation;
    const stamp = `${new Date().toISOString()}#${String(generation).padStart(6, '0')}`;
    const today = todayKey();
    const current = periodStart(nextKind, today);
    const selected = nextStart || current;
    setStart(selected);
    try {
      const nextState = await fetchCircleState();
      if (loadGeneration.current !== generation) {
        return;
      }
      const chosen = preferOfficialBoard(appliedAt.current ? { at: appliedAt.current } : null, { at: stamp });
      if (chosen.at !== stamp) {
        return;
      }
      appliedAt.current = stamp;
      setState(nextState);
      setMode('circle');
      if (!nextState.enrolled) {
        setEntries([]);
        setFaces([]);
        setPreviousRank(null);
        setPriorRankSource('unavailable');
        setNotice('');
        return;
      }
      const priorStart = previousPeriodStart(nextKind, selected);
      const [boardOutcome, facesOutcome, priorOutcome] = await Promise.allSettled([
        fetchCircleBoard(nextKind, selected, nextScope),
        fetchCircleFaces(),
        fetchCircleBoard(nextKind, priorStart, nextScope),
      ]);
      if (loadGeneration.current !== generation) {
        return;
      }
      const notices: string[] = [];
      if (boardOutcome.status === 'fulfilled') {
        setEntries(boardOutcome.value);
      } else {
        notices.push(circleFailureMessage(boardOutcome.reason as { code?: string; message?: string }, 'board'));
      }
      if (facesOutcome.status === 'fulfilled') {
        setFaces(facesOutcome.value);
      } else {
        notices.push(circleFailureMessage(facesOutcome.reason as { code?: string; message?: string }, 'friends'));
      }
      if (priorOutcome.status === 'fulfilled') {
        const uid = getSessionUserId();
        const prior = priorOutcome.value.find((entry) => entry.userId === uid);
        if (prior?.position != null && prior.position >= 1) {
          setPreviousRank(prior.position);
          setPriorRankSource('found');
        } else {
          setPreviousRank(null);
          setPriorRankSource('absent');
        }
      } else {
        setPreviousRank(null);
        setPriorRankSource('unavailable');
      }
      setNotice(notices.join(' '));
      const visible = [
        ...(boardOutcome.status === 'fulfilled' ? boardOutcome.value : []),
        ...(facesOutcome.status === 'fulfilled' ? facesOutcome.value : []),
      ];
      if (visible.length === 0) {
        return;
      }
      void fetchAvatarMap(visible.map((item) => item.userId)).then((paths) => {
        if (!paths || loadGeneration.current !== generation) {
          return;
        }
        if (boardOutcome.status === 'fulfilled') {
          setEntries((currentEntries) => applyAvatars(currentEntries, paths));
        }
        if (facesOutcome.status === 'fulfilled') {
          setFaces((currentFaces) => applyAvatars(currentFaces, paths));
        }
      });
    } catch (error) {
      const details = error as { code?: string; message?: string };
      if (circleUnavailable(details)) {
        setMode('legacy');
        return;
      }
      setMode('circle');
      setNotice(circleFailureMessage(details, 'load'));
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      let stopped = false;
      const refresh = () => {
        if (!stopped) {
          void load(kind, start || periodStart(kind, todayKey()), scope);
        }
      };
      if (access.plan !== 'premium') {
        return () => {
          stopped = true;
        };
      }
      refresh();
      const timer = setInterval(refresh, 20000);
      const appState = AppState.addEventListener('change', (next) => {
        if (next === 'active') {
          refresh();
        }
      });
      const onOnline = () => refresh();
      if (typeof window !== 'undefined') {
        window.addEventListener('online', onOnline);
      }
      return () => {
        stopped = true;
        clearInterval(timer);
        appState.remove();
        if (typeof window !== 'undefined') {
          window.removeEventListener('online', onOnline);
        }
      };
    }, [access, kind, load, scope, start]),
  );

  async function enroll() {
    const returning = state.returning;
    setNotice('');
    try {
      await enrollCircle();
      await load(kind, periodStart(kind, todayKey()), scope);
      if (returning) {
        setWelcomeOpen(true);
      }
    } catch (error) {
      setNotice(circleFailureMessage(error as { code?: string; message?: string }, 'load'));
    }
  }

  async function confirmLeave() {
    if (leaving) {
      return;
    }
    setLeaving(true);
    try {
      await leaveCircle();
      setLeaveOpen(false);
      setEntries([]);
      setFaces([]);
      setState((current) => ({ ...current, enrolled: false, returning: true, joinedAt: null }));
      setNotice('Sua pontuação nas competições em andamento foi zerada.');
    } catch (error) {
      setNotice(circleFailureMessage(error as { code?: string; message?: string }, 'load'));
    } finally {
      setLeaving(false);
    }
  }

  if (!signedIn || mode === 'legacy') {
    return mode === 'legacy' ? <LegacyRanking /> : <View style={{ flex: 1, backgroundColor: page }} />;
  }

  if (access.plan === 'free') {
    return <PremiumExperience journey={profile.journey} onBack={() => router.navigate('/inicio')} />;
  }

  const today = todayKey();
  const todayStart = start ? periodStart(kind, today) : '';

  return (
    <AppScreen width="narrow" backgroundColor={page} backdrop={<CirclePlanet footing={scope === 'amigos'} cinematic />} onNearEnd={() => loadMore.current()}>
      {access.plan === 'unknown' || (access.plan === 'premium' && mode === 'loading') ? <Text style={{ marginTop: 28, color: ui.muted, fontFamily: fonts.text }}>{access.notice || 'Carregando o Círculo.'}</Text> : null}
      {access.plan === 'premium' && mode === 'circle' && start ? (
        <CircleBoard
          userId={getSessionUserId() ?? ''}
          state={state}
          kind={kind}
          start={start}
          todayStart={todayStart}
          scope={scope}
          entries={entries}
          faces={faces}
          notice={notice}
          previousRank={previousRank}
          priorRankSource={priorRankSource}
          onKind={(next) => {
            setKind(next);
            setStart(periodStart(next, todayKey()));
          }}
          onShift={(delta) => {
            const next = shiftPeriod(kind, start, delta);
            if (next > todayStart) {
              return;
            }
            setStart(next);
          }}
          onScope={setScope}
          onEnroll={() => void enroll()}
          onLeave={() => setLeaveOpen(true)}
          onRetry={() => void load(kind, start, scope)}
          onBindLoadMore={(next) => {
            loadMore.current = next;
          }}
          plan={access.plan === 'premium' ? 'premium' : 'free'}
        />
      ) : null}
      <CircleDialog
        visible={leaveOpen}
        title="Sair do UTime Circle"
        body={'Tem certeza de que deseja sair do UTime Circle?\n\nAo confirmar, sua pontuação nas competições em andamento será zerada.\n\nSe voltar a participar, começará novamente com zero pontos.\n\nSeu histórico de pódios e evolução continuará salvo.'}
        cancelLabel="Cancelar"
        confirmLabel={leaving ? 'Saindo…' : 'Confirmar saída'}
        danger
        onClose={() => {
          if (!leaving) {
            setLeaveOpen(false);
          }
        }}
        onConfirm={() => void confirmLeave()}
      />
      <CircleDialog
        visible={welcomeOpen}
        title="Bem-vindo de volta ao UTime Circle!"
        body={'Você está participando novamente!\n\nSua pontuação começa do zero.\n\nSeu histórico de pódios e evolução continua salvo.'}
        confirmLabel="Ver ranking"
        onClose={() => setWelcomeOpen(false)}
        onConfirm={() => setWelcomeOpen(false)}
      />
    </AppScreen>
  );
}
