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

/** Troféu ouro — acabamento metálico + base individual (concept sheet). */
const trophyGold = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 260" width="100%" height="100%" preserveAspectRatio="xMidYMid meet" aria-hidden="true">
  <defs>
    <linearGradient id="gCup" x1="0.12" y1="0" x2="0.92" y2="1">
      <stop offset="0%" stop-color="#FFFDF6"/><stop offset="18%" stop-color="#FFF3D0"/><stop offset="42%" stop-color="#F0D78C"/>
      <stop offset="68%" stop-color="#D4A84A"/><stop offset="88%" stop-color="#9A6E28"/><stop offset="100%" stop-color="#5A3C14"/>
    </linearGradient>
    <linearGradient id="gShine" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#FFFFFF" stop-opacity="0.92"/><stop offset="35%" stop-color="#FFF8E8" stop-opacity="0.45"/>
      <stop offset="70%" stop-color="#F0D78C" stop-opacity="0.12"/><stop offset="100%" stop-color="#FFFFFF" stop-opacity="0"/>
    </linearGradient>
    <linearGradient id="gRim" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#FFF8E8"/><stop offset="55%" stop-color="#E8C88E"/><stop offset="100%" stop-color="#8A6828"/></linearGradient>
    <linearGradient id="gStem" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#F6E7C8"/><stop offset="40%" stop-color="#C9A045"/><stop offset="100%" stop-color="#5A4018"/></linearGradient>
    <linearGradient id="gKnob" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#FFF8E8"/><stop offset="50%" stop-color="#E8C88E"/><stop offset="100%" stop-color="#7A5A28"/></linearGradient>
    <linearGradient id="gPlinth" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#2A2218"/><stop offset="45%" stop-color="#14100C"/><stop offset="100%" stop-color="#070605"/></linearGradient>
    <linearGradient id="gPlinthEdge" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#FFF3D0" stop-opacity="0.95"/><stop offset="50%" stop-color="#E8C88E" stop-opacity="0.75"/><stop offset="100%" stop-color="#7A5A28" stop-opacity="0.55"/></linearGradient>
    <radialGradient id="gGlow" cx="50%" cy="42%" r="55%"><stop offset="0%" stop-color="#FFF8E8" stop-opacity="0.55"/><stop offset="55%" stop-color="#F0D78C" stop-opacity="0.18"/><stop offset="100%" stop-color="#F0D78C" stop-opacity="0"/></radialGradient>
    <filter id="gSoft" x="-35%" y="-25%" width="170%" height="160%"><feGaussianBlur stdDeviation="3.8" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
  </defs>
  <ellipse cx="100" cy="248" rx="58" ry="9" fill="#F0D78C" opacity="0.28"/>
  <path d="M46 214 H154 L146 246 H54 Z" fill="url(#gPlinth)" stroke="url(#gPlinthEdge)" stroke-width="1.4"/>
  <path d="M52 214 H148 L142 228 H58 Z" fill="#1A1610" opacity="0.9"/>
  <rect x="78" y="186" width="44" height="30" rx="5" fill="url(#gStem)" stroke="#FFF3D0" stroke-opacity="0.35" stroke-width="1"/>
  <path d="M72 186 H128 C124 200 114 208 100 208 C86 208 76 200 72 186Z" fill="#6A4A1E" opacity="0.7"/>
  <ellipse cx="100" cy="78" rx="70" ry="70" fill="url(#gGlow)"/>
  <path d="M52 48 H148 V96 C148 132 128 158 100 158 C72 158 52 132 52 96 Z" fill="url(#gCup)" filter="url(#gSoft)" stroke="#FFF8E8" stroke-opacity="0.65" stroke-width="1.6"/>
  <path d="M60 54 H86 C88 78 88 102 82 124 C70 126 62 108 58 86 V54 Z" fill="url(#gShine)"/>
  <path d="M70 118 H130" stroke="#FFF8E8" stroke-opacity="0.22" stroke-width="1.2"/>
  <path d="M52 58 H30 C20 58 14 66 14 76 C14 98 30 114 52 118" stroke="url(#gCup)" stroke-width="9" stroke-linecap="round" fill="none"/>
  <path d="M148 58 H170 C180 58 186 66 186 76 C186 98 170 114 148 118" stroke="url(#gCup)" stroke-width="9" stroke-linecap="round" fill="none"/>
  <path d="M52 58 H30 C20 58 14 66 14 76 C14 98 30 114 52 118" stroke="#FFF8E8" stroke-opacity="0.28" stroke-width="2.2" stroke-linecap="round" fill="none"/>
  <path d="M148 58 H170 C180 58 186 66 186 76 C186 98 170 114 148 118" stroke="#FFF8E8" stroke-opacity="0.28" stroke-width="2.2" stroke-linecap="round" fill="none"/>
  <path d="M64 36 H136 C140 36 144 40 144 44 V54 H56 V44 C56 40 60 36 64 36 Z" fill="url(#gRim)" stroke="#C9A045" stroke-width="1"/>
  <circle cx="100" cy="28" r="9" fill="url(#gKnob)" stroke="#FFF8E8" stroke-width="1.3"/>
  <path d="M100 14 V20" stroke="#F6E7C8" stroke-width="2.4" stroke-linecap="round"/>
  <circle cx="100" cy="12" r="2.4" fill="#FFF8E8"/>
</svg>`;

const trophySilver = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 260" width="100%" height="100%" preserveAspectRatio="xMidYMid meet" aria-hidden="true">
  <defs>
    <linearGradient id="sCup" x1="0.12" y1="0" x2="0.92" y2="1">
      <stop offset="0%" stop-color="#FFFFFF"/><stop offset="22%" stop-color="#F2F4F6"/><stop offset="48%" stop-color="#D0D4DA"/>
      <stop offset="72%" stop-color="#9AA0A8"/><stop offset="100%" stop-color="#4A5058"/>
    </linearGradient>
    <linearGradient id="sShine" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#FFFFFF" stop-opacity="0.95"/><stop offset="40%" stop-color="#E6E9EE" stop-opacity="0.4"/><stop offset="100%" stop-color="#FFFFFF" stop-opacity="0"/>
    </linearGradient>
    <linearGradient id="sRim" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#FFFFFF"/><stop offset="55%" stop-color="#C5C8CE"/><stop offset="100%" stop-color="#6A7078"/></linearGradient>
    <linearGradient id="sStem" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#F2F4F6"/><stop offset="45%" stop-color="#A0A6AE"/><stop offset="100%" stop-color="#3A4048"/></linearGradient>
    <linearGradient id="sPlinth" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#24262A"/><stop offset="50%" stop-color="#121418"/><stop offset="100%" stop-color="#070809"/></linearGradient>
    <linearGradient id="sEdge" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#FFFFFF" stop-opacity="0.85"/><stop offset="100%" stop-color="#8A9098" stop-opacity="0.5"/></linearGradient>
    <radialGradient id="sGlow" cx="50%" cy="42%" r="55%"><stop offset="0%" stop-color="#FFFFFF" stop-opacity="0.35"/><stop offset="60%" stop-color="#C5C8CE" stop-opacity="0.12"/><stop offset="100%" stop-color="#C5C8CE" stop-opacity="0"/></radialGradient>
    <filter id="sSoft" x="-35%" y="-25%" width="170%" height="160%"><feGaussianBlur stdDeviation="3.2" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
  </defs>
  <ellipse cx="100" cy="248" rx="52" ry="8" fill="#C5C8CE" opacity="0.22"/>
  <path d="M52 214 H148 L141 246 H59 Z" fill="url(#sPlinth)" stroke="url(#sEdge)" stroke-width="1.2"/>
  <path d="M58 214 H142 L137 226 H63 Z" fill="#181A1E" opacity="0.9"/>
  <rect x="80" y="186" width="40" height="30" rx="5" fill="url(#sStem)" stroke="#F2F4F6" stroke-opacity="0.3" stroke-width="1"/>
  <path d="M74 186 H126 C122 198 112 206 100 206 C88 206 78 198 74 186Z" fill="#4A5058" opacity="0.55"/>
  <ellipse cx="100" cy="80" rx="64" ry="64" fill="url(#sGlow)"/>
  <path d="M56 50 H144 V96 C144 128 126 152 100 152 C74 152 56 128 56 96 Z" fill="url(#sCup)" filter="url(#sSoft)" stroke="#F2F4F6" stroke-opacity="0.55" stroke-width="1.4"/>
  <path d="M64 56 H88 C90 78 90 100 84 120 C74 122 66 106 62 86 V56 Z" fill="url(#sShine)"/>
  <path d="M56 60 H36 C27 60 22 67 22 76 C22 96 36 110 56 114" stroke="url(#sCup)" stroke-width="8" stroke-linecap="round" fill="none"/>
  <path d="M144 60 H164 C173 60 178 67 178 76 C178 96 164 110 144 114" stroke="url(#sCup)" stroke-width="8" stroke-linecap="round" fill="none"/>
  <path d="M66 38 H134 C138 38 142 42 142 46 V54 H58 V46 C58 42 62 38 66 38 Z" fill="url(#sRim)" stroke="#8A9098" stroke-width="1"/>
  <circle cx="100" cy="30" r="8" fill="url(#sCup)" stroke="#FFFFFF" stroke-width="1.1"/>
</svg>`;

const trophyBronze = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 260" width="100%" height="100%" preserveAspectRatio="xMidYMid meet" aria-hidden="true">
  <defs>
    <linearGradient id="bCup" x1="0.12" y1="0" x2="0.92" y2="1">
      <stop offset="0%" stop-color="#FFE8D0"/><stop offset="22%" stop-color="#E8B888"/><stop offset="48%" stop-color="#C48A5A"/>
      <stop offset="72%" stop-color="#8A5528"/><stop offset="100%" stop-color="#3A2010"/>
    </linearGradient>
    <linearGradient id="bShine" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#FFF0E0" stop-opacity="0.85"/><stop offset="40%" stop-color="#E0A878" stop-opacity="0.35"/><stop offset="100%" stop-color="#FFFFFF" stop-opacity="0"/>
    </linearGradient>
    <linearGradient id="bRim" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#F2D2B4"/><stop offset="55%" stop-color="#C48A5A"/><stop offset="100%" stop-color="#6A3818"/></linearGradient>
    <linearGradient id="bStem" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#E0A878"/><stop offset="45%" stop-color="#A06838"/><stop offset="100%" stop-color="#3A2010"/></linearGradient>
    <linearGradient id="bPlinth" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#2A1C14"/><stop offset="50%" stop-color="#14100C"/><stop offset="100%" stop-color="#070504"/></linearGradient>
    <linearGradient id="bEdge" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#F2D2B4" stop-opacity="0.85"/><stop offset="100%" stop-color="#8A5528" stop-opacity="0.5"/></linearGradient>
    <radialGradient id="bGlow" cx="50%" cy="42%" r="55%"><stop offset="0%" stop-color="#F2D2B4" stop-opacity="0.35"/><stop offset="60%" stop-color="#C48A5A" stop-opacity="0.12"/><stop offset="100%" stop-color="#C48A5A" stop-opacity="0"/></radialGradient>
    <filter id="bSoft" x="-35%" y="-25%" width="170%" height="160%"><feGaussianBlur stdDeviation="3" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
  </defs>
  <ellipse cx="100" cy="248" rx="48" ry="7.5" fill="#C48A5A" opacity="0.22"/>
  <path d="M56 214 H144 L138 246 H62 Z" fill="url(#bPlinth)" stroke="url(#bEdge)" stroke-width="1.2"/>
  <path d="M62 214 H138 L133 226 H67 Z" fill="#1A120E" opacity="0.9"/>
  <rect x="82" y="186" width="36" height="30" rx="5" fill="url(#bStem)" stroke="#F2D2B4" stroke-opacity="0.28" stroke-width="1"/>
  <path d="M76 186 H124 C120 198 110 206 100 206 C90 206 80 198 76 186Z" fill="#4A2C14" opacity="0.55"/>
  <ellipse cx="100" cy="82" rx="60" ry="60" fill="url(#bGlow)"/>
  <path d="M58 52 H142 V96 C142 126 124 148 100 148 C76 148 58 126 58 96 Z" fill="url(#bCup)" filter="url(#bSoft)" stroke="#F2D2B4" stroke-opacity="0.5" stroke-width="1.3"/>
  <path d="M66 58 H88 C90 78 90 98 84 116 C74 118 66 104 62 86 V58 Z" fill="url(#bShine)"/>
  <path d="M58 62 H40 C32 62 26 68 26 76 C26 94 40 108 58 112" stroke="url(#bCup)" stroke-width="7.5" stroke-linecap="round" fill="none"/>
  <path d="M142 62 H160 C168 62 174 68 174 76 C174 94 160 108 142 112" stroke="url(#bCup)" stroke-width="7.5" stroke-linecap="round" fill="none"/>
  <path d="M68 40 H132 C136 40 140 44 140 48 V56 H60 V48 C60 44 64 40 68 40 Z" fill="url(#bRim)" stroke="#8A5528" stroke-width="1"/>
  <circle cx="100" cy="32" r="7.5" fill="url(#bCup)" stroke="#F2D2B4" stroke-width="1.1"/>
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

function trophyMarkup(tone: 'gold' | 'silver' | 'bronze') {
  if (tone === 'gold') {
    return trophyGold;
  }
  if (tone === 'silver') {
    return trophySilver;
  }
  return trophyBronze;
}

function TrophyAsset({
  tone,
  featured,
  size = 'stage',
}: {
  tone: 'gold' | 'silver' | 'bronze';
  featured?: boolean;
  size?: 'stage' | 'mini' | 'total';
}) {
  const markup = trophyMarkup(tone);
  const dims =
    size === 'mini'
      ? { width: 36, height: 46 }
      : size === 'total'
        ? { width: 52, height: 66 }
        : featured
          ? { width: 108, height: 138 }
          : { width: 84, height: 108 };

  if (Platform.OS === 'web') {
    return createElement(
      'div',
      {
        className:
          size === 'stage' && featured
            ? 'utime-hist-trophy utime-hist-trophy-gold'
            : size === 'stage'
              ? 'utime-hist-trophy'
              : 'utime-hist-trophy-mini',
        style: {
          width: dims.width,
          height: dims.height,
          filter:
            size === 'stage' && featured
              ? 'drop-shadow(0 0 22px rgba(240,215,140,0.7))'
              : size === 'stage'
                ? 'drop-shadow(0 0 10px rgba(232,200,142,0.28))'
                : undefined,
        },
        'aria-hidden': true,
      },
      createElement('div', {
        dangerouslySetInnerHTML: { __html: markup },
        style: { width: '100%', height: '100%' },
      }),
    );
  }

  const color = tone === 'gold' ? metal.goldHot : tone === 'silver' ? metal.silver : metal.bronze;
  return (
    <View style={[styles.nativeTrophy, featured && styles.nativeTrophyFeatured, size === 'mini' && styles.nativeTrophyMini, { borderColor: color }]}>
      <View style={[styles.nativeCup, { backgroundColor: color }]} />
      <View style={[styles.nativeStem, { backgroundColor: color }]} />
      <View style={[styles.nativeBase, { backgroundColor: color }]} />
    </View>
  );
}

/** Pedestal metálico com altura diferenciada (1º alto · 2º médio · 3º baixo). */
function PodiumBlock({
  place,
  count,
  tone,
  height,
}: {
  place: string;
  count: number;
  tone: string;
  height: number;
}) {
  return (
    <View style={[styles.podiumBlock, { height, borderColor: tone }]}>
      <View style={[styles.podiumBlockShine, { backgroundColor: tone }]} />
      <Text style={[styles.podiumPlace, { color: tone }]}>{place}</Text>
      <Text style={[styles.podiumCount, { color: tone }]}>{`${count}X`}</Text>
    </View>
  );
}

export function HistoryMiniTrophy({ tone }: { tone: 'gold' | 'silver' | 'bronze' }) {
  return <TrophyAsset tone={tone} size="mini" />;
}

export function HistoryTotalTrophy() {
  return <TrophyAsset tone="gold" size="total" />;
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
          <PodiumBlock place="2º LUGAR" count={second} tone={metal.silver} height={48} />
        </View>
        <View style={[styles.trophyCol, styles.trophyColCenter]}>
          <TrophyAsset tone="gold" featured />
          <PodiumBlock place="1º LUGAR" count={first} tone={metal.goldHot} height={68} />
        </View>
        <View style={styles.trophyCol}>
          <TrophyAsset tone="bronze" />
          <PodiumBlock place="3º LUGAR" count={third} tone={metal.bronze} height={38} />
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
  const r = 58;
  const c = 2 * Math.PI * r;
  const dash = (value / 100) * c;
  const label = percent == null ? '—' : `${Math.round(percent)}%`;

  if (Platform.OS === 'web') {
    const svg = `<svg width="168" height="168" viewBox="0 0 168 168" aria-hidden="true">
      <defs>
        <radialGradient id="ringCore" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stop-color="#F0D78C" stop-opacity="0.22"/>
          <stop offset="55%" stop-color="#E8C88E" stop-opacity="0.06"/>
          <stop offset="100%" stop-color="#050505" stop-opacity="0"/>
        </radialGradient>
        <linearGradient id="ringStroke" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#FFF8E8"/>
          <stop offset="45%" stop-color="#F0D78C"/>
          <stop offset="100%" stop-color="#C9A045"/>
        </linearGradient>
        <filter id="ringGlow" x="-40%" y="-40%" width="180%" height="180%">
          <feGaussianBlur stdDeviation="5" result="b"/>
          <feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge>
        </filter>
      </defs>
      <circle cx="84" cy="84" r="72" fill="url(#ringCore)"/>
      <circle cx="84" cy="84" r="${r}" fill="none" stroke="rgba(232,200,142,0.16)" stroke-width="12"/>
      <circle cx="84" cy="84" r="${r}" fill="none" stroke="url(#ringStroke)" stroke-width="11" stroke-linecap="round"
        stroke-dasharray="${dash} ${Math.max(0.01, c - dash)}" transform="rotate(-90 84 84)"
        filter="url(#ringGlow)" style="filter: drop-shadow(0 0 14px rgba(240,215,140,0.75))"/>
      <circle cx="84" cy="84" r="46" fill="none" stroke="rgba(240,215,140,0.18)" stroke-width="1.2"/>
      <text x="84" y="92" text-anchor="middle" fill="#F6E7C8" font-size="34" font-family="Barlow Semi Condensed, BarlowSemiCondensed_500Medium, sans-serif" letter-spacing="1.2">${label}</text>
    </svg>`;
    return (
      <View style={styles.ringWrap}>
        {createElement('div', {
          className: 'utime-hist-ring',
          style: { width: 168, height: 168, lineHeight: 0 },
          'aria-hidden': true,
          dangerouslySetInnerHTML: { __html: svg },
        })}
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
  from { opacity: 0; transform: translateY(10px); }
  to { opacity: 1; transform: translateY(0); }
}
@keyframes utime-hist-glow {
  0%, 100% { filter: drop-shadow(0 0 14px rgba(240,215,140,0.45)); opacity: 0.92; }
  50% { filter: drop-shadow(0 0 26px rgba(240,215,140,0.85)); opacity: 1; }
}
@keyframes utime-hist-ring-pulse {
  0%, 100% { filter: drop-shadow(0 0 10px rgba(240,215,140,0.45)); }
  50% { filter: drop-shadow(0 0 22px rgba(240,215,140,0.85)); }
}
.utime-hist-stage { animation: utime-hist-fade 560ms ease-out both; position: relative; }
.utime-hist-trophy-gold { animation: utime-hist-glow 3.2s ease-in-out infinite; }
.utime-hist-ring { animation: utime-hist-ring-pulse 3.6s ease-in-out infinite; }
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
  .utime-hist-stage, .utime-hist-trophy-gold, .utime-hist-ring { animation: none !important; }
}
`;

const styles = StyleSheet.create({
  stage: {
    position: 'relative',
    minHeight: 318,
    alignItems: 'center',
    justifyContent: 'flex-end',
    paddingTop: 18,
    paddingBottom: 22,
    marginBottom: 6,
    overflow: 'visible',
  },
  trophyRow: {
    zIndex: 2,
    width: '100%',
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'center',
    gap: 2,
    paddingHorizontal: 2,
    marginBottom: 10,
  },
  trophyCol: { flex: 1, alignItems: 'center', gap: 2 },
  trophyColCenter: { transform: [{ translateY: -16 }], zIndex: 3 },
  podiumBlock: {
    width: '92%',
    maxWidth: 108,
    borderRadius: 10,
    borderWidth: 1.2,
    backgroundColor: 'rgba(8,8,10,0.92)',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
    paddingHorizontal: 4,
    overflow: 'hidden',
    boxShadow: '0 0 14px rgba(232,200,142,0.22)',
  },
  podiumBlockShine: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 2,
    opacity: 0.75,
  },
  podiumPlace: { fontFamily: fonts.display, fontSize: 11, letterSpacing: 0.7 },
  podiumCount: { fontFamily: fonts.display, fontSize: 15, letterSpacing: 0.4 },
  nativeTrophy: {
    width: 72,
    height: 96,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'flex-end',
    paddingBottom: 8,
    backgroundColor: 'rgba(12,12,14,0.9)',
    gap: 4,
  },
  nativeTrophyFeatured: { width: 88, height: 116, boxShadow: '0 0 18px rgba(240,215,140,0.4)' },
  nativeTrophyMini: { width: 34, height: 44, paddingBottom: 4 },
  nativeCup: { width: 28, height: 28, borderRadius: 8, opacity: 0.9 },
  nativeStem: { width: 8, height: 14, borderRadius: 2, opacity: 0.85 },
  nativeBase: { width: 34, height: 8, borderRadius: 3, opacity: 0.9 },
  ringWrap: { alignItems: 'center', gap: 12 },
  ringSub: {
    color: '#C4BEB6',
    fontFamily: fonts.text,
    fontSize: 13,
    lineHeight: 18,
    textAlign: 'center',
    paddingHorizontal: 8,
  },
  ringNative: {
    width: 152,
    height: 152,
    borderRadius: 999,
    borderWidth: 10,
    borderColor: metal.goldHot,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(10,10,12,0.9)',
    boxShadow: '0 0 28px rgba(240,215,140,0.45)',
  },
  ringNativeValue: { color: palette.textChampagne, fontFamily: fonts.display, fontSize: 34 },
});
