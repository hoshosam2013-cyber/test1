import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import test from 'node:test';
import { normalizeFightResult, summarizeFightResults } from './index.js';

test('normalizes structured results and omits unrelated fields', () => {
  assert.deepEqual(normalizeFightResult({
    method: 'Decision (Split)', round: 3, time: '5:00', internalNote: 'fixture-only',
  }), { method: 'Decision - Split', round: 3, elapsedSeconds: 300 });
  assert.deepEqual(normalizeFightResult({ method: 'Scheduled' }), {
    method: null, round: null, elapsedSeconds: null,
  });
  assert.equal(normalizeFightResult({ method: 'TKO', time: '00:00' }).elapsedSeconds, 0);
});

test('rejects malformed result metadata', () => {
  for (const value of [null, [], 42, { method: 7 }, { round: 0 }, { round: 1.5 },
    { round: '2' }, { time: '5:60' }, { time: '-1:00' }, { time: '03:5' }, { time: '1:02\n' }]) {
    assert.throws(() => normalizeFightResult(value));
  }
});

test('summarizes known methods and rounds and counts unknown results', () => {
  const summary = summarizeFightResults([
    { method: 'KO', round: 1 }, { method: 'TKO', round: 2 },
    { method: 'Draw', round: 2 }, { method: 'Scheduled' },
  ]);
  assert.deepEqual(summary, {
    total: 4, recognized: 3, unknown: 1,
    byMethod: { 'KO/TKO': 2, Draw: 1 }, byRound: { 1: 1, 2: 2 },
  });
});

function cli(args, input) {
  return spawnSync(process.execPath, ['cli.js', ...args], { input, encoding: 'utf8' });
}

test('reads JSON Lines, continues past bad input, and reports original line numbers', () => {
  const output = cli([], '{"method":"SUB","round":2,"time":"2:15"}\n\n{bad json}\n{"method":"NC"}\n');
  assert.equal(output.status, 1, output.error?.message);
  assert.match(output.stderr, /line 3: invalid JSON/i);
  assert.deepEqual(output.stdout.trim().split(/\r?\n/).map(JSON.parse), [
    { method: 'Submission', round: 2, elapsedSeconds: 135 },
    { method: 'No Contest', round: null, elapsedSeconds: null },
  ]);
});

test('summary mode emits one JSON object and help does not read input', () => {
  const summary = cli(['--summary'], '{"method":"TKO"}\n{"method":"Scheduled"}\n');
  assert.equal(summary.status, 0, summary.stderr);
  assert.deepEqual(JSON.parse(summary.stdout), {
    total: 2, recognized: 1, unknown: 1, byMethod: { 'KO/TKO': 1 }, byRound: {},
  });
  assert.match(cli(['--help'], '').stdout, /JSON Lines/);
  assert.equal(cli(['--invalid'], '').status, 2);
});

test('summary mode excludes invalid rows and reports their field errors', () => {
  const summary = cli(['--summary'], '{"method":"SUB","round":2}\n{"method":"TKO","round":0}\n');
  assert.equal(summary.status, 1);
  assert.match(summary.stderr, /line 2: round must be a positive integer/i);
  assert.deepEqual(JSON.parse(summary.stdout), {
    total: 1, recognized: 1, unknown: 0, byMethod: { Submission: 1 }, byRound: { 2: 1 },
  });
});
