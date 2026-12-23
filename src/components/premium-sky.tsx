import { Image } from 'expo-image';
import { createElement } from 'react';
import { Platform, StyleSheet, View } from 'react-native';

const planet = require('@/assets/hoje-planet.png');

const stars = [
  [8, 6, 1.1, 0.42],
  [18, 11, 0.8, 0.28],
  [27, 4, 1.3, 0.5],
  [36, 14, 0.7, 0.22],
  [12, 22, 0.9, 0.34],
  [44, 8, 1.0, 0.3],
  [6, 34, 0.8, 0.26],
  [22, 29, 1.2, 0.38],
  [51, 18, 0.7, 0.24],
  [63, 7, 1.1, 0.36],
  [71, 16, 0.8, 0.28],
  [84, 5, 1.4, 0.46],
  [91, 13, 0.9, 0.32],
  [77, 24, 0.7, 0.2],
  [15, 41, 0.8, 0.22],
  [33, 37, 1.0, 0.3],
  [58, 31, 0.8, 0.24],
  [88, 28, 1.0, 0.28],
  [4, 52, 0.7, 0.18],
  [19, 58, 0.9, 0.22],
  [47, 49, 0.7, 0.16],
  [69, 44, 0.8, 0.2],
  [93, 39, 0.9, 0.22],
  [11, 71, 0.8, 0.18],
  [29, 66, 0.7, 0.16],
  [54, 73, 0.9, 0.18],
  [81, 62, 0.8, 0.16],
  [96, 54, 0.7, 0.14],
  [7, 86, 0.8, 0.14],
  [24, 91, 0.7, 0.12],
  [41, 84, 0.9, 0.14],
  [66, 88, 0.7, 0.12],
  [86, 79, 0.8, 0.14],
  [73, 93, 0.7, 0.1],
] as const;

function imageUri(mod: unknown) {
  if (typeof mod === 'string') {
    return mod;
  }
  if (mod && typeof mod === 'object') {
    const record = mod as { uri?: unknown; default?: unknown };
    if (typeof record.uri === 'string') {
      return record.uri;
    }
    if (typeof record.default === 'string') {
      return record.default;
    }
  }
  return '';
}

const css = `
.premium-sky-stars {
  position: absolute;
  inset: 0;
  pointer-events: none;
  background-image:
    radial-gradient(1.4px 1.4px at 12% 8%, rgba(255,248,232,0.72), transparent),
    radial-gradient(1.2px 1.2px at 28% 16%, rgba(255,243,208,0.5), transparent),
    radial-gradient(1.8px 1.8px at 41% 6%, rgba(255,250,236,0.68), transparent),
    radial-gradient(1.2px 1.2px at 63% 12%, rgba(255,243,208,0.55), transparent),
    radial-gradient(1.6px 1.6px at 79% 9%, rgba(255,248,232,0.62), transparent),
    radial-gradient(1.2px 1.2px at 91% 18%, rgba(255,243,208,0.46), transparent),
    radial-gradient(1.2px 1.2px at 8% 27%, rgba(255,248,232,0.4), transparent),
    radial-gradient(1.6px 1.6px at 22% 34%, rgba(255,243,208,0.48), transparent),
    radial-gradient(1.2px 1.2px at 54% 29%, rgba(255,248,232,0.34), transparent),
    radial-gradient(1.3px 1.3px at 86% 33%, rgba(255,243,208,0.38), transparent),
    radial-gradient(1.2px 1.2px at 16% 48%, rgba(255,248,232,0.28), transparent),
    radial-gradient(1.2px 1.2px at 38% 57%, rgba(255,243,208,0.24), transparent),
    radial-gradient(1.2px 1.2px at 71% 51%, rgba(255,248,232,0.24), transparent),
    radial-gradient(1.3px 1.3px at 93% 46%, rgba(255,243,208,0.28), transparent),
    radial-gradient(1.1px 1.1px at 11% 73%, rgba(255,248,232,0.2), transparent),
    radial-gradient(1.1px 1.1px at 47% 81%, rgba(255,243,208,0.18), transparent),
    radial-gradient(1.1px 1.1px at 82% 76%, rgba(255,248,232,0.18), transparent);
}
.premium-sky-planet {
  position: absolute;
  width: 108%;
  max-width: 480px;
  height: auto;
  right: -36%;
  top: -18%;
  pointer-events: none;
  user-select: none;
  opacity: 0.95;
  filter: brightness(1.35) saturate(0.22) sepia(1) hue-rotate(-24deg) contrast(1.18);
  mask-image: radial-gradient(ellipse 82% 74% at 58% 36%, #000 0%, #000 52%, transparent 82%);
  -webkit-mask-image: radial-gradient(ellipse 82% 74% at 58% 36%, #000 0%, #000 52%, transparent 82%);
}
.premium-sky-arc {
  position: absolute;
  width: 210px;
  height: 210px;
  right: -78px;
  top: -86px;
  border-radius: 50%;
  pointer-events: none;
  box-shadow:
    inset 0 0 0 2px rgba(255, 214, 140, 0.0),
    0 0 28px 8px rgba(242, 186, 82, 0.28);
  background:
    radial-gradient(circle at 38% 62%, transparent 58%, rgba(255, 220, 150, 0.0) 59%, rgba(255, 214, 128, 0.95) 62.4%, rgba(242, 176, 64, 0.55) 64.2%, transparent 67%);
}
.premium-sky-glow {
  position: absolute;
  width: 240px;
  height: 180px;
  right: -40px;
  top: -50px;
  pointer-events: none;
  background: radial-gradient(ellipse at 70% 28%, rgba(255, 196, 92, 0.48) 0%, rgba(224, 138, 40, 0.18) 38%, transparent 72%);
}
.premium-sky-veil {
  position: absolute;
  inset: 0;
  pointer-events: none;
  background:
    linear-gradient(180deg, rgba(5,5,5,0.08) 0%, rgba(5,5,5,0.18) 28%, rgba(5,5,5,0.72) 62%, #050505 100%);
}
`;

export function PremiumSky() {
  const uri = imageUri(planet);

  if (Platform.OS === 'web' && uri) {
    return (
      <View pointerEvents="none" style={styles.frame}>
        {createElement('style', null, css)}
        {createElement('div', { className: 'premium-sky-stars' })}
        {createElement('div', { className: 'premium-sky-glow' })}
        {createElement('img', {
          src: uri,
          alt: '',
          draggable: false,
          className: 'premium-sky-planet',
        })}
        {createElement('div', { className: 'premium-sky-arc' })}
        {createElement('div', { className: 'premium-sky-veil' })}
      </View>
    );
  }

  return (
    <View pointerEvents="none" style={styles.frame}>
      {stars.map(([left, top, size, opacity], index) => (
        <View
          key={index}
          style={[
            styles.star,
            {
              left: `${left}%`,
              top: `${top}%`,
              width: size,
              height: size,
              opacity,
            },
          ]}
        />
      ))}
      <View style={styles.nativeGlow} />
      <Image source={planet} contentFit="cover" contentPosition="top right" style={styles.nativePlanet} />
      <View style={styles.nativeArc} />
      <View style={styles.nativeVeil} />
    </View>
  );
}

const styles = StyleSheet.create({
  frame: {
    ...StyleSheet.absoluteFill,
    overflow: 'hidden',
    backgroundColor: '#050505',
  },
  star: {
    position: 'absolute',
    borderRadius: 99,
    backgroundColor: '#F6E7C8',
  },
  nativeGlow: {
    position: 'absolute',
    width: 240,
    height: 180,
    right: -40,
    top: -40,
    borderRadius: 120,
    backgroundColor: 'rgba(232, 168, 64, 0.18)',
  },
  nativePlanet: {
    position: 'absolute',
    width: 280,
    height: 190,
    right: -70,
    top: -36,
    opacity: 0.78,
  },
  nativeArc: {
    position: 'absolute',
    width: 210,
    height: 210,
    right: -86,
    top: -92,
    borderRadius: 105,
    borderWidth: 2,
    borderColor: 'rgba(242, 186, 82, 0.55)',
    opacity: 0.8,
  },
  nativeVeil: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(5,5,5,0.42)',
  },
});
