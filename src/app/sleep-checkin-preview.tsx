import { Redirect, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { AppScreen } from '@/components/app-screen';
import { SleepCheckinModal } from '@/components/sleep-checkin-modal';
import { ProgressPlanet } from '@/components/progress-planet';
import { areDevPreviewsAllowed } from '@/lib/dev-preview';
import type { SleepExtras } from '@/lib/sleep-extras';
import { emptySleepExtras } from '@/lib/sleep-extras';

const currentExtras: SleepExtras = {
  ...emptySleepExtras(),
  descriptors: ['sono_interrompido'],
  wakeFeeling: 'cansado' as const,
  circadian: {
    ...emptySleepExtras().circadian,
    bedtime: '00:30',
    wakeTime: '03:30',
    daylightExposure: 'sim' as const,
    intenseLightBeforeSleep: 'nao' as const,
    nightShiftOrJetLag: 'nao' as const,
    daytimeSleepiness: 'sim' as const,
    estimatedHours: 3,
    version: 2,
  },
};

const history = [
  { localDate: '2026-11-29', hours: 8, quality: 8, descriptors: ['sono_continuo'] as const, wakeFeeling: 'bem' as const, circadian: { ...emptySleepExtras().circadian, bedtime: '23:00', wakeTime: '07:00', daylightExposure: 'sim' as const, intenseLightBeforeSleep: 'nao' as const, nightShiftOrJetLag: 'nao' as const, daytimeSleepiness: 'nao' as const } },
  { localDate: '2026-11-30', hours: 7.5, quality: 7, descriptors: ['sono_continuo'] as const, wakeFeeling: 'bem' as const, circadian: { ...emptySleepExtras().circadian, bedtime: '23:15', wakeTime: '06:45', daylightExposure: 'sim' as const, intenseLightBeforeSleep: 'nao' as const, nightShiftOrJetLag: 'nao' as const, daytimeSleepiness: 'nao' as const } },
  { localDate: '2026-12-01', hours: 3, quality: 4, descriptors: ['sono_interrompido'] as const, wakeFeeling: 'muito_cansado' as const, circadian: { ...emptySleepExtras().circadian, bedtime: '01:00', wakeTime: '04:00', daylightExposure: 'nao' as const, intenseLightBeforeSleep: 'sim' as const, nightShiftOrJetLag: 'nao' as const, daytimeSleepiness: 'sim' as const } },
  { localDate: '2026-12-02', hours: 8, quality: 8, descriptors: ['sono_continuo'] as const, wakeFeeling: 'bem' as const, circadian: { ...emptySleepExtras().circadian, bedtime: '22:45', wakeTime: '06:45', daylightExposure: 'sim' as const, intenseLightBeforeSleep: 'nao' as const, nightShiftOrJetLag: 'nao' as const, daytimeSleepiness: 'nao' as const } },
  { localDate: '2026-12-03', hours: 7, quality: 6, descriptors: ['sono_leve'] as const, wakeFeeling: 'neutro' as const, circadian: { ...emptySleepExtras().circadian, bedtime: '23:40', wakeTime: '06:40', daylightExposure: 'sim' as const, intenseLightBeforeSleep: 'sim' as const, nightShiftOrJetLag: 'nao' as const, daytimeSleepiness: 'nao' as const } },
  { localDate: '2026-12-04', hours: 8, quality: 9, descriptors: ['sono_continuo'] as const, wakeFeeling: 'muito_bem' as const, circadian: { ...emptySleepExtras().circadian, bedtime: '22:30', wakeTime: '06:30', daylightExposure: 'sim' as const, intenseLightBeforeSleep: 'nao' as const, nightShiftOrJetLag: 'nao' as const, daytimeSleepiness: 'nao' as const } },
  { localDate: '2026-12-05', hours: 7.5, quality: 8, descriptors: ['sono_continuo'] as const, wakeFeeling: 'bem' as const, circadian: { ...emptySleepExtras().circadian, bedtime: '23:05', wakeTime: '06:35', daylightExposure: 'sim' as const, intenseLightBeforeSleep: 'nao' as const, nightShiftOrJetLag: 'nao' as const, daytimeSleepiness: 'nao' as const } },
];

function SleepCheckinPreviewDev() {
  const [visible, setVisible] = useState(true);
  const params = useLocalSearchParams<{ expanded?: string }>();

  return (
    <AppScreen width="narrow" backgroundColor="#050505" backdrop={<ProgressPlanet />}>
      <SleepCheckinModal
        visible={visible}
        busy={false}
        notice=""
        initialHours={3}
        initialQuality={4}
        initialNote=""
        initialExtras={currentExtras}
        recentHistory={history}
        goalHours={8}
        initialCircadianOpen={params.expanded === '1'}
        compareLabels={['↘ −12,5% vs. dia anterior']}
        onGoalChange={() => undefined}
        onSave={() => undefined}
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
