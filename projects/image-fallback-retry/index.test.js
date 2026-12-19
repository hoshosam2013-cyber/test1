import assert from 'node:assert/strict';
import test from 'node:test';
import { createImageFallback, retryDelayMs } from './index.js';

test('advances through candidates and ignores stale or duplicate failures', () => {
  const fallback = createImageFallback(2);
  const first = fallback.current();
  assert.deepEqual(first, { index: 0, cycle: 0 });
  assert.equal(Object.isFrozen(first), true);
  const second = fallback.fail(first);
  assert.deepEqual(second, { index: 1, cycle: 0 });
  assert.equal(fallback.fail(first), second);
  const exhausted = fallback.fail(second);
  assert.deepEqual(exhausted, { index: null, cycle: 0 });
  assert.equal(fallback.fail(exhausted), exhausted);
});

test('retries only the current exhausted attempt', () => {
  const fallback = createImageFallback(1);
  const first = fallback.current();
  assert.equal(fallback.retry(first), first);
  const exhausted = fallback.fail(first);
  const retry = fallback.retry(exhausted);
  assert.deepEqual(retry, { index: 0, cycle: 1 });
  assert.equal(fallback.fail(first), retry);
  const exhaustedAgain = fallback.fail(retry);
  assert.equal(fallback.retry(exhausted), exhaustedAgain);
  assert.equal(fallback.retry(exhaustedAgain).cycle, 2);
});

test('handles an empty list and rejects invalid counts', () => {
  const fallback = createImageFallback(0);
  const empty = fallback.current();
  assert.deepEqual(empty, { index: null, cycle: 0 });
  assert.equal(fallback.retry(empty), empty);
  assert.equal(fallback.fail(empty), empty);
  for (const count of [-1, 1.5, Infinity, NaN]) {
    assert.throws(() => createImageFallback(count), RangeError);
  }
});

test('backs off exponentially and caps the base delay', () => {
  assert.deepEqual([0, 1, 2, 3, 100].map(cycle => retryDelayMs(cycle)),
    [15000, 30000, 60000, 120000, 120000]);
  assert.throws(() => retryDelayMs(-1), RangeError);
});

test('adds stable, bounded jitter for an optional key', () => {
  const delay = retryDelayMs(100, 'tile-a');
  assert.equal(delay, retryDelayMs(100, 'tile-a'));
  assert.notEqual(delay, retryDelayMs(100, 'tile-b'));
  assert.ok(delay >= 120000 && delay < 125000);
});
