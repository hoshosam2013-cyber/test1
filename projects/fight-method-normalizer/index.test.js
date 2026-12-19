import assert from 'node:assert/strict';
import test from 'node:test';
import { normalizeFightMethod } from './index.js';

test('normalizes decisions and their abbreviations', () => {
  assert.equal(normalizeFightMethod('  u dec  '), 'Decision - Unanimous');
  assert.equal(normalizeFightMethod('Decision (Split)'), 'Decision - Split');
  assert.equal(normalizeFightMethod('Majority Decision'), 'Decision - Majority');
  assert.equal(normalizeFightMethod('DECISION'), 'Decision');
});

test('normalizes stoppages and disqualifications', () => {
  assert.equal(normalizeFightMethod('KO (Punch)'), 'KO/TKO');
  assert.equal(normalizeFightMethod('TKO'), 'KO/TKO');
  assert.equal(normalizeFightMethod('Technical Knockout'), 'KO/TKO');
  assert.equal(normalizeFightMethod('Submission (Armbar)'), 'Submission');
  assert.equal(normalizeFightMethod('SUB'), 'Submission');
  assert.equal(normalizeFightMethod('Disqualification'), 'DQ');
});

test('preserves draws and no contests even when a decision is mentioned', () => {
  assert.equal(normalizeFightMethod('Majority Draw'), 'Draw');
  assert.equal(normalizeFightMethod('Split Decision (Draw)'), 'Draw');
  assert.equal(normalizeFightMethod('NC'), 'No Contest');
  assert.equal(normalizeFightMethod('No-Contest'), 'No Contest');
});

test('returns null for statuses, unknown text and unsupported values', () => {
  for (const input of ['', ' ', 'Scheduled', 'Cancelled', 'STATUS_FINAL',
    'Submissionist', 'Lookout', 'Split', 'Unknown', null, undefined, 42, {}]) {
    assert.equal(normalizeFightMethod(input), null);
  }
});
