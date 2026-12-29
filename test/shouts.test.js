import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { SHOUTS } from '../shared/shouts.js';

test('every shout and crowd sound has its recording', () => {
  for (const file of [...SHOUTS.map((s) => s.file), 'crowd-kapyo', 'crowd-lapet']) {
    assert.ok(existsSync(new URL(`../client/sounds/${file}.mp3`, import.meta.url)), file);
  }
});
