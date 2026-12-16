import {test} from 'node:test';
import assert from 'node:assert/strict';
import {areaMeters, validContour} from '../src/app/shared/components/zone-map/geometry.ts';

test('calcula el área esférica en metros cuadrados en ambos sentidos', () => {
  const square = [[0,0],[0,.01],[.01,.01],[.01,0]];
  assert.ok(Math.abs(areaMeters(square) - 1236435) < 2);
  assert.ok(Math.abs(areaMeters(square.reverse()) - 1236435) < 2);
  assert.equal(areaMeters(square.slice(0,2)), 0);
});

test('permite una costa cóncava en ambas direcciones', () => {
  const coast = [[16,-99],[16,-98],[17,-98],[16.5,-98.5],[17,-99]];
  assert.ok(validContour(coast));
  assert.ok(validContour(coast.reverse()));
});

test('rechaza trazos incompletos, cruces, contactos y vértices repetidos', () => {
  for (const points of [
    [[0,0],[1,1]],
    [[0,0],[1,1],[2,2]],
    [[0,0],[3,2],[0,2],[2,0]],
    [[0,0],[0,3],[1,2],[0,1],[1,0]],
    [[0,0],[0,1],[1,1],[0,0]]
  ]) assert.equal(validContour(points), false);
});
