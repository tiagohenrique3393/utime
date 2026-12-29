import { periodAnchor } from '@/lib/pillar-balance';

/** Primeiro dia do período exibido nas telas, nas mesmas semanas e meses que elas já usam. */
export function periodStartKey(period: 'dia' | 'semana' | 'mes' | 'ano', today: string) {
  if (period === 'dia') {
    return today;
  }
  return period === 'ano' ? `${today.slice(0, 4)}-01-01` : periodAnchor(period, today);
}
