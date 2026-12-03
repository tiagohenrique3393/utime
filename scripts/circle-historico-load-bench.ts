/**
 * Isolated client-math load bench — Circle Histórico.
 * Sem rede / sem Supabase. Resultados = comprovado (CPU local).
 *
 * npx tsx scripts/circle-historico-load-bench.ts
 */
import {
  alignTrajectoryToAxis,
  boardEvolution,
  buildConstancyUnits,
  constancyRateFromUnits,
  placeCounts,
  trajectoryBuckets,
  verifiedRank,
} from '../src/lib/circle-trajectory';

function bench(label: string, n: number, fn: () => void) {
  const warmup = Math.min(20, Math.max(2, Math.floor(n / 50)));
  for (let i = 0; i < warmup; i += 1) fn();
  const start = performance.now();
  fn();
  const ms = performance.now() - start;
  console.log(JSON.stringify({ label, n, ms: Number(ms.toFixed(3)), kind: 'comprovado' }));
}

const sizes = [1_000, 10_000, 100_000, 1_000_000];

for (const n of sizes) {
  const honors = Array.from({ length: n }, (_, i) => ({
    position: (i % 5) + 1,
    score: i % 7 === 0 ? 0 : 10 + (i % 50),
  }));
  bench(`placeCounts`, n, () => {
    placeCounts(honors);
  });

  const units = Array.from({ length: Math.min(n, 50_000) }, (_, i) => ({
    key: String(i),
    label: `U${i}`,
    asOf: '2026-11-01',
    state: (i % 4 === 0 ? 'podium' : i % 4 === 1 ? 'miss' : i % 4 === 2 ? 'future' : 'unknown') as
      | 'podium'
      | 'miss'
      | 'future'
      | 'unknown',
    rank: (i % 4 === 0 ? 1 : i % 4 === 1 ? 5 : null) as number | null,
    score: (i % 4 <= 1 ? 10 : null) as number | null,
  }));
  bench(`constancyRateFromUnits`, units.length, () => {
    constancyRateFromUnits(units);
  });
}

const yearBuckets = trajectoryBuckets('ano', '2026-01-01', '2026-11-29');
const series = yearBuckets.map((b, i) => ({
  key: b.key,
  label: b.label,
  asOf: b.asOf,
  rank: i + 1,
  score: i === 0 ? 0 : 20,
}));
bench('alignTrajectoryToAxis_year_12', 12, () => {
  for (let i = 0; i < 20_000; i += 1) {
    alignTrajectoryToAxis(yearBuckets, series, '2026-11-29');
  }
});

bench('boardEvolution_mix', 200_000, () => {
  for (let i = 0; i < 200_000; i += 1) {
    boardEvolution(150, 100, 'found');
    boardEvolution(null, 3, 'absent');
    verifiedRank(1, 0);
  }
});

const monthBuckets = trajectoryBuckets('mes', '2026-11-01', '2026-11-26');
bench('buildConstancyUnits_mes_20k', 20_000, () => {
  for (let i = 0; i < 20_000; i += 1) {
    buildConstancyUnits({
      kind: 'mes',
      buckets: monthBuckets,
      series: [
        { key: monthBuckets[0]!.key, label: 'SEM 1', asOf: monthBuckets[0]!.asOf, rank: 1, score: 40 },
        { key: monthBuckets[1]!.key, label: 'SEM 2', asOf: monthBuckets[1]!.asOf, rank: 5, score: 10 },
      ],
      today: '2026-11-26',
      joinedAt: '2026-01-01',
      periodStartDay: '2026-11-01',
    });
  }
});

console.log('circle-historico-load-bench-ok');
