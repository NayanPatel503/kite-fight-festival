import test from 'node:test';
import assert from 'node:assert/strict';
import { statSync } from 'node:fs';

test('the rooftop photo and the hands are there and under 1 MB', () => {
  for (const side of ['roof-left', 'roof-right', 'hand-grip', 'hand-open', 'hand-pull']) {
    assert.ok(statSync(new URL(`../client/photos/${side}.webp`, import.meta.url)).size <= 1_000_000, side);
  }
});
