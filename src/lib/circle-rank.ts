import type { CircleEntry } from '@/lib/circle-api';

export function ordinalPlace(position: number) {
  return `${position}º`;
}

/**
 * Pódio visual = top 3 na ordem oficial do board (rank, não dense_rank).
 * Empates com score 0 seguem o backend e aparecem aqui e na lista — participação
 * sem pontos ainda “ocupa” slot visual se estiver entre os 3 primeiros oficiais.
 * Contagens de honors/pódios fechados continuam exigindo score > 0.
 */
export function podiumSlots(entries: CircleEntry[]) {
  const ordered = [...entries].sort((left, right) => left.position - right.position || left.name.localeCompare(right.name) || left.userId.localeCompare(right.userId));
  return {
    first: ordered[0] ?? null,
    second: ordered[1] ?? null,
    third: ordered[2] ?? null,
  };
}

export function showsPodiumTrophy(podiums: number) {
  return podiums > 0;
}

export function podiumColumnWidth(viewport: number) {
  const pad = viewport >= 840 ? 32 : 22;
  return Math.min(460, Math.max(0, viewport - pad * 2));
}

/** Quanto cada cartão lateral entra por baixo do primeiro lugar. */
export const PODIUM_OVERLAP = 10;

/** Nome longo diminui até caber a maior palavra inteira na largura livre do cartão. */
export function podiumNameSize(name: string, room: number, base: number) {
  const longest = Math.max(1, ...name.trim().split(/\s+/).map((word) => word.length));
  return Math.max(8.5, Math.min(base, Math.floor((room / (longest * 0.79)) * 2) / 2));
}

export function podiumCardWidths(viewport: number, count: 1 | 2 | 3) {
  const column = podiumColumnWidth(viewport);
  if (count === 1) {
    const width = Math.min(220, Math.max(148, Math.round(column * 0.72)));
    return { first: Math.min(width, column), side: 0 };
  }
  const usable = column + PODIUM_OVERLAP * (count - 1);
  const firstWeight = 1.18;
  const total = firstWeight + (count - 1);
  const first = Math.min(220, Math.round((usable * firstWeight) / total));
  const sideRoom = Math.max(0, usable - first);
  const side = Math.min(200, Math.floor(sideRoom / (count - 1)));
  return { first: Math.max(first, side), side };
}

/**
 * Lista do ranking para o device: topo até `limit` + janela nearby (~radius) ao redor
 * do caller + o próprio caller. Não assume que `entries` é o universo — o backend
 * já calcula a ordem completa e envia topo/nearby/eu (ranks profundos inclusive).
 */
export function visibleRanking(entries: CircleEntry[], limit: number, userId: string, nearbyRadius = 5) {
  const ordered = [...entries].sort((left, right) => left.position - right.position || left.name.localeCompare(right.name) || left.userId.localeCompare(right.userId));
  const selected = new Map<string, CircleEntry>();
  for (const entry of ordered.slice(0, Math.max(0, limit))) {
    selected.set(entry.userId, entry);
  }
  const mine = ordered.find((entry) => entry.userId === userId) ?? null;
  if (mine) {
    selected.set(mine.userId, mine);
    const radius = Math.max(0, Math.trunc(nearbyRadius));
    for (const entry of ordered) {
      if (Math.abs(entry.position - mine.position) <= radius) {
        selected.set(entry.userId, entry);
      }
    }
  }
  return [...selected.values()].sort((left, right) => left.position - right.position || left.name.localeCompare(right.name) || left.userId.localeCompare(right.userId));
}

/** Separadores de UI: pódio (1–3) vs faixa próxima ao usuário vs resto da página. */
export function rankingSections(entries: CircleEntry[], userId: string, nearbyRadius = 5) {
  const ordered = [...entries].sort((left, right) => left.position - right.position || left.name.localeCompare(right.name) || left.userId.localeCompare(right.userId));
  const mine = ordered.find((entry) => entry.userId === userId) ?? null;
  const podium = ordered.filter((entry) => entry.position >= 1 && entry.position <= 3);
  const nearby =
    mine == null
      ? []
      : ordered.filter((entry) => {
          if (entry.position <= 3) {
            return false;
          }
          return Math.abs(entry.position - mine.position) <= Math.max(0, Math.trunc(nearbyRadius));
        });
  return { podium, nearby, mine };
}
