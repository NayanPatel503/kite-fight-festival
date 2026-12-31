import test from 'node:test';
import assert from 'node:assert/strict';
import { statSync } from 'node:fs';
import { STAGES } from '../shared/stages.js';

test('the rooftop photos are there and under 1 MB', () => {
  for (const side of STAGES.flatMap(({ photo }) => [0, 1, 2, 3, 'small'].map((part) => `${photo}-${part}`))) {
    assert.ok(statSync(new URL(`../client/photos/${side}.webp`, import.meta.url)).size <= 1_000_000, side);
  }
});
