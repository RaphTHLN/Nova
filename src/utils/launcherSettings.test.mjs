import test from 'node:test';
import assert from 'node:assert/strict';
import { moveApp, sortApps } from './launcherSettings.ts';

const apps = ['a', 'b', 'c'].map(id => ({ id, name: id }));
const ids = list => list.map(app => app.id);

test('ordre choisi, puis applis inconnues à la fin', () => {
  assert.deepEqual(ids(sortApps(apps, [])), ['a', 'b', 'c']);
  assert.deepEqual(ids(sortApps(apps, ['c', 'desinstallee', 'a'])), ['c', 'a', 'b']);
});

test('déplacer une appli, sans effet aux extrémités', () => {
  assert.deepEqual(moveApp(apps, [], 'b', -1), ['b', 'a', 'c']);
  assert.deepEqual(moveApp(apps, [], 'b', 1), ['a', 'c', 'b']);
  assert.deepEqual(moveApp(apps, [], 'a', -1), ['a', 'b', 'c']);
  assert.deepEqual(moveApp(apps, [], 'c', 1), ['a', 'b', 'c']);
});

test('déplacer saute les applis masquées', () => {
  assert.deepEqual(moveApp(apps, ['b'], 'a', 1), ['b', 'c', 'a']);
  assert.deepEqual(moveApp(apps, ['b'], 'c', -1), ['c', 'a', 'b']);
  assert.deepEqual(moveApp(apps, ['c'], 'b', 1), ['a', 'b', 'c']);
});
