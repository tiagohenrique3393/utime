import { Redirect, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';

import { AppScreen } from '@/components/app-screen';
import { SleepCheckinModal } from '@/components/sleep-checkin-modal';
import { ProgressPlanet } from '@/components/progress-planet';
import { areDevPreviewsAllowed } from '@/lib/dev-preview';
import { todayKey } from '@/lib/habit-day';
import type { CircadianHistoryEntry, SleepExtras } from '@/lib/sleep-extras';
import { emptySleepExtras } from '@/lib/sleep-extras';

function shiftDate(dateKey: string, deltaDays: number) {
  const [year, month, day] = dateKey.split('-').map(Number);
  const next = new Date(Date.UTC(year, month - 1, day + deltaDays));
  return `${next.getUTCFullYear()}-${String(next.getUTCMonth() + 1).padStart(2, '0')}-${String(next.getUTCDate()).padStart(2, '0')}`;
}

const currentExtras: SleepExtras = {
  ...emptySleepExtras(),
  descriptors: ['sono_leve'],
  wakeFeeling: 'neutro',
  circadian: {
    ...emptySleepExtras().circadian,
    bedtime: '02:00',
    wakeTime: '07:00',
    daylightExposure: 'sim',
    intenseLightBeforeSleep: 'nao',
    nightShiftOrJetLag: 'nao',
    daytimeSleepiness: 'nao',
    estimatedHours: 5,
    version: 2,
  },
};

function favorableNight(localDate: string, bedtime: string, wakeTime: string, hours: number, quality: number): CircadianHistoryEntry {
  return {
    localDate,
    hours,
    quality,
    descriptors: ['sono_continuo'],
    wakeFeeling: 'bem',
    circadian: {
      ...emptySleepExtras().circadian,
      bedtime,
      wakeTime,
      daylightExposure: 'sim',
      intenseLightBeforeSleep: 'nao',
      nightShiftOrJetLag: 'nao',
      daytimeSleepiness: 'nao',
    },
  };
}

function attentionNight(localDate: string): CircadianHistoryEntry {
  return {
    localDate,
    hours: 6.5,
    quality: 6,
    descriptors: ['sono_leve'],
    wakeFeeling: 'neutro',
    circadian: {
      ...emptySleepExtras().circadian,
      bedtime: '23:40',
      wakeTime: '06:10',
      daylightExposure: 'sim',
      intenseLightBeforeSleep: 'sim',
      nightShiftOrJetLag: 'nao',
      daytimeSleepiness: 'nao',
    },
  };
}

function offRoutineNight(localDate: string): CircadianHistoryEntry {
  return {
    localDate,
    hours: 3.5,
    quality: 3,
    descriptors: ['sono_interrompido'],
    wakeFeeling: 'muito_cansado',
    circadian: {
      ...emptySleepExtras().circadian,
      bedtime: '02:10',
      wakeTime: '05:40',
      daylightExposure: 'nao',
      intenseLightBeforeSleep: 'sim',
      nightShiftOrJetLag: 'nao',
      daytimeSleepiness: 'sim',
    },
  };
}

function historyFor(scenario: string, today: string): CircadianHistoryEntry[] {
  if (scenario === 'empty') {
    return [];
  }
  if (scenario === 'favorable') {
    return [6, 5, 4, 3, 2, 1].map((offset) => favorableNight(shiftDate(today, -offset), '23:00', '07:00', 8, 8));
  }
  if (scenario === 'attention') {
    return [6, 5, 4, 3, 2, 1].map((offset) => attentionNight(shiftDate(today, -offset)));
  }
  if (scenario === 'off') {
    return [6, 5, 4, 3, 2, 1].map((offset) => offRoutineNight(shiftDate(today, -offset)));
  }
  return [
    favorableNight(shiftDate(today, -6), '23:00', '07:00', 8, 8),
    offRoutineNight(shiftDate(today, -5)),
    attentionNight(shiftDate(today, -4)),
    favorableNight(shiftDate(today, -3), '22:50', '06:50', 8, 8),
    offRoutineNight(shiftDate(today, -2)),
    attentionNight(shiftDate(today, -1)),
  ];
}

function SleepCheckinPreviewDev() {
  const params = useLocalSearchParams<{
    expanded?: string;
    scenario?: string;
    saved?: string;
    fail?: string;
    questions?: string;
  }>();
  const today = todayKey();
  const scenario = typeof params.scenario === 'string' ? params.scenario : 'full';
  const [visible, setVisible] = useState(true);
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(params.saved === '1');
  const [notice, setNotice] = useState(params.fail === '1' ? 'Não foi possível salvar o check-in. Tente novamente.' : '');
  const [history, setHistory] = useState<CircadianHistoryEntry[]>(() => historyFor(scenario, today));
  const extras = useMemo(() => {
    if (params.questions === 'empty') {
      return {
        ...currentExtras,
        circadian: { ...currentExtras.circadian, daylightExposure: null, intenseLightBeforeSleep: null, nightShiftOrJetLag: null, daytimeSleepiness: null },
      };
    }
    return currentExtras;
  }, [params.questions]);

  return (
    <AppScreen width="narrow" backgroundColor="#050505" backdrop={<ProgressPlanet />}>
      <SleepCheckinModal
        visible={visible}
        busy={busy}
        notice={notice}
        saved={saved}
        initialHours={5}
        initialQuality={6}
        initialNote=""
        initialExtras={extras}
        recentHistory={history}
        goalHours={8}
        initialCircadianOpen={params.expanded !== '0'}
        compareLabels={['↘ −12,5% vs. dia anterior']}
        onGoalChange={() => undefined}
        onSave={(hours, quality, _note, extrasNext) => {
          if (params.fail === '1') {
            setNotice('Não foi possível salvar o check-in. Tente novamente.');
            return;
          }
          setBusy(true);
          setNotice('');
          setTimeout(() => {
            setHistory((rows) => [
              ...rows.filter((row) => row.localDate !== today),
              {
                localDate: today,
                hours,
                quality,
                descriptors: extrasNext.descriptors,
                wakeFeeling: extrasNext.wakeFeeling,
                circadian: extrasNext.circadian,
              },
            ]);
            setBusy(false);
            setSaved(true);
          }, 450);
        }}
        onDismiss={() => setVisible(false)}
      />
    </AppScreen>
  );
}

export default function SleepCheckinPreviewScreen() {
  if (!areDevPreviewsAllowed()) {
    return <Redirect href="/" />;
  }
  return <SleepCheckinPreviewDev />;
}
