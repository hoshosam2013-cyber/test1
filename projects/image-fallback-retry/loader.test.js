import assert from 'node:assert/strict';
import test from 'node:test';
import { loadImageWithFallback, ImageFallbackError } from './index.js';

test('tries candidates in order and returns the first successful result', async () => {
  const calls = [];
  const sources = ['primary', 'backup', 'last'];
  const result = await loadImageWithFallback(sources, async (source, attempt) => {
    calls.push([source, attempt.index, attempt.cycle]);
    if (source === 'primary') {
      sources.splice(1);
      throw new Error('unavailable');
    }
    return { source };
  });
  assert.deepEqual(calls, [['primary', 0, 0], ['backup', 1, 0]]);
  assert.deepEqual(result, { candidate: 'backup', value: { source: 'backup' }, index: 1, cycle: 0 });
});

test('retries a whole cycle after exhaustion and exposes the final attempt', async () => {
  const calls = [];
  const delays = [];
  const result = await loadImageWithFallback(['first', 'second'], (source, { cycle }) => {
    calls.push(source);
    if (cycle === 0) throw new Error('temporary error');
    return 'loaded';
  }, { retries: 1, retryKey: 'fixture', delayMs: (cycle, key) => {
    delays.push([cycle, key]);
    return 0;
  } });
  assert.deepEqual(calls, ['first', 'second', 'first']);
  assert.deepEqual(delays, [[0, 'fixture']]);
  assert.deepEqual(result, { candidate: 'first', value: 'loaded', index: 0, cycle: 1 });
});

test('rejects an exhausted or empty list with the ordered failure causes', async () => {
  const failures = [new Error('first'), new Error('second')];
  await assert.rejects(
    loadImageWithFallback([0, 1], index => { throw failures[index]; }),
    error => error instanceof ImageFallbackError && error.errors.length === 2
      && error.errors.every((cause, index) => cause === failures[index]),
  );
  await assert.rejects(loadImageWithFallback([], () => assert.fail('loader called')), ImageFallbackError);
});

test('aborts an in-flight load even when the loader never settles', async () => {
  const controller = new AbortController();
  const reason = new Error('screen closed');
  const pending = loadImageWithFallback(['primary', 'backup'], (source, { signal }) => {
    assert.equal(source, 'primary');
    assert.equal(signal, controller.signal);
    controller.abort(reason);
    return new Promise(() => {});
  }, { signal: controller.signal });
  await assert.rejects(pending, error => error === reason);
});

test('aborts a pending retry timer without starting the next cycle', async () => {
  const controller = new AbortController();
  const reason = new Error('screen closed');
  let notifyDelay;
  const waiting = new Promise(resolve => { notifyDelay = resolve; });
  let calls = 0;
  const pending = loadImageWithFallback(['primary'], () => {
    calls++;
    throw new Error('unavailable');
  }, { retries: 1, signal: controller.signal, delayMs: () => {
    notifyDelay();
    return 60_000;
  } });
  await waiting;
  controller.abort(reason);
  await assert.rejects(pending, error => error === reason);
  assert.equal(calls, 1);
});

test('rejects invalid retry counts and delays', async () => {
  await assert.rejects(loadImageWithFallback(['first'], () => {}, { retries: 1.5 }), RangeError);
  await assert.rejects(loadImageWithFallback(['first'], () => {
    throw new Error('unavailable');
  }, { retries: 1, delayMs: () => -1 }), RangeError);
});

test('rejects invalid input and avoids calling the loader if already aborted', async () => {
  await assert.rejects(loadImageWithFallback('primary', () => {}), TypeError);
  await assert.rejects(loadImageWithFallback(['primary'], null), TypeError);
  const reason = new Error('already aborted');
  await assert.rejects(
    loadImageWithFallback(['primary'], () => assert.fail('loader called'), { signal: AbortSignal.abort(reason) }),
    error => error === reason,
  );
});
