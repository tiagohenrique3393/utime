import { Image } from 'expo-image';
import { useEffect, useState, type ReactNode } from 'react';
import { Animated, Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Ellipse, G } from 'react-native-svg';

import { evo, levelGlow } from '@/components/evolution-palette';
import { useReducedMotion } from '@/components/motion';
import { fonts } from '@/constants/theme';
import { openLevelPeek } from '@/lib/evolution';
import { diamondOrbitArt, levelArt, levelThumb } from '@/lib/evolution-assets';
import { levelLabel, levelName, levelNumber, type LevelId } from '@/lib/xp-rules';

const THUMB_LIMIT = 84;

/** Órbita fina com um ponto de luz, desenhada atrás da arte. */
export function Orbit({ size }: { size: number }) {
  const width = size * 1.8;
  return (
    <View pointerEvents="none" style={[styles.orbit, { width, height: size, left: (size - width) / 2 }]}>
      <Svg width={width} height={size} viewBox="0 0 180 100">
        <G transform="rotate(-14 90 50)">
          <Ellipse cx={90} cy={50} rx={86} ry={25} fill="none" stroke={evo.gold} strokeOpacity={0.5} strokeWidth={0.7} />
          <Circle cx={8} cy={58} r={3.4} fill={evo.gold} fillOpacity={0.22} />
          <Circle cx={8} cy={58} r={1.3} fill="#FFF3D6" />
        </G>
      </Svg>
    </View>
  );
}

const sparks = [
  { x: -0.62, y: -0.34, size: 3 },
  { x: 0.66, y: -0.22, size: 2 },
  { x: -0.48, y: 0.4, size: 2 },
  { x: 0.52, y: 0.42, size: 3 },
  { x: 0.1, y: -0.62, size: 2 },
  { x: -0.12, y: 0.62, size: 2 },
];

/** Entrada única de 600 ms: leve perspectiva, reflexo e poucas partículas, sem repetição. */
export function ArtEntrance({ size, children, reflect = false }: { size: number; children: ReactNode; reflect?: boolean }) {
  const reduced = useReducedMotion();
  const [progress] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (reduced) {
      progress.setValue(1);
      return;
    }
    const run = Animated.timing(progress, { toValue: 1, duration: 600, useNativeDriver: false });
    run.start();
    return () => run.stop();
  }, [progress, reduced]);
  return (
    <View style={{ width: size, height: size }}>
      <Animated.View
        style={{
          width: size,
          height: size,
          opacity: progress.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0, 1, 1] }),
          transform: [
            { perspective: 900 },
            { rotateY: progress.interpolate({ inputRange: [0, 1], outputRange: ['-32deg', '0deg'] }) },
            { scale: progress.interpolate({ inputRange: [0, 1], outputRange: [0.86, 1] }) },
          ],
        }}>
        {children}
        {reflect && !reduced ? (
          <View pointerEvents="none" style={[styles.reflectClip, { borderRadius: size / 2, inset: size * 0.06 }]}>
            <Animated.View
              style={[
                styles.reflect,
                {
                  width: size * 0.22,
                  opacity: progress.interpolate({ inputRange: [0, 0.35, 0.7, 1], outputRange: [0, 0.5, 0.35, 0] }),
                  transform: [{ translateX: progress.interpolate({ inputRange: [0, 1], outputRange: [-size * 0.3, size * 1.1] }) }, { rotate: '18deg' }],
                },
              ]}
            />
          </View>
        ) : null}
      </Animated.View>
      {reflect && !reduced
        ? sparks.map((spark) => (
            <Animated.View
              key={`${spark.x}:${spark.y}`}
              pointerEvents="none"
              style={[
                styles.spark,
                {
                  width: spark.size,
                  height: spark.size,
                  left: size / 2,
                  top: size / 2,
                  opacity: progress.interpolate({ inputRange: [0, 0.45, 1], outputRange: [0, 0.9, 0] }),
                  transform: [
                    { translateX: progress.interpolate({ inputRange: [0, 1], outputRange: [0, spark.x * size] }) },
                    { translateY: progress.interpolate({ inputRange: [0, 1], outputRange: [0, spark.y * size] }) },
                  ],
                },
              ]}
            />
          ))
        : null}
    </View>
  );
}

export type LevelBadgeProps = {
  level: LevelId;
  size: number;
  /** Mostra número e nome ao lado (`row`) ou abaixo (`column`). */
  caption?: 'row' | 'column';
  glow?: boolean;
  orbit?: boolean;
  entrance?: boolean;
  /** Apresentação especial do Diamante, que já contém a própria órbita. */
  special?: boolean;
  onPress?: () => void;
  decorative?: boolean;
};

export function LevelBadge({ level, size, caption, glow = false, orbit = false, entrance = false, special = false, onPress, decorative = false }: LevelBadgeProps) {
  const [loaded, setLoaded] = useState(false);
  const diamond = special && level === 6;
  const large = size > THUMB_LIMIT;
  const artSize = diamond ? size * 1.5 : size;
  const picture = (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      {glow ? <View style={[styles.glow, { width: size * 0.7, height: size * 0.7, borderRadius: size, boxShadow: `0 0 ${Math.round(size * 0.36)}px ${levelGlow[level]}` }]} /> : null}
      {!loaded ? <View style={[styles.placeholder, { width: size * 0.84, height: size * 0.84, borderRadius: size }]} /> : null}
      <Image
        source={diamond ? diamondOrbitArt : large ? levelArt[level] : levelThumb[level]}
        placeholder={large && !diamond ? levelThumb[level] : undefined}
        placeholderContentFit="contain"
        contentFit="contain"
        cachePolicy="memory-disk"
        onLoad={() => setLoaded(true)}
        style={{ width: artSize, height: artSize, margin: (size - artSize) / 2 }}
      />
    </View>
  );
  const body = (
    <View style={caption === 'row' ? styles.row : caption === 'column' ? styles.column : null}>
      <View style={{ width: size, height: size }}>
        {orbit && !diamond ? <Orbit size={size} /> : null}
        {entrance ? (
          <ArtEntrance size={size} reflect>
            {picture}
          </ArtEntrance>
        ) : (
          picture
        )}
      </View>
      {caption ? (
        <View style={caption === 'column' ? styles.captionCenter : null}>
          <Text style={styles.number}>{`NÍVEL ${levelNumber(level)}`}</Text>
          <Text style={styles.name}>{levelName(level).toUpperCase()}</Text>
        </View>
      ) : null}
    </View>
  );
  if (onPress) {
    const slop = Math.max(0, Math.ceil((44 - size) / 2));
    return (
      <Pressable accessibilityRole="button" accessibilityLabel={levelLabel(level)} hitSlop={slop} onPress={onPress} style={({ pressed }) => (pressed ? styles.pressed : null)}>
        {body}
      </Pressable>
    );
  }
  return decorative ? (
    <View aria-hidden>{body}</View>
  ) : (
    <View accessible accessibilityRole="image" accessibilityLabel={levelLabel(level)}>
      {body}
    </View>
  );
}

/** Insígnia presa ao canto inferior direito de uma foto circular. O toque mostra só nível, nome e arte. */
export function PhotoLevel({
  level,
  photo,
  scale,
  person,
  hit,
}: {
  level: LevelId | null;
  photo: number;
  scale: number;
  person: string;
  /** Área de toque em relação à foto. O `hitSlop` não tem efeito na web, por isso o botão tem o tamanho real. */
  hit?: { left: number; top: number; width: number; height: number };
}) {
  if (!level) {
    return null;
  }
  const size = Math.max(18, Math.round(photo * scale));
  const corner = photo - size - (photo * 0.146 - size * 0.42);
  const area = hit ?? { left: corner, top: corner, width: size, height: size };
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${levelLabel(level)}, de ${person}`}
      onPress={() => openLevelPeek(level)}
      style={[styles.photoHit, area]}>
      <View style={[styles.photoLevel, { width: size, height: size, borderRadius: size / 2, left: corner - area.left, top: corner - area.top }]}>
        <View style={styles.photoArt}>
          <LevelBadge level={level} size={size - 2} decorative />
        </View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  orbit: { position: 'absolute', top: 0 },
  glow: { position: 'absolute' },
  placeholder: { position: 'absolute', borderWidth: 1, borderColor: evo.lineSoft, backgroundColor: 'rgba(235, 209, 163, 0.05)' },
  reflectClip: { position: 'absolute', overflow: 'hidden' },
  reflect: { position: 'absolute', top: '-20%', bottom: '-20%', backgroundColor: 'rgba(255, 248, 230, 0.45)' },
  spark: { position: 'absolute', borderRadius: 2, backgroundColor: evo.gold },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  column: { alignItems: 'center', gap: 10 },
  captionCenter: { alignItems: 'center' },
  number: { color: evo.gold, fontFamily: fonts.display, fontSize: 12, letterSpacing: 1.4 },
  name: { color: evo.text, fontFamily: fonts.display, fontSize: 22, lineHeight: 26, letterSpacing: 0.6 },
  photoHit: { position: 'absolute', zIndex: 2, pointerEvents: 'auto' },
  photoLevel: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#080808',
    borderWidth: 1,
    borderColor: '#080808',
  },
  /** A arte é quadrada: sem isto, o canto dela cobriria o centro da foto pequena. */
  photoArt: { pointerEvents: 'none' },
  pressed: { opacity: 0.8 },
});
