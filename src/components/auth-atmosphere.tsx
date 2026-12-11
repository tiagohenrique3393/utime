import { createElement, type ReactNode } from 'react';
import { Platform, StyleSheet, View } from 'react-native';

function node(type: string, props: Record<string, unknown> | null, ...children: ReactNode[]) {
  return createElement(type, props, ...children);
}

/**
 * Fundo interestelar preto + brilho dourado do planeta na base.
 * Componentes reais (gradientes), não JPG estático nem moldura de celular.
 */
export function AuthAtmosphere() {
  if (Platform.OS === 'web') {
    return (
      <View pointerEvents="none" style={styles.frame}>
        {node(
          'style',
          null,
          `
.utime-auth-sky {
  position: absolute;
  inset: 0;
  pointer-events: none;
  background:
    radial-gradient(ellipse 70% 45% at 18% 12%, rgba(120, 140, 180, 0.07) 0%, transparent 55%),
    radial-gradient(ellipse 55% 40% at 82% 22%, rgba(90, 110, 160, 0.05) 0%, transparent 50%),
    radial-gradient(1.2px 1.2px at 12% 28%, rgba(255,255,255,0.55), transparent),
    radial-gradient(1px 1px at 28% 18%, rgba(255,255,255,0.4), transparent),
    radial-gradient(1.4px 1.4px at 46% 32%, rgba(255,255,255,0.5), transparent),
    radial-gradient(1px 1px at 62% 14%, rgba(255,255,255,0.35), transparent),
    radial-gradient(1.2px 1.2px at 78% 26%, rgba(255,255,255,0.45), transparent),
    radial-gradient(1px 1px at 88% 40%, rgba(255,255,255,0.3), transparent),
    radial-gradient(1px 1px at 35% 48%, rgba(255,255,255,0.28), transparent),
    #000000;
}
.utime-auth-planet {
  position: absolute;
  left: -35%;
  right: -35%;
  bottom: -42%;
  height: 58%;
  border-radius: 50%;
  pointer-events: none;
  background:
    radial-gradient(ellipse at 50% 28%, rgba(255, 236, 200, 0.55) 0%, rgba(232, 201, 155, 0.28) 18%, rgba(224, 138, 40, 0.16) 42%, transparent 70%);
  box-shadow:
    0 -40px 120px 20px rgba(224, 138, 40, 0.14),
    0 -10px 60px 8px rgba(232, 201, 155, 0.1);
}
.utime-auth-rim {
  position: absolute;
  left: -20%;
  right: -20%;
  bottom: 6%;
  height: 140px;
  pointer-events: none;
  background: radial-gradient(ellipse at 50% 100%, rgba(247, 241, 230, 0.22) 0%, rgba(232, 201, 155, 0.08) 35%, transparent 70%);
}
`,
        )}
        {node('div', { className: 'utime-auth-sky' })}
        {node('div', { className: 'utime-auth-planet' })}
        {node('div', { className: 'utime-auth-rim' })}
      </View>
    );
  }

  return (
    <View pointerEvents="none" style={styles.frame}>
      <View style={styles.nativeSky} />
      <View style={styles.nativePlanet} />
      <View style={styles.nativeRim} />
    </View>
  );
}

const styles = StyleSheet.create({
  frame: {
    ...StyleSheet.absoluteFill,
    overflow: 'hidden',
  },
  nativeSky: {
    ...StyleSheet.absoluteFill,
    backgroundColor: '#000000',
  },
  nativePlanet: {
    position: 'absolute',
    left: '-40%',
    right: '-40%',
    bottom: '-48%',
    height: '62%',
    borderRadius: 9999,
    backgroundColor: 'rgba(224, 138, 40, 0.22)',
  },
  nativeRim: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: 180,
    backgroundColor: 'rgba(232, 201, 155, 0.08)',
  },
});
