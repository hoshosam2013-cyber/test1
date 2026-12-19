/** @param {unknown} value */
export function normalizeFightMethod(value) {
  if (typeof value !== 'string') return null;
  const label = value.trim();

  if (/\bdraw\b/i.test(label)) return 'Draw';
  if (/\b(?:no[\s-]*contest|nc)\b/i.test(label)) return 'No Contest';

  if (/^u\s*dec$|\b(?:decision[\s()-]*unanimous|unanimous[\s()-]*decision)\b/i.test(label)) {
    return 'Decision - Unanimous';
  }
  if (/^s\s*dec$|\b(?:decision[\s()-]*split|split[\s()-]*decision)\b/i.test(label)) {
    return 'Decision - Split';
  }
  if (/^m\s*dec$|\b(?:decision[\s()-]*majority|majority[\s()-]*decision)\b/i.test(label)) {
    return 'Decision - Majority';
  }
  if (/\bdecision\b/i.test(label)) return 'Decision';
  if (/\b(?:ko|tko|knockout)\b/i.test(label)) return 'KO/TKO';
  if (/\b(?:submission|sub)\b/i.test(label)) return 'Submission';
  if (/\b(?:disqualification|dq)\b/i.test(label)) return 'DQ';

  return null;
}

/**
 * Normalize a result with optional round and in-round clock metadata.
 * @param {unknown} record
 */
export function normalizeFightResult(record) {
  if (record === null || typeof record !== 'object' || Array.isArray(record)) {
    throw new TypeError('Expected a result object');
  }

  const { method, round, time } = /** @type {{method?: unknown, round?: unknown, time?: unknown}} */ (record);
  if (method != null && typeof method !== 'string') {
    throw new TypeError('method must be a string or null');
  }
  if (round != null && (typeof round !== 'number' || !Number.isSafeInteger(round) || round < 1)) {
    throw new RangeError('round must be a positive integer or null');
  }

  let elapsedSeconds = null;
  if (time != null) {
    const clock = typeof time === 'string' && /^(\d{1,3}):([0-5]\d)$/.exec(time);
    if (!clock) throw new RangeError('time must use M:SS with seconds from 00 to 59');
    elapsedSeconds = Number(clock[1]) * 60 + Number(clock[2]);
  }

  return { method: normalizeFightMethod(method), round: round ?? null, elapsedSeconds };
}

/** Accumulate results incrementally without keeping the original rows. */
export function createFightResultSummary() {
  let total = 0;
  let recognized = 0;
  /** @type {Map<string, number>} */
  const byMethod = new Map();
  /** @type {Map<number, number>} */
  const byRound = new Map();

  return {
    /** @param {unknown} record */
    add(record) {
      const result = normalizeFightResult(record);
      total += 1;
      if (result.method !== null) {
        recognized += 1;
        byMethod.set(result.method, (byMethod.get(result.method) ?? 0) + 1);
      }
      if (result.round !== null) {
        byRound.set(result.round, (byRound.get(result.round) ?? 0) + 1);
      }
    },
    snapshot() {
      return {
        total,
        recognized,
        unknown: total - recognized,
        byMethod: Object.fromEntries(byMethod),
        byRound: Object.fromEntries(byRound),
      };
    },
  };
}

/** @param {Iterable<unknown>} records */
export function summarizeFightResults(records) {
  const summary = createFightResultSummary();
  for (const record of records) summary.add(record);
  return summary.snapshot();
}
