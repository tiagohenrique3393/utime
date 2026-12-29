import type { LevelId, SealDays } from '@/lib/xp-rules';

export const levelArt: Record<LevelId, number> = {
  1: require('@/assets/evolucao/nivel-01-iniciante.png'),
  2: require('@/assets/evolucao/nivel-02-bronze.png'),
  3: require('@/assets/evolucao/nivel-03-prata.png'),
  4: require('@/assets/evolucao/nivel-04-ouro.png'),
  5: require('@/assets/evolucao/nivel-05-platina.png'),
  6: require('@/assets/evolucao/nivel-06-diamante.png'),
  7: require('@/assets/evolucao/nivel-07-titanio-negro.png'),
  8: require('@/assets/evolucao/nivel-08-mestre.png'),
  9: require('@/assets/evolucao/nivel-09-lendario.png'),
  10: require('@/assets/evolucao/nivel-10-zenite.png'),
};

export const levelThumb: Record<LevelId, number> = {
  1: require('@/assets/evolucao/mini/nivel-01-iniciante.webp'),
  2: require('@/assets/evolucao/mini/nivel-02-bronze.webp'),
  3: require('@/assets/evolucao/mini/nivel-03-prata.webp'),
  4: require('@/assets/evolucao/mini/nivel-04-ouro.webp'),
  5: require('@/assets/evolucao/mini/nivel-05-platina.webp'),
  6: require('@/assets/evolucao/mini/nivel-06-diamante.webp'),
  7: require('@/assets/evolucao/mini/nivel-07-titanio-negro.webp'),
  8: require('@/assets/evolucao/mini/nivel-08-mestre.webp'),
  9: require('@/assets/evolucao/mini/nivel-09-lendario.webp'),
  10: require('@/assets/evolucao/mini/nivel-10-zenite.webp'),
};

export const sealArt: Record<SealDays, number> = {
  7: require('@/assets/evolucao/selo-7-dias.png'),
  14: require('@/assets/evolucao/selo-14-dias.png'),
  21: require('@/assets/evolucao/selo-21-dias.png'),
  28: require('@/assets/evolucao/selo-28-dias.png'),
};

export const sealThumb: Record<SealDays, number> = {
  7: require('@/assets/evolucao/mini/selo-7-dias.webp'),
  14: require('@/assets/evolucao/mini/selo-14-dias.webp'),
  21: require('@/assets/evolucao/mini/selo-21-dias.webp'),
  28: require('@/assets/evolucao/mini/selo-28-dias.webp'),
};

/** Já traz a própria órbita: não desenhar outra por cima. */
export const diamondOrbitArt: number = require('@/assets/evolucao/diamante-orbita.webp');
