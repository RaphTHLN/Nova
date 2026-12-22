import test from 'node:test';
import assert from 'node:assert/strict';
import { dominantTint } from './tint.ts';

const image = (...colors) => colors.flatMap(([count, ...rgb]) => Array(count).fill([...rgb, 255]).flat());
const tint = (...colors) => dominantTint(image(...colors)).split(', ').map(Number);

test('la teinte suit la couleur la plus présente, en sombre', () => {
  const [r, g, b] = tint([70, 60, 160, 50], [30, 20, 40, 200]);
  assert.ok(g > r && g > b && g < 60, `${r}, ${g}, ${b}`);
  const orange = tint([60, 220, 120, 20], [40, 90, 90, 90]);
  assert.ok(orange[0] > orange[1] && orange[1] > orange[2]);
});

test('images grises, noires ou vides : jamais de NaN', () => {
  assert.deepEqual(tint([10, 200, 200, 200]), [26, 26, 26]);
  assert.deepEqual(tint([10, 0, 0, 0]), [0, 0, 0]);
  assert.deepEqual(tint(), [0, 0, 0]);
});
