import { createElement } from 'react';
import { Platform, StyleSheet, Text, View } from 'react-native';

import { OrbitalPlatform } from '@/components/circle-orbital-art';
import { circlePalette as palette } from '@/components/circle-palette';
import { fonts } from '@/constants/theme';

const metal = {
  gold: '#E8C88E',
  goldHot: '#F0D78C',
  silver: '#C5C8CE',
  bronze: '#C48A5A',
  up: '#3DDC84',
  down: '#E07A7A',
} as const;

const trophyGold = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 200" width="100%" height="100%" preserveAspectRatio="xMidYMid meet" aria-hidden="true">
  <defs>
    <linearGradient id="gCup" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#FFF8E8"/><stop offset="28%" stop-color="#F6E7C8"/><stop offset="55%" stop-color="#E8C88E"/><stop offset="78%" stop-color="#C9A045"/><stop offset="100%" stop-color="#8A6828"/>
    </linearGradient>
    <linearGradient id="gShine" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#FFFFFF" stop-opacity="0.75"/><stop offset="45%" stop-color="#FFF3D0" stop-opacity="0.2"/><stop offset="100%" stop-color="#FFFFFF" stop-opacity="0"/>
    </linearGradient>
    <linearGradient id="gStem" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#F0D78C"/><stop offset="100%" stop-color="#7A5A28"/></linearGradient>
    <linearGradient id="gBase" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#F6E7C8"/><stop offset="40%" stop-color="#C9A045"/><stop offset="100%" stop-color="#5A4018"/></linearGradient>
    <filter id="gGlow" x="-30%" y="-20%" width="160%" height="150%"><feGaussianBlur stdDeviation="4.5" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
  </defs>
  <ellipse cx="80" cy="188" rx="42" ry="7" fill="#F0D78C" opacity="0.28"/>
  <path d="M48 168h64l-6 16H54l-6-16Z" fill="url(#gBase)" stroke="#FFF3D0" stroke-opacity="0.45" stroke-width="1"/>
  <rect x="62" y="148" width="36" height="22" rx="4" fill="url(#gStem)"/>
  <path d="M58 148h44c-2 10-10 16-22 16s-20-6-22-16Z" fill="#8A6828" opacity="0.55"/>
  <path d="M42 36h76v40c0 28-18 48-38 48S42 104 42 76V36Z" fill="url(#gCup)" filter="url(#gGlow)" stroke="#FFF8E8" stroke-opacity="0.55" stroke-width="1.4"/>
  <path d="M48 40h18c2 18 2 34-2 48-8 2-14-8-16-22V40Z" fill="url(#gShine)"/>
  <path d="M42 44H28c-6 0-10 5-10 12 0 14 10 24 24 26" stroke="url(#gCup)" stroke-width="7" stroke-linecap="round"/>
  <path d="M118 44h14c6 0 10 5 10 12 0 14-10 24-24 26" stroke="url(#gCup)" stroke-width="7" stroke-linecap="round"/>
  <path d="M54 28h52c2 0 4 2 4 4v6H50v-6c0-2 2-4 4-4Z" fill="#FFF3D0" stroke="#C9A045" stroke-width="1"/>
  <circle cx="80" cy="22" r="7" fill="url(#gCup)" stroke="#FFF8E8" stroke-width="1.2"/>
  <path d="M80 12v5" stroke="#F6E7C8" stroke-width="2" stroke-linecap="round"/>
</svg>`;

const trophySilver = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 200" width="100%" height="100%" preserveAspectRatio="xMidYMid meet" aria-hidden="true">
  <defs>
    <linearGradient id="sCup" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#FFFFFF"/><stop offset="30%" stop-color="#E6E9EE"/><stop offset="58%" stop-color="#C5C8CE"/><stop offset="82%" stop-color="#8A9098"/><stop offset="100%" stop-color="#4A5058"/>
    </linearGradient>
    <linearGradient id="sShine" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#FFFFFF" stop-opacity="0.8"/><stop offset="50%" stop-color="#E6E9EE" stop-opacity="0.22"/><stop offset="100%" stop-color="#FFFFFF" stop-opacity="0"/>
    </linearGradient>
    <linearGradient id="sStem" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#E6E9EE"/><stop offset="100%" stop-color="#5A6068"/></linearGradient>
    <linearGradient id="sBase" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#F2F4F6"/><stop offset="45%" stop-color="#A0A6AE"/><stop offset="100%" stop-color="#3A4048"/></linearGradient>
    <filter id="sGlow" x="-30%" y="-20%" width="160%" height="150%"><feGaussianBlur stdDeviation="3.5" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
  </defs>
  <ellipse cx="80" cy="188" rx="38" ry="6" fill="#C5C8CE" opacity="0.22"/>
  <path d="M50 168h60l-5 15H55l-5-15Z" fill="url(#sBase)" stroke="#F2F4F6" stroke-opacity="0.4" stroke-width="1"/>
  <rect x="64" y="148" width="32" height="22" rx="4" fill="url(#sStem)"/>
  <path d="M60 148h40c-2 9-9 14-20 14s-18-5-20-14Z" fill="#4A5058" opacity="0.5"/>
  <path d="M46 38h68v36c0 24-16 42-34 42S46 98 46 74V38Z" fill="url(#sCup)" filter="url(#sGlow)" stroke="#F2F4F6" stroke-opacity="0.5" stroke-width="1.2"/>
  <path d="M52 42h16c2 16 2 30-2 42-7 2-12-7-14-20V42Z" fill="url(#sShine)"/>
  <path d="M46 46H34c-5 0-8 4-8 10 0 12 8 20 20 22" stroke="url(#sCup)" stroke-width="6" stroke-linecap="round"/>
  <path d="M114 46h12c5 0 8 4 8 10 0 12-8 20-20 22" stroke="url(#sCup)" stroke-width="6" stroke-linecap="round"/>
  <path d="M56 30h48c2 0 3 2 3 3v5H53v-5c0-1 1-3 3-3Z" fill="#F2F4F6" stroke="#8A9098" stroke-width="1"/>
  <circle cx="80" cy="24" r="6" fill="url(#sCup)" stroke="#FFFFFF" stroke-width="1"/>
</svg>`;

const trophyBronze = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 200" width="100%" height="100%" preserveAspectRatio="xMidYMid meet" aria-hidden="true">
  <defs>
    <linearGradient id="bCup" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#F2D2B4"/><stop offset="30%" stop-color="#E0A878"/><stop offset="58%" stop-color="#C48A5A"/><stop offset="82%" stop-color="#8A5528"/><stop offset="100%" stop-color="#4A2C14"/>
    </linearGradient>
    <linearGradient id="bShine" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#FFE8D0" stop-opacity="0.7"/><stop offset="48%" stop-color="#E0A878" stop-opacity="0.2"/><stop offset="100%" stop-color="#FFFFFF" stop-opacity="0"/>
    </linearGradient>
    <linearGradient id="bStem" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#E0A878"/><stop offset="100%" stop-color="#5A3018"/></linearGradient>
    <linearGradient id="bBase" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#F2D2B4"/><stop offset="45%" stop-color="#A06838"/><stop offset="100%" stop-color="#3A2010"/></linearGradient>
    <filter id="bGlow" x="-30%" y="-20%" width="160%" height="150%"><feGaussianBlur stdDeviation="3.2" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
  </defs>
  <ellipse cx="80" cy="188" rx="36" ry="6" fill="#C48A5A" opacity="0.22"/>
  <path d="M52 168h56l-5 15H57l-5-15Z" fill="url(#bBase)" stroke="#F2D2B4" stroke-opacity="0.35" stroke-width="1"/>
  <rect x="66" y="148" width="28" height="22" rx="4" fill="url(#bStem)"/>
  <path d="M62 148h36c-2 9-8 14-18 14s-16-5-18-14Z" fill="#4A2C14" opacity="0.5"/>
  <path d="M48 40h64v34c0 22-15 40-32 40S48 96 48 74V40Z" fill="url(#bCup)" filter="url(#bGlow)" stroke="#F2D2B4" stroke-opacity="0.45" stroke-width="1.2"/>
  <path d="M54 44h14c2 14 2 28-2 40-6 2-11-6-12-18V44Z" fill="url(#bShine)"/>
  <path d="M48 48H36c-5 0-8 4-8 10 0 11 8 19 20 21" stroke="url(#bCup)" stroke-width="6" stroke-linecap="round"/>
  <path d="M112 48h12c5 0 8 4 8 10 0 11-8 19-20 21" stroke="url(#bCup)" stroke-width="6" stroke-linecap="round"/>
  <path d="M58 32h44c2 0 3 2 3 3v5H55v-5c0-1 1-3 3-3Z" fill="#F2D2B4" stroke="#8A5528" stroke-width="1"/>
  <circle cx="80" cy="26" r="5.5" fill="url(#bCup)" stroke="#F2D2B4" stroke-width="1"/>
</svg>`;

function InlineSvg({ markup, style }: { markup: string; style?: Record<string, string | number> }) {
  if (Platform.OS !== 'web') {
    return null;
  }
  return createElement('div', {
    style: { lineHeight: 0, pointerEvents: 'none', ...(style || {}) },
    'aria-hidden': true,
    dangerouslySetInnerHTML: { __html: markup },
  });
}

function TrophyAsset({ tone, featured }: { tone: 'gold' | 'silver' | 'bronze'; featured?: boolean }) {
  const markup = tone === 'gold' ? trophyGold : tone === 'silver' ? trophySilver : trophyBronze;
  const height = featured ? 118 : 92;
  const width = featured ? 92 : 72;
  if (Platform.OS === 'web') {
    return createElement(
      'div',
      {
        className: featured ? 'utime-hist-trophy utime-hist-trophy-gold' : 'utime-hist-trophy',
        style: { width, height, filter: featured ? 'drop-shadow(0 0 18px rgba(240,215,140,0.55))' : undefined },
        'aria-hidden': true,
      },
      createElement('div', { dangerouslySetInnerHTML: { __html: markup }, style: { width: '100%', height: '100%' } }),
    );
  }
  const color = tone === 'gold' ? metal.goldHot : tone === 'silver' ? metal.silver : metal.bronze;
  return (
    <View style={[styles.nativeTrophy, featured && styles.nativeTrophyFeatured, { borderColor: color }]}>
      <View style={[styles.nativeCup, { backgroundColor: color }]} />
      <View style={[styles.nativeStem, { backgroundColor: color }]} />
      <View style={[styles.nativeBase, { backgroundColor: color }]} />
    </View>
  );
}

export function HistoryPodiumStage({
  first,
  second,
  third,
  reduced,
}: {
  first: number;
  second: number;
  third: number;
  reduced: boolean;
}) {
  const stage = (
    <View style={styles.stage}>
      <OrbitalPlatform reduced={reduced} />
      <View style={styles.trophyRow}>
        <View style={styles.trophyCol}>
          <TrophyAsset tone="silver" />
          <Text style={[styles.placeLabel, { color: metal.silver }]}>2º LUGAR</Text>
          <View style={[styles.countPill, { borderColor: metal.silver }]}>
            <Text style={[styles.countLabel, { color: metal.silver }]}>{`${second}X`}</Text>
          </View>
        </View>
        <View style={[styles.trophyCol, styles.trophyColCenter]}>
          <TrophyAsset tone="gold" featured />
          <Text style={[styles.placeLabel, styles.placeLabelGold]}>1º LUGAR</Text>
          <View style={[styles.countPill, styles.countPillGold]}>
            <Text style={[styles.countLabel, { color: metal.goldHot }]}>{`${first}X`}</Text>
          </View>
        </View>
        <View style={styles.trophyCol}>
          <TrophyAsset tone="bronze" />
          <Text style={[styles.placeLabel, { color: metal.bronze }]}>3º LUGAR</Text>
          <View style={[styles.countPill, { borderColor: metal.bronze }]}>
            <Text style={[styles.countLabel, { color: metal.bronze }]}>{`${third}X`}</Text>
          </View>
        </View>
      </View>
    </View>
  );

  if (Platform.OS === 'web' && !reduced) {
    return createElement('div', { className: 'utime-hist-stage' }, stage);
  }
  return stage;
}

export function ConstancyRing({ percent, subtitle }: { percent: number | null; subtitle: string }) {
  const value = percent == null ? 0 : Math.max(0, Math.min(100, percent));
  const r = 54;
  const c = 2 * Math.PI * r;
  const dash = (value / 100) * c;
  const label = percent == null ? '—' : `${Math.round(percent)}%`;

  if (Platform.OS === 'web') {
    const svg = `<svg width="140" height="140" viewBox="0 0 140 140" aria-hidden="true">
      <circle cx="70" cy="70" r="${r}" fill="none" stroke="rgba(232,200,142,0.14)" stroke-width="10"/>
      <circle cx="70" cy="70" r="${r}" fill="none" stroke="#F0D78C" stroke-width="10" stroke-linecap="round"
        stroke-dasharray="${dash} ${c - dash}" transform="rotate(-90 70 70)"
        style="filter: drop-shadow(0 0 10px rgba(240,215,140,0.65))"/>
      <text x="70" y="76" text-anchor="middle" fill="#F6E7C8" font-size="28" font-family="Barlow Semi Condensed, BarlowSemiCondensed_500Medium, sans-serif" letter-spacing="1">${label}</text>
    </svg>`;
    return (
      <View style={styles.ringWrap}>
        <InlineSvg markup={svg} style={{ width: 140, height: 140 }} />
        <Text style={styles.ringSub}>{subtitle}</Text>
      </View>
    );
  }

  return (
    <View style={styles.ringWrap}>
      <View style={styles.ringNative}>
        <Text style={styles.ringNativeValue}>{label}</Text>
      </View>
      <Text style={styles.ringSub}>{subtitle}</Text>
    </View>
  );
}

export const historyMotionCss = `
@keyframes utime-hist-fade {
  from { opacity: 0; transform: translateY(8px); }
  to { opacity: 1; transform: translateY(0); }
}
@keyframes utime-hist-glow {
  0%, 100% { opacity: 0.7; }
  50% { opacity: 1; }
}
.utime-hist-stage { animation: utime-hist-fade 520ms ease-out both; position: relative; }
.utime-hist-trophy-gold { animation: utime-hist-glow 3.2s ease-in-out infinite; }
.utime-hist-tab-on {
  border: 1px solid rgba(240,215,140,0.95) !important;
  background: linear-gradient(180deg, rgba(246,231,200,0.28) 0%, rgba(20,16,10,0.92) 48%, rgba(232,200,142,0.14) 100%) !important;
  box-shadow: 0 0 18px rgba(232,200,142,0.45), inset 0 1px 0 rgba(255,243,208,0.4) !important;
}
.utime-hist-seg-on {
  border: 1px solid rgba(240,215,140,0.9) !important;
  background: linear-gradient(180deg, rgba(246,231,200,0.22) 0%, rgba(14,12,9,0.92) 100%) !important;
  box-shadow: 0 0 14px rgba(232,200,142,0.35) !important;
}
@media (prefers-reduced-motion: reduce) {
  .utime-hist-stage, .utime-hist-trophy-gold { animation: none !important; }
}
`;

const styles = StyleSheet.create({
  stage: {
    position: 'relative',
    minHeight: 248,
    alignItems: 'center',
    justifyContent: 'flex-end',
    paddingBottom: 28,
    marginBottom: 8,
    overflow: 'visible',
  },
  trophyRow: {
    zIndex: 2,
    width: '100%',
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'center',
    gap: 4,
    paddingHorizontal: 2,
    marginBottom: 18,
  },
  trophyCol: { flex: 1, alignItems: 'center', gap: 5, paddingBottom: 4 },
  trophyColCenter: { transform: [{ translateY: -18 }], paddingBottom: 10 },
  placeLabel: { fontFamily: fonts.display, fontSize: 12, letterSpacing: 0.8 },
  placeLabelGold: { color: metal.goldHot, fontSize: 13, textShadowColor: 'rgba(240,215,140,0.45)', textShadowRadius: 8 },
  countPill: {
    borderRadius: 999,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 3,
    backgroundColor: 'rgba(8,8,10,0.72)',
  },
  countPillGold: {
    borderColor: metal.goldHot,
    boxShadow: '0 0 12px rgba(240,215,140,0.35)',
  },
  countLabel: { fontFamily: fonts.display, fontSize: 15, letterSpacing: 0.4 },
  nativeTrophy: {
    width: 64,
    height: 84,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'flex-end',
    paddingBottom: 8,
    backgroundColor: 'rgba(12,12,14,0.9)',
    gap: 4,
  },
  nativeTrophyFeatured: { width: 78, height: 102, boxShadow: '0 0 18px rgba(240,215,140,0.4)' },
  nativeCup: { width: 28, height: 28, borderRadius: 8, opacity: 0.9 },
  nativeStem: { width: 8, height: 14, borderRadius: 2, opacity: 0.85 },
  nativeBase: { width: 34, height: 8, borderRadius: 3, opacity: 0.9 },
  ringWrap: { alignItems: 'center', gap: 10 },
  ringSub: {
    color: '#C4BEB6',
    fontFamily: fonts.text,
    fontSize: 13,
    lineHeight: 18,
    textAlign: 'center',
  },
  ringNative: {
    width: 132,
    height: 132,
    borderRadius: 999,
    borderWidth: 8,
    borderColor: metal.goldHot,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(10,10,12,0.9)',
    boxShadow: '0 0 22px rgba(240,215,140,0.35)',
  },
  ringNativeValue: { color: palette.textChampagne, fontFamily: fonts.display, fontSize: 32 },
});
