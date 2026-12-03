import { createElement } from 'react';
import { Platform, StyleSheet, Text, View } from 'react-native';

import { OrbitalPlatform, PodiumHorizonFlare } from '@/components/circle-orbital-art';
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

/** Troféu ouro — rim light + specular + pedestal (concept, sem WebGL). */
const trophyGold = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 260" width="100%" height="100%" preserveAspectRatio="xMidYMid meet" aria-hidden="true">
  <defs>
    <linearGradient id="gCup" x1="0.1" y1="0" x2="0.95" y2="1">
      <stop offset="0%" stop-color="#FFFDF8"/><stop offset="14%" stop-color="#FFF6DC"/><stop offset="36%" stop-color="#F2D78A"/>
      <stop offset="58%" stop-color="#D4A84A"/><stop offset="78%" stop-color="#9A6E28"/><stop offset="100%" stop-color="#4A3010"/>
    </linearGradient>
    <linearGradient id="gShine" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#FFFFFF" stop-opacity="0.98"/><stop offset="28%" stop-color="#FFF8E8" stop-opacity="0.55"/>
      <stop offset="62%" stop-color="#F0D78C" stop-opacity="0.14"/><stop offset="100%" stop-color="#FFFFFF" stop-opacity="0"/>
    </linearGradient>
    <linearGradient id="gRimLite" x1="0" y1="0.5" x2="1" y2="0.5">
      <stop offset="0%" stop-color="#FFFDF6" stop-opacity="0"/><stop offset="18%" stop-color="#FFF8E8" stop-opacity="0.95"/>
      <stop offset="50%" stop-color="#F0D78C" stop-opacity="0.35"/><stop offset="82%" stop-color="#FFF8E8" stop-opacity="0.9"/>
      <stop offset="100%" stop-color="#FFFDF6" stop-opacity="0"/>
    </linearGradient>
    <linearGradient id="gRim" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#FFFDF6"/><stop offset="45%" stop-color="#F0D78C"/><stop offset="100%" stop-color="#7A5820"/></linearGradient>
    <linearGradient id="gStem" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#FFF3D0"/><stop offset="35%" stop-color="#D4A84A"/><stop offset="100%" stop-color="#4A3010"/></linearGradient>
    <linearGradient id="gKnob" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#FFFDF6"/><stop offset="45%" stop-color="#F0D78C"/><stop offset="100%" stop-color="#6A4818"/></linearGradient>
    <linearGradient id="gPlinth" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#322818"/><stop offset="40%" stop-color="#16120C"/><stop offset="100%" stop-color="#050403"/></linearGradient>
    <linearGradient id="gPlinthEdge" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#FFF6DC" stop-opacity="1"/><stop offset="50%" stop-color="#E8C88E" stop-opacity="0.85"/><stop offset="100%" stop-color="#7A5A28" stop-opacity="0.6"/></linearGradient>
    <radialGradient id="gHalo" cx="50%" cy="40%" r="58%"><stop offset="0%" stop-color="#FFFDF6" stop-opacity="0.72"/><stop offset="38%" stop-color="#F0D78C" stop-opacity="0.32"/><stop offset="100%" stop-color="#F0D78C" stop-opacity="0"/></radialGradient>
    <radialGradient id="gFloor" cx="50%" cy="50%" r="50%"><stop offset="0%" stop-color="#FFF3D0" stop-opacity="0.55"/><stop offset="55%" stop-color="#E8C88E" stop-opacity="0.18"/><stop offset="100%" stop-color="#050505" stop-opacity="0"/></radialGradient>
    <filter id="gSoft" x="-40%" y="-30%" width="180%" height="170%"><feGaussianBlur stdDeviation="4.2" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
    <filter id="gRimBlur" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="1.4"/></filter>
  </defs>
  <ellipse cx="100" cy="250" rx="64" ry="11" fill="url(#gFloor)"/>
  <path d="M44 214 H156 L147 248 H53 Z" fill="url(#gPlinth)" stroke="url(#gPlinthEdge)" stroke-width="1.6"/>
  <path d="M50 214 H150 L143 230 H57 Z" fill="#1C1610" opacity="0.92"/>
  <path d="M52 214 H148" stroke="#FFF3D0" stroke-opacity="0.55" stroke-width="1.2"/>
  <rect x="76" y="184" width="48" height="32" rx="5" fill="url(#gStem)" stroke="#FFF3D0" stroke-opacity="0.4" stroke-width="1.1"/>
  <path d="M70 184 H130 C126 200 114 210 100 210 C86 210 74 200 70 184Z" fill="#6A4A1E" opacity="0.75"/>
  <ellipse cx="100" cy="76" rx="78" ry="78" fill="url(#gHalo)"/>
  <path d="M50 46 H150 V96 C150 134 128 162 100 162 C72 162 50 134 50 96 Z" fill="url(#gCup)" filter="url(#gSoft)" stroke="#FFF8E8" stroke-opacity="0.72" stroke-width="1.8"/>
  <path d="M50 48 H150" stroke="url(#gRimLite)" stroke-width="3.2" filter="url(#gRimBlur)"/>
  <path d="M58 52 H90 C92 78 92 104 86 128 C72 130 62 110 56 86 V52 Z" fill="url(#gShine)"/>
  <path d="M118 56 H138 C136 78 134 100 128 120" stroke="#FFFDF6" stroke-opacity="0.22" stroke-width="2.4" stroke-linecap="round" fill="none"/>
  <path d="M68 116 H132" stroke="#FFF8E8" stroke-opacity="0.28" stroke-width="1.3"/>
  <path d="M50 56 H26 C15 56 9 66 9 78 C9 102 28 120 50 124" stroke="url(#gCup)" stroke-width="10" stroke-linecap="round" fill="none"/>
  <path d="M150 56 H174 C185 56 191 66 191 78 C191 102 172 120 150 124" stroke="url(#gCup)" stroke-width="10" stroke-linecap="round" fill="none"/>
  <path d="M50 56 H26 C15 56 9 66 9 78 C9 102 28 120 50 124" stroke="#FFFDF6" stroke-opacity="0.38" stroke-width="2.6" stroke-linecap="round" fill="none"/>
  <path d="M150 56 H174 C185 56 191 66 191 78 C191 102 172 120 150 124" stroke="#FFFDF6" stroke-opacity="0.38" stroke-width="2.6" stroke-linecap="round" fill="none"/>
  <path d="M62 34 H138 C143 34 147 38 147 43 V54 H53 V43 C53 38 57 34 62 34 Z" fill="url(#gRim)" stroke="#C9A045" stroke-width="1.1"/>
  <path d="M62 34 H138" stroke="#FFFDF6" stroke-opacity="0.65" stroke-width="1.4"/>
  <circle cx="100" cy="26" r="10" fill="url(#gKnob)" stroke="#FFF8E8" stroke-width="1.4"/>
  <path d="M100 11 V18" stroke="#FFF3D0" stroke-width="2.6" stroke-linecap="round"/>
  <circle cx="100" cy="9" r="2.8" fill="#FFFDF6"/>
</svg>`;

const trophySilver = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 260" width="100%" height="100%" preserveAspectRatio="xMidYMid meet" aria-hidden="true">
  <defs>
    <linearGradient id="sCup" x1="0.1" y1="0" x2="0.95" y2="1">
      <stop offset="0%" stop-color="#FFFFFF"/><stop offset="18%" stop-color="#F6F8FA"/><stop offset="42%" stop-color="#D4D8DE"/>
      <stop offset="68%" stop-color="#9AA0A8"/><stop offset="100%" stop-color="#3A4048"/>
    </linearGradient>
    <linearGradient id="sShine" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#FFFFFF" stop-opacity="1"/><stop offset="35%" stop-color="#E8ECF0" stop-opacity="0.48"/><stop offset="100%" stop-color="#FFFFFF" stop-opacity="0"/>
    </linearGradient>
    <linearGradient id="sRimLite" x1="0" y1="0.5" x2="1" y2="0.5">
      <stop offset="0%" stop-color="#FFFFFF" stop-opacity="0"/><stop offset="22%" stop-color="#FFFFFF" stop-opacity="0.9"/>
      <stop offset="50%" stop-color="#C5C8CE" stop-opacity="0.3"/><stop offset="78%" stop-color="#FFFFFF" stop-opacity="0.85"/><stop offset="100%" stop-color="#FFFFFF" stop-opacity="0"/>
    </linearGradient>
    <linearGradient id="sRim" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#FFFFFF"/><stop offset="55%" stop-color="#C5C8CE"/><stop offset="100%" stop-color="#5A6068"/></linearGradient>
    <linearGradient id="sStem" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#F8FAFC"/><stop offset="40%" stop-color="#A0A6AE"/><stop offset="100%" stop-color="#2A3038"/></linearGradient>
    <linearGradient id="sPlinth" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#2A2E34"/><stop offset="50%" stop-color="#121418"/><stop offset="100%" stop-color="#060708"/></linearGradient>
    <linearGradient id="sEdge" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#FFFFFF" stop-opacity="0.92"/><stop offset="100%" stop-color="#8A9098" stop-opacity="0.55"/></linearGradient>
    <radialGradient id="sHalo" cx="50%" cy="40%" r="55%"><stop offset="0%" stop-color="#FFFFFF" stop-opacity="0.48"/><stop offset="50%" stop-color="#C5C8CE" stop-opacity="0.16"/><stop offset="100%" stop-color="#C5C8CE" stop-opacity="0"/></radialGradient>
    <filter id="sSoft" x="-40%" y="-30%" width="180%" height="170%"><feGaussianBlur stdDeviation="3.4" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
  </defs>
  <ellipse cx="100" cy="250" rx="56" ry="9" fill="#C5C8CE" opacity="0.28"/>
  <path d="M50 214 H150 L142 246 H58 Z" fill="url(#sPlinth)" stroke="url(#sEdge)" stroke-width="1.3"/>
  <path d="M56 214 H144 L138 228 H62 Z" fill="#181A1E" opacity="0.92"/>
  <path d="M56 214 H144" stroke="#FFFFFF" stroke-opacity="0.4" stroke-width="1"/>
  <rect x="78" y="184" width="44" height="32" rx="5" fill="url(#sStem)" stroke="#F2F4F6" stroke-opacity="0.35" stroke-width="1"/>
  <path d="M72 184 H128 C124 198 112 208 100 208 C88 208 76 198 72 184Z" fill="#4A5058" opacity="0.6"/>
  <ellipse cx="100" cy="78" rx="70" ry="70" fill="url(#sHalo)"/>
  <path d="M54 48 H146 V96 C146 130 126 156 100 156 C74 156 54 130 54 96 Z" fill="url(#sCup)" filter="url(#sSoft)" stroke="#F8FAFC" stroke-opacity="0.65" stroke-width="1.5"/>
  <path d="M54 50 H146" stroke="url(#sRimLite)" stroke-width="2.8"/>
  <path d="M62 54 H90 C92 78 92 102 86 124 C74 126 64 108 58 86 V54 Z" fill="url(#sShine)"/>
  <path d="M54 58 H32 C22 58 16 66 16 76 C16 98 32 114 54 118" stroke="url(#sCup)" stroke-width="9" stroke-linecap="round" fill="none"/>
  <path d="M146 58 H168 C178 58 184 66 184 76 C184 98 168 114 146 118" stroke="url(#sCup)" stroke-width="9" stroke-linecap="round" fill="none"/>
  <path d="M54 58 H32 C22 58 16 66 16 76 C16 98 32 114 54 118" stroke="#FFFFFF" stroke-opacity="0.32" stroke-width="2.2" stroke-linecap="round" fill="none"/>
  <path d="M146 58 H168 C178 58 184 66 184 76 C184 98 168 114 146 118" stroke="#FFFFFF" stroke-opacity="0.32" stroke-width="2.2" stroke-linecap="round" fill="none"/>
  <path d="M64 36 H136 C141 36 145 40 145 45 V54 H55 V45 C55 40 59 36 64 36 Z" fill="url(#sRim)" stroke="#8A9098" stroke-width="1"/>
  <path d="M64 36 H136" stroke="#FFFFFF" stroke-opacity="0.7" stroke-width="1.2"/>
  <circle cx="100" cy="28" r="9" fill="url(#sCup)" stroke="#FFFFFF" stroke-width="1.2"/>
</svg>`;

const trophyBronze = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 260" width="100%" height="100%" preserveAspectRatio="xMidYMid meet" aria-hidden="true">
  <defs>
    <linearGradient id="bCup" x1="0.1" y1="0" x2="0.95" y2="1">
      <stop offset="0%" stop-color="#FFF0E0"/><stop offset="18%" stop-color="#E8B888"/><stop offset="42%" stop-color="#C48A5A"/>
      <stop offset="68%" stop-color="#8A5528"/><stop offset="100%" stop-color="#2E180C"/>
    </linearGradient>
    <linearGradient id="bShine" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#FFF4E8" stop-opacity="0.92"/><stop offset="38%" stop-color="#E0A878" stop-opacity="0.4"/><stop offset="100%" stop-color="#FFFFFF" stop-opacity="0"/>
    </linearGradient>
    <linearGradient id="bRimLite" x1="0" y1="0.5" x2="1" y2="0.5">
      <stop offset="0%" stop-color="#FFF0E0" stop-opacity="0"/><stop offset="22%" stop-color="#FFE8D0" stop-opacity="0.88"/>
      <stop offset="50%" stop-color="#C48A5A" stop-opacity="0.28"/><stop offset="78%" stop-color="#FFE8D0" stop-opacity="0.82"/><stop offset="100%" stop-color="#FFF0E0" stop-opacity="0"/>
    </linearGradient>
    <linearGradient id="bRim" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#F8DCC4"/><stop offset="55%" stop-color="#C48A5A"/><stop offset="100%" stop-color="#5A3014"/></linearGradient>
    <linearGradient id="bStem" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#E8B888"/><stop offset="40%" stop-color="#A06838"/><stop offset="100%" stop-color="#2E180C"/></linearGradient>
    <linearGradient id="bPlinth" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#2E1E14"/><stop offset="50%" stop-color="#14100C"/><stop offset="100%" stop-color="#060403"/></linearGradient>
    <linearGradient id="bEdge" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#F2D2B4" stop-opacity="0.92"/><stop offset="100%" stop-color="#8A5528" stop-opacity="0.55"/></linearGradient>
    <radialGradient id="bHalo" cx="50%" cy="40%" r="55%"><stop offset="0%" stop-color="#FFE8D0" stop-opacity="0.42"/><stop offset="50%" stop-color="#C48A5A" stop-opacity="0.14"/><stop offset="100%" stop-color="#C48A5A" stop-opacity="0"/></radialGradient>
    <filter id="bSoft" x="-40%" y="-30%" width="180%" height="170%"><feGaussianBlur stdDeviation="3.2" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
  </defs>
  <ellipse cx="100" cy="250" rx="52" ry="8.5" fill="#C48A5A" opacity="0.28"/>
  <path d="M54 214 H146 L139 246 H61 Z" fill="url(#bPlinth)" stroke="url(#bEdge)" stroke-width="1.3"/>
  <path d="M60 214 H140 L134 228 H66 Z" fill="#1A120E" opacity="0.92"/>
  <path d="M60 214 H140" stroke="#F2D2B4" stroke-opacity="0.4" stroke-width="1"/>
  <rect x="80" y="184" width="40" height="32" rx="5" fill="url(#bStem)" stroke="#F2D2B4" stroke-opacity="0.32" stroke-width="1"/>
  <path d="M74 184 H126 C122 198 110 208 100 208 C90 208 78 198 74 184Z" fill="#4A2C14" opacity="0.6"/>
  <ellipse cx="100" cy="80" rx="66" ry="66" fill="url(#bHalo)"/>
  <path d="M56 50 H144 V96 C144 128 124 152 100 152 C76 152 56 128 56 96 Z" fill="url(#bCup)" filter="url(#bSoft)" stroke="#F2D2B4" stroke-opacity="0.58" stroke-width="1.4"/>
  <path d="M56 52 H144" stroke="url(#bRimLite)" stroke-width="2.6"/>
  <path d="M64 56 H90 C92 78 92 100 86 120 C74 122 64 106 58 86 V56 Z" fill="url(#bShine)"/>
  <path d="M56 60 H36 C27 60 21 67 21 76 C21 96 36 112 56 116" stroke="url(#bCup)" stroke-width="8.5" stroke-linecap="round" fill="none"/>
  <path d="M144 60 H164 C173 60 179 67 179 76 C179 96 164 112 144 116" stroke="url(#bCup)" stroke-width="8.5" stroke-linecap="round" fill="none"/>
  <path d="M56 60 H36 C27 60 21 67 21 76 C21 96 36 112 56 116" stroke="#FFF0E0" stroke-opacity="0.3" stroke-width="2" stroke-linecap="round" fill="none"/>
  <path d="M144 60 H164 C173 60 179 67 179 76 C179 96 164 112 144 116" stroke="#FFF0E0" stroke-opacity="0.3" stroke-width="2" stroke-linecap="round" fill="none"/>
  <path d="M66 38 H134 C139 38 143 42 143 47 V56 H57 V47 C57 42 61 38 66 38 Z" fill="url(#bRim)" stroke="#8A5528" stroke-width="1"/>
  <path d="M66 38 H134" stroke="#FFF0E0" stroke-opacity="0.55" stroke-width="1.2"/>
  <circle cx="100" cy="30" r="8.5" fill="url(#bCup)" stroke="#F2D2B4" stroke-width="1.2"/>
</svg>`;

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
              ? 'drop-shadow(0 0 28px rgba(240,215,140,0.88)) drop-shadow(0 8px 18px rgba(0,0,0,0.55))'
              : size === 'stage'
                ? 'drop-shadow(0 0 14px rgba(232,200,142,0.38)) drop-shadow(0 6px 12px rgba(0,0,0,0.45))'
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
      <PodiumHorizonFlare />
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

export function ConstancyRing({
  percent,
  subtitle,
  showSubtitle = true,
  size = 168,
}: {
  percent: number | null;
  subtitle: string;
  showSubtitle?: boolean;
  size?: number;
}) {
  const value = percent == null ? 0 : Math.max(0, Math.min(100, percent));
  const scale = size / 168;
  const r = 58 * scale;
  const c = 2 * Math.PI * r;
  const dash = (value / 100) * c;
  const label = percent == null ? '—' : `${Math.round(percent)}%`;
  const cx = size / 2;

  if (Platform.OS === 'web') {
    const svg = `<svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" aria-hidden="true">
      <defs>
        <radialGradient id="ringCore" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stop-color="#FFF8E8" stop-opacity="0.34"/>
          <stop offset="42%" stop-color="#F0D78C" stop-opacity="0.14"/>
          <stop offset="100%" stop-color="#050505" stop-opacity="0"/>
        </radialGradient>
        <linearGradient id="ringStroke" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#FFFDF6"/>
          <stop offset="40%" stop-color="#F0D78C"/>
          <stop offset="100%" stop-color="#C9A045"/>
        </linearGradient>
        <filter id="ringGlow" x="-45%" y="-45%" width="190%" height="190%">
          <feGaussianBlur stdDeviation="${6.5 * scale}" result="b"/>
          <feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge>
        </filter>
      </defs>
      <circle cx="${cx}" cy="${cx}" r="${74 * scale}" fill="url(#ringCore)"/>
      <circle cx="${cx}" cy="${cx}" r="${r}" fill="none" stroke="rgba(232,200,142,0.2)" stroke-width="${13 * scale}"/>
      <circle cx="${cx}" cy="${cx}" r="${r}" fill="none" stroke="url(#ringStroke)" stroke-width="${12 * scale}" stroke-linecap="round"
        stroke-dasharray="${dash} ${Math.max(0.01, c - dash)}" transform="rotate(-90 ${cx} ${cx})"
        filter="url(#ringGlow)" style="filter: drop-shadow(0 0 18px rgba(240,215,140,0.9))"/>
      <circle cx="${cx}" cy="${cx}" r="${46 * scale}" fill="none" stroke="rgba(240,215,140,0.28)" stroke-width="${1.4 * scale}"/>
      <text x="${cx}" y="${cx + 8 * scale}" text-anchor="middle" fill="#FFF6DC" font-size="${36 * scale}" font-family="Barlow Semi Condensed, BarlowSemiCondensed_500Medium, sans-serif" letter-spacing="1.4">${label}</text>
    </svg>`;
    return (
      <View style={styles.ringWrap}>
        {createElement('div', {
          className: 'utime-hist-ring',
          style: { width: size, height: size, lineHeight: 0 },
          'aria-hidden': true,
          dangerouslySetInnerHTML: { __html: svg },
        })}
        {showSubtitle ? <Text style={styles.ringSub}>{subtitle}</Text> : null}
      </View>
    );
  }

  return (
    <View style={styles.ringWrap}>
      <View style={[styles.ringNative, { width: size * 0.9, height: size * 0.9 }]}>
        <Text style={[styles.ringNativeValue, { fontSize: 34 * scale }]}>{label}</Text>
      </View>
      {showSubtitle ? <Text style={styles.ringSub}>{subtitle}</Text> : null}
    </View>
  );
}

export const historyMotionCss = `
@keyframes utime-hist-fade {
  from { opacity: 0; transform: translateY(10px); }
  to { opacity: 1; transform: translateY(0); }
}
@keyframes utime-hist-glow {
  0%, 100% { filter: drop-shadow(0 0 18px rgba(240,215,140,0.55)) drop-shadow(0 10px 16px rgba(0,0,0,0.45)); opacity: 0.94; }
  50% { filter: drop-shadow(0 0 34px rgba(240,215,140,0.95)) drop-shadow(0 12px 20px rgba(0,0,0,0.5)); opacity: 1; }
}
@keyframes utime-hist-ring-pulse {
  0%, 100% { filter: drop-shadow(0 0 14px rgba(240,215,140,0.55)); }
  50% { filter: drop-shadow(0 0 28px rgba(240,215,140,0.95)); }
}
@keyframes utime-hist-flare {
  0%, 100% { opacity: 0.72; transform: translateX(-50%) scale(1); }
  50% { opacity: 1; transform: translateX(-50%) scale(1.04); }
}
.utime-podium-flare { animation: utime-hist-flare 4.2s ease-in-out infinite; }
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
  .utime-hist-stage, .utime-hist-trophy-gold, .utime-hist-ring, .utime-podium-flare { animation: none !important; }
}
`;

const styles = StyleSheet.create({
  stage: {
    position: 'relative',
    minHeight: 332,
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
  trophyColCenter: { transform: [{ translateY: -22 }], zIndex: 3 },
  podiumBlock: {
    width: '92%',
    maxWidth: 108,
    borderRadius: 12,
    borderWidth: 1.35,
    backgroundColor: 'rgba(6,6,8,0.96)',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
    paddingHorizontal: 4,
    overflow: 'hidden',
    boxShadow: '0 0 18px rgba(232,200,142,0.32), inset 0 -10px 18px rgba(0,0,0,0.45)',
  },
  podiumBlockShine: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 3,
    opacity: 0.9,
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
