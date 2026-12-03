import { createElement } from 'react';
import { Platform, StyleSheet, View } from 'react-native';

import { circlePalette as palette } from '@/components/circle-palette';

const platformSvg = `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 520 180" width="100%" height="100%" preserveAspectRatio="xMidYMid meet" aria-hidden="true">
  <defs>
    <radialGradient id="orbitFloor" cx="50%" cy="38%" r="62%">
      <stop offset="0%" stop-color="#FFF3D0" stop-opacity="0.55"/>
      <stop offset="28%" stop-color="#F0D78C" stop-opacity="0.28"/>
      <stop offset="62%" stop-color="#C9A045" stop-opacity="0.12"/>
      <stop offset="100%" stop-color="#050505" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="orbitRim" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#FFF8E8" stop-opacity="1"/>
      <stop offset="40%" stop-color="#E8C88E" stop-opacity="0.9"/>
      <stop offset="100%" stop-color="#7A5A28" stop-opacity="0.4"/>
    </linearGradient>
    <linearGradient id="orbitSide" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#F0D78C" stop-opacity="0.7"/>
      <stop offset="55%" stop-color="#8A6828" stop-opacity="0.85"/>
      <stop offset="100%" stop-color="#1A1208" stop-opacity="0.98"/>
    </linearGradient>
    <linearGradient id="orbitDeck" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#1A1610"/>
      <stop offset="55%" stop-color="#0B0A08"/>
      <stop offset="100%" stop-color="#050504"/>
    </linearGradient>
    <linearGradient id="orbitShine" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0%" stop-color="#FFFFFF" stop-opacity="0"/>
      <stop offset="32%" stop-color="#FFF8E8" stop-opacity="0.7"/>
      <stop offset="52%" stop-color="#F0D78C" stop-opacity="0.25"/>
      <stop offset="100%" stop-color="#FFFFFF" stop-opacity="0"/>
    </linearGradient>
    <filter id="orbitGlow" x="-25%" y="-50%" width="150%" height="200%">
      <feGaussianBlur stdDeviation="7" result="b"/>
      <feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge>
    </filter>
  </defs>
  <ellipse cx="260" cy="152" rx="228" ry="22" fill="url(#orbitFloor)"/>
  <path d="M42 102 C42 102 88 128 260 128 C432 128 478 102 478 102 L458 118 C458 118 416 142 260 142 C104 142 62 118 62 118 Z" fill="url(#orbitSide)"/>
  <ellipse cx="260" cy="98" rx="218" ry="38" fill="url(#orbitDeck)" stroke="url(#orbitRim)" stroke-width="2.6" filter="url(#orbitGlow)"/>
  <ellipse cx="260" cy="94" rx="188" ry="30" fill="none" stroke="#E8C88E" stroke-opacity="0.5" stroke-width="1.5"/>
  <ellipse cx="260" cy="92" rx="148" ry="22" fill="rgba(232,200,142,0.07)" stroke="#F0D78C" stroke-opacity="0.78" stroke-width="1.9"/>
  <ellipse cx="260" cy="90" rx="96" ry="13" fill="rgba(240,215,140,0.14)" stroke="#FFF3D0" stroke-opacity="0.9" stroke-width="1.5"/>
  <ellipse cx="260" cy="88" rx="48" ry="6" fill="rgba(255,243,208,0.22)" stroke="#FFF8E8" stroke-opacity="0.75" stroke-width="1.1"/>
  <ellipse cx="260" cy="90" rx="214" ry="34" fill="none" stroke="url(#orbitShine)" stroke-width="2.8"/>
  <ellipse cx="260" cy="124" rx="168" ry="10" fill="#F0D78C" opacity="0.28" filter="url(#orbitGlow)"/>
</svg>`;

const ascentSvg = `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 72 40" width="72" height="40" aria-hidden="true">
  <defs>
    <linearGradient id="ascStroke" x1="0" y1="1" x2="1" y2="0">
      <stop offset="0%" stop-color="#7A5A28" stop-opacity="0.35"/>
      <stop offset="45%" stop-color="#E8C88E" stop-opacity="0.9"/>
      <stop offset="100%" stop-color="#F6E7C8" stop-opacity="1"/>
    </linearGradient>
    <linearGradient id="ascFill" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#E8C88E" stop-opacity="0.28"/>
      <stop offset="100%" stop-color="#E8C88E" stop-opacity="0"/>
    </linearGradient>
  </defs>
  <path d="M4 34 L18 28 L30 30 L44 18 L58 12 L68 6 L68 36 L4 36 Z" fill="url(#ascFill)"/>
  <path d="M4 34 L18 28 L30 30 L44 18 L58 12 L68 6" stroke="url(#ascStroke)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
  <circle cx="68" cy="6" r="2.4" fill="#F6E7C8"/>
</svg>`;

const friendsPlanetSvg = `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 88 56" width="88" height="56" aria-hidden="true">
  <defs>
    <radialGradient id="fpCore" cx="62%" cy="38%" r="55%">
      <stop offset="0%" stop-color="#F6E7C8" stop-opacity="0.85"/>
      <stop offset="35%" stop-color="#C9A045" stop-opacity="0.45"/>
      <stop offset="100%" stop-color="#050505" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="fpHorizon" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#F0D78C" stop-opacity="0"/>
      <stop offset="55%" stop-color="#E8C88E" stop-opacity="0.35"/>
      <stop offset="100%" stop-color="#7A5A28" stop-opacity="0.55"/>
    </linearGradient>
  </defs>
  <ellipse cx="58" cy="28" rx="34" ry="22" fill="url(#fpCore)"/>
  <path d="M8 40 C28 28 48 26 80 34 C72 46 40 52 8 40Z" fill="url(#fpHorizon)"/>
  <ellipse cx="58" cy="18" rx="10" ry="4" fill="#FFF3D0" opacity="0.35"/>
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

export function OrbitalPlatform({ reduced }: { reduced: boolean }) {
  if (Platform.OS !== 'web') {
    return (
      <View pointerEvents="none" style={styles.nativeBase}>
        <View style={styles.nativeGlow} />
        <View style={styles.nativeDeck} />
        <View style={styles.nativeRimOuter} />
        <View style={styles.nativeRimMid} />
        <View style={styles.nativeRimInner} />
        <View style={styles.nativeEdge} />
      </View>
    );
  }
  return createElement(
    'div',
    {
      className: reduced ? 'utime-orbit-platform' : 'utime-orbit-platform utime-orbit-ring',
      style: {
        position: 'absolute',
        left: '50%',
        bottom: -10,
        width: '112%',
        maxWidth: 460,
        height: 138,
        transform: 'translateX(-50%)',
        pointerEvents: 'none',
        zIndex: 0,
      },
      'aria-hidden': true,
    },
    createElement('div', { dangerouslySetInnerHTML: { __html: platformSvg }, style: { width: '100%', height: '100%' } }),
  );
}

export function PodiumHorizonFlare() {
  if (Platform.OS !== 'web') {
    return <View pointerEvents="none" style={styles.flareNative} />;
  }
  return createElement('div', {
    className: 'utime-podium-flare',
    'aria-hidden': true,
    style: {
      position: 'absolute',
      left: '50%',
      top: -36,
      width: 280,
      height: 160,
      transform: 'translateX(-50%)',
      pointerEvents: 'none',
      zIndex: 0,
      background:
        'radial-gradient(ellipse at 50% 38%, rgba(255,243,208,0.55) 0%, rgba(240,215,140,0.28) 26%, rgba(201,160,69,0.14) 48%, rgba(5,5,5,0) 72%)',
      filter: 'blur(0.5px)',
    },
  });
}

export function HeaderOrbitArt() {
  if (Platform.OS !== 'web') {
    return <View pointerEvents="none" style={styles.headerOrbitNative} />;
  }
  return createElement(
    'svg',
    {
      width: 86,
      height: 48,
      viewBox: '0 0 86 48',
      style: { position: 'absolute', right: -14, top: -10, opacity: 0.82, pointerEvents: 'none' },
      'aria-hidden': true,
    },
    createElement('ellipse', {
      cx: 44,
      cy: 26,
      rx: 36,
      ry: 14,
      fill: 'none',
      stroke: 'rgba(232,200,142,0.5)',
      strokeWidth: 1.15,
    }),
    createElement('ellipse', {
      cx: 44,
      cy: 26,
      rx: 24,
      ry: 8.5,
      fill: 'none',
      stroke: 'rgba(240,215,140,0.35)',
      strokeWidth: 0.9,
    }),
    createElement('ellipse', {
      cx: 44,
      cy: 26,
      rx: 12,
      ry: 4,
      fill: 'rgba(232,200,142,0.1)',
      stroke: 'rgba(246,231,200,0.55)',
      strokeWidth: 0.8,
    }),
    createElement('circle', { cx: 72, cy: 18, r: 2.6, fill: 'rgba(246,231,200,0.95)' }),
    createElement('circle', { cx: 18, cy: 30, r: 1.4, fill: 'rgba(232,200,142,0.7)' }),
  );
}

export function HistoryAscentMark() {
  if (Platform.OS !== 'web') {
    return (
      <View style={styles.ascentNative}>
        <View style={styles.ascentLine} />
        <View style={styles.ascentDot} />
      </View>
    );
  }
  return <InlineSvg markup={ascentSvg} style={{ width: 72, height: 40, opacity: 0.92 }} />;
}

export function FriendsPlanetDetail() {
  if (Platform.OS !== 'web') {
    return <View pointerEvents="none" style={styles.friendsPlanetNative} />;
  }
  return (
    <InlineSvg
      markup={friendsPlanetSvg}
      style={{
        position: 'absolute',
        right: -6,
        bottom: -8,
        width: 96,
        height: 60,
        opacity: 0.55,
      }}
    />
  );
}

const styles = StyleSheet.create({
  nativeBase: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: 88,
    alignItems: 'center',
    justifyContent: 'flex-end',
  },
  nativeGlow: {
    position: 'absolute',
    bottom: 4,
    width: '88%',
    height: 28,
    borderRadius: 999,
    backgroundColor: 'rgba(232,200,142,0.12)',
  },
  nativeDeck: {
    position: 'absolute',
    bottom: 18,
    width: '94%',
    height: 42,
    borderRadius: 999,
    backgroundColor: '#0B0A08',
    borderWidth: 1.5,
    borderColor: 'rgba(232,200,142,0.55)',
  },
  nativeRimOuter: {
    position: 'absolute',
    bottom: 24,
    width: '78%',
    height: 28,
    borderRadius: 999,
    borderWidth: 1.2,
    borderColor: 'rgba(232,200,142,0.45)',
  },
  nativeRimMid: {
    position: 'absolute',
    bottom: 30,
    width: '56%',
    height: 18,
    borderRadius: 999,
    borderWidth: 1.3,
    borderColor: 'rgba(240,215,140,0.65)',
    backgroundColor: 'rgba(232,200,142,0.06)',
  },
  nativeRimInner: {
    position: 'absolute',
    bottom: 34,
    width: '32%',
    height: 10,
    borderRadius: 999,
    borderWidth: 1.4,
    borderColor: 'rgba(246,231,200,0.8)',
    backgroundColor: 'rgba(240,215,140,0.12)',
  },
  nativeEdge: {
    position: 'absolute',
    bottom: 10,
    width: '70%',
    height: 10,
    borderRadius: 999,
    backgroundColor: 'rgba(240,215,140,0.18)',
  },
  flareNative: {
    position: 'absolute',
    alignSelf: 'center',
    top: -20,
    width: 220,
    height: 120,
    borderRadius: 999,
    backgroundColor: 'rgba(232,200,142,0.12)',
  },
  headerOrbitNative: {
    position: 'absolute',
    right: -4,
    top: 2,
    width: 62,
    height: 32,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: 'rgba(232,200,142,0.4)',
  },
  ascentNative: {
    width: 54,
    height: 28,
    justifyContent: 'flex-end',
  },
  ascentLine: {
    height: 2,
    width: '100%',
    backgroundColor: palette.champagne,
    transform: [{ rotate: '-18deg' }],
    opacity: 0.85,
  },
  ascentDot: {
    position: 'absolute',
    right: 0,
    top: 2,
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#F6E7C8',
  },
  friendsPlanetNative: {
    position: 'absolute',
    right: 0,
    bottom: 0,
    width: 72,
    height: 40,
    borderTopLeftRadius: 999,
    backgroundColor: 'rgba(232,200,142,0.12)',
  },
});
