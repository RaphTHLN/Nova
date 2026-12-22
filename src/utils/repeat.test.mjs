import test from 'node:test';
import assert from 'node:assert/strict';
import { repeat } from './repeat.ts';

test('réessaie vite après un échec, puis reprend son rythme et s\'arrête', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  t.mock.method(console, 'error', () => {});
  const wait = async (ms) => {
    t.mock.timers.tick(ms);
    await new Promise(resolve => setImmediate(resolve));
  };
  let calls = 0;
  const stop = repeat(async () => {
    if (++calls <= 2) throw new Error('réseau absent');
  }, 600_000);
  await wait(0);
  assert.equal(calls, 1);
  await wait(5_000);
  assert.equal(calls, 2);
  await wait(9_999);
  assert.equal(calls, 2);
  await wait(1);
  assert.equal(calls, 3);
  await wait(599_999);
  assert.equal(calls, 3);
  await wait(1);
  assert.equal(calls, 4);
  stop();
  await wait(600_000);
  assert.equal(calls, 4);
});
