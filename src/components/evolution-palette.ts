import type { LevelId, SealDays } from '@/lib/xp-rules';

export const evo = {
  page: '#060606',
  card: 'rgba(11, 11, 13, 0.94)',
  line: '#514937',
  lineSoft: 'rgba(235, 209, 163, 0.14)',
  text: '#F6F3EA',
  muted: '#BAB7B2',
  gold: '#EBD1A3',
  green: '#66EFAA',
  ink: '#17130D',
  track: 'rgba(235, 209, 163, 0.18)',
} as const;

export const levelGlow: Record<LevelId, string> = {
  1: 'rgba(200, 205, 214, 0.28)',
  2: 'rgba(205, 137, 78, 0.34)',
  3: 'rgba(196, 204, 216, 0.32)',
  4: 'rgba(235, 190, 96, 0.38)',
  5: 'rgba(206, 214, 226, 0.34)',
  6: 'rgba(150, 178, 236, 0.4)',
  7: 'rgba(226, 178, 92, 0.32)',
  8: 'rgba(214, 140, 96, 0.36)',
  9: 'rgba(224, 120, 84, 0.36)',
  10: 'rgba(240, 214, 160, 0.42)',
};

export const sealGlow: Record<SealDays, string> = {
  7: 'rgba(235, 180, 72, 0.4)',
  14: 'rgba(206, 214, 226, 0.36)',
  21: 'rgba(150, 178, 236, 0.4)',
  28: 'rgba(214, 160, 84, 0.34)',
};
