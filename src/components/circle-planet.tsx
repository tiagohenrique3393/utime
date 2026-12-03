import { Image } from 'expo-image';
import { createElement } from 'react';
import { Platform, StyleSheet, View } from 'react-native';

const source = require('@/assets/hoje-planet.png');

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
.circle-planet-layer {
  position: absolute;
  height: 175%;
  width: auto;
  max-width: none;
  left: 92%;
  top: -52%;
  transform: translateX(-50%);
  pointer-events: none;
  user-select: none;
  filter: brightness(0.46) saturate(0.74);
  mask-image: linear-gradient(to bottom, transparent 0%, #000 7%, #000 72%, transparent 100%);
  -webkit-mask-image: linear-gradient(to bottom, transparent 0%, #000 7%, #000 72%, transparent 100%);
}
.circle-planet-veil {
  position: absolute;
  inset: 0;
  pointer-events: none;
  background: linear-gradient(180deg, rgba(5,5,5,0.34) 0%, rgba(5,5,5,0.08) 14%, rgba(5,5,5,0.2) 42%, rgba(5,5,5,0.78) 76%, #050505 100%);
}
.circle-planet-foot {
  position: absolute;
  height: 150%;
  width: auto;
  max-width: none;
  left: 48%;
  bottom: -46%;
  transform: translateX(-50%);
  pointer-events: none;
  user-select: none;
  filter: brightness(0.3) saturate(0.55) contrast(1.2);
  mask-image: linear-gradient(to top, rgba(0,0,0,0.88) 0%, rgba(0,0,0,0.4) 28%, transparent 58%);
  -webkit-mask-image: linear-gradient(to top, rgba(0,0,0,0.88) 0%, rgba(0,0,0,0.4) 28%, transparent 58%);
}
`;

const rankingCss = `
.circle-planet-layer-ranking {
  position: absolute;
  height: 195%;
  width: auto;
  max-width: none;
  left: 78%;
  top: -58%;
  transform: translateX(-50%);
  pointer-events: none;
  user-select: none;
  filter: brightness(0.34) saturate(0.62) contrast(1.02);
  mask-image: linear-gradient(to bottom, transparent 0%, #000 8%, #000 52%, transparent 86%);
  -webkit-mask-image: linear-gradient(to bottom, transparent 0%, #000 8%, #000 52%, transparent 86%);
}
.circle-planet-veil-ranking {
  position: absolute;
  inset: 0;
  pointer-events: none;
  background:
    radial-gradient(ellipse at 64% 12%, rgba(255,243,208,0.08) 0%, rgba(232,200,142,0.02) 22%, transparent 48%),
    linear-gradient(180deg, rgba(5,5,5,0.72) 0%, rgba(5,5,5,0.48) 12%, rgba(5,5,5,0.36) 34%, rgba(5,5,5,0.62) 58%, rgba(5,5,5,0.88) 78%, #050505 100%);
}
`;

export function CirclePlanet({ footing = false, cinematic = false }: { footing?: boolean; cinematic?: boolean }) {
  const uri = imageUri(source);
  if (Platform.OS === 'web' && uri) {
    const layer = cinematic ? 'circle-planet-layer-ranking' : 'circle-planet-layer';
    const veil = cinematic ? 'circle-planet-veil-ranking' : 'circle-planet-veil';
    return (
      <>
        <View pointerEvents="none" style={styles.frame}>
          {createElement('style', null, css + (cinematic ? rankingCss : ''))}
          {createElement('img', { src: uri, alt: '', draggable: false, className: layer })}
          {createElement('div', { className: veil })}
        </View>
        {footing ? createElement('img', { src: uri, alt: '', draggable: false, className: 'circle-planet-foot' }) : null}
      </>
    );
  }
  return (
    <>
      <View pointerEvents="none" style={styles.frame}>
        <Image source={source} contentFit="cover" style={styles.native} />
      </View>
      {footing ? (
        <View pointerEvents="none" style={styles.foot}>
          <Image source={source} contentFit="cover" contentPosition="bottom" style={styles.footImage} />
        </View>
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  frame: {
    position: 'absolute',
    top: 0,
    right: 0,
    left: 0,
    height: '78%',
    overflow: 'hidden',
  },
  native: {
    position: 'absolute',
    width: '190%',
    height: '175%',
    top: '-46%',
    left: '-12%',
    opacity: 0.86,
  },
  foot: {
    position: 'absolute',
    right: 0,
    bottom: 0,
    left: 0,
    height: '42%',
    overflow: 'hidden',
  },
  footImage: {
    width: '170%',
    height: '160%',
    marginLeft: '-32%',
    marginTop: '-20%',
    opacity: 0.55,
  },
});
