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
  assert.deepEqual(pathProgress(0, true), { hasLine: false, t: 0, reachedLevel: 1 });
  assert.equal(pathProgress(20, true).hasLine, true);
  assert.ok(Math.abs(pathProgress(20, true).t - 20 / 250 / 9) < 1e-9);
  assert.ok(Math.abs(pathProgress(125, false).t - 0.5 / 9) < 1e-9);
  assert.ok(Math.abs(pathProgress(250, true).t - 1 / 9) < 1e-9);
  assert.ok(Math.abs(pathProgress(4500, true).t - 4.5 / 9) < 1e-9);
  assert.equal(pathProgress(60000, true).t, 1);
  assert.ok(Math.abs(pathProgress(750, false).t - 1 / 9) < 1e-9);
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
});
