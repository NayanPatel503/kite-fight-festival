import test from 'node:test';
import assert from 'node:assert/strict';
import { statSync } from 'node:fs';

test('both halves of the rooftop photo are there and under 1 MB', () => {
  for (const side of ['left', 'right']) {
    assert.ok(statSync(new URL(`../client/photos/roof-${side}.webp`, import.meta.url)).size <= 1_000_000, side);
  }
});
