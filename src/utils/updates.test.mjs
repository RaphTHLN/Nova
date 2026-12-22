import test from 'node:test';
import assert from 'node:assert/strict';
import { isNewer } from './updates.ts';

test('compare les versions par nombre, pas par texte', () => {
  assert.equal(isNewer('v2.10.0', '2.9.0'), true);
  assert.equal(isNewer('v2.1.0', '2.0'), true);
  assert.equal(isNewer('v2.0.0', '2.0'), false);
  assert.equal(isNewer('v1.0.0', '2.0'), false);
});
