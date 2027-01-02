/// <reference types="node" />
import assert from 'node:assert/strict';
import test from 'node:test';

import {
  badgeInsight,
  pathProgress,
  percentCopy,
  remainingCopy,
  sampleCurve,
  slicePolyline,
  sliceSegments,
  trajectoryCardProgress,
} from './trajectory-visual';

test('cartão: 0 XP, 125 XP, 4.500 XP, teto gratuito e Zênite', () => {
  const zero = trajectoryCardProgress(0, false);
  assert.equal(zero.level, 1);
  assert.equal(zero.remaining, 250);
  assert.equal(percentCopy(zero), '0%');
  assert.equal(remainingCopy(zero), 'Faltam 250 XP para Bronze');

  const mid = trajectoryCardProgress(125, false);
  assert.equal(mid.level, 1);
  assert.equal(percentCopy(mid), '50%');
  assert.equal(remainingCopy(mid), 'Faltam 125 XP para Bronze');

  const platina = trajectoryCardProgress(4500, true);
  assert.equal(platina.level, 5);
  assert.equal(platina.remaining, 1500);
  assert.equal(percentCopy(platina), '50%');
  assert.equal(remainingCopy(platina), 'Faltam 1.500 XP para Diamante');

  const bronze = trajectoryCardProgress(250, true);
  assert.equal(bronze.level, 2);
  assert.equal(percentCopy(bronze), '0%');
  assert.equal(remainingCopy(bronze), 'Faltam 500 XP para Prata');

  const freeCap = trajectoryCardProgress(250, false);
  assert.equal(freeCap.level, 2);
  assert.equal(freeCap.freeCap, true);
  assert.equal(percentCopy(freeCap), '100%');

  const zenith = trajectoryCardProgress(60000, true);
  assert.equal(zenith.zenith, true);
  assert.equal(percentCopy(zenith), '100%');
  assert.equal(remainingCopy(zenith), 'Nível máximo');

  const broken = trajectoryCardProgress(Number.NaN, true);
  assert.equal(broken.percent, 0);
  assert.equal(Number.isFinite(broken.remaining), true);
});

test('linha dourada usa o comprimento do segmento e some em 0 XP', () => {
  assert.deepEqual(pathProgress(0, true), { hasLine: false, completed: 0, frac: 0, reachedLevel: 1 });
  assert.equal(pathProgress(20, true).hasLine, true);
  assert.equal(pathProgress(20, true).completed, 0);
  assert.ok(Math.abs(pathProgress(20, true).frac - 20 / 250) < 1e-9);
  assert.equal(pathProgress(125, false).completed, 0);
  assert.equal(pathProgress(125, false).frac, 0.5);
  assert.deepEqual(pathProgress(250, true), { hasLine: true, completed: 1, frac: 0, reachedLevel: 2 });
  assert.equal(pathProgress(4500, true).completed, 4);
  assert.equal(pathProgress(4500, true).frac, 0.5);
  assert.deepEqual(pathProgress(60000, true), { hasLine: true, completed: 9, frac: 0, reachedLevel: 10 });
  assert.deepEqual(pathProgress(750, false), { hasLine: true, completed: 1, frac: 0, reachedLevel: 2 });
});

test('toque na insígnia descreve atual, futuro e conquistado', () => {
  assert.equal(badgeInsight(1, 125, false).status, 'Atual');
  assert.equal(badgeInsight(1, 125, false).detail, '125 XP');
  assert.equal(badgeInsight(2, 125, false).status, 'Faltam 125 XP');
  assert.equal(badgeInsight(2, 125, false).detail, '250 XP');
  assert.equal(badgeInsight(2, 4500, true).status, 'Conquistado');
  assert.equal(badgeInsight(5, 4500, true).status, 'Atual');
  assert.equal(badgeInsight(6, 4500, true).status, 'Faltam 1.500 XP');
});

test('recorte da curva respeita o comprimento real', () => {
  const curve = sampleCurve([
    { x: 0, y: 90 },
    { x: 40, y: 60 },
    { x: 80, y: 20 },
  ]);
  const half = slicePolyline(curve, 0.5);
  assert.ok(half.tip);
  assert.ok(half.path.length > 2);
  const full = slicePolyline(curve, 1);
  assert.equal(full.tip?.x, 80);
  const empty = slicePolyline(curve, 0);
  assert.equal(empty.path.length, 0);
  const points = [
    { x: 0, y: 90 },
    { x: 40, y: 60 },
    { x: 80, y: 20 },
  ];
  const halfway = sliceSegments(points, 0, 0.5);
  assert.ok(halfway.tip);
  assert.ok(halfway.tip.y < 90 && halfway.tip.y > 60);
  const past = sliceSegments(points, 1, 0.5);
  assert.ok(past.tip);
  assert.ok(past.tip.y < 60 && past.tip.y > 20);
  const levels = [
    { x: 40, y: 580 },
    { x: 80, y: 518 },
    { x: 120, y: 456 },
    { x: 150, y: 394 },
    { x: 170, y: 332 },
    { x: 190, y: 270 },
  ];
  const freeHalf = sliceSegments(levels, 0, 0.5);
  assert.ok(freeHalf.tip);
  assert.ok(Math.abs(freeHalf.tip.y - (580 + 518) / 2) < 8);
  const platinaHalf = sliceSegments(levels, 4, 0.5);
  assert.ok(platinaHalf.tip);
  assert.ok(Math.abs(platinaHalf.tip.y - (332 + 270) / 2) < 8);
  const none = sliceSegments(levels, 0, 0);
  assert.equal(none.path.length, 0);
});
