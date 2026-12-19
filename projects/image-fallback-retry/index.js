/** @typedef {Readonly<{ index: number | null, cycle: number }>} ImageAttempt */

/**
 * Track an ordered list of image candidates without loading them.
 * @param {number} candidateCount
 */
export function createImageFallback(candidateCount) {
  if (!Number.isSafeInteger(candidateCount) || candidateCount < 0) {
    throw new RangeError('candidateCount must be a non-negative safe integer');
  }

  /** @type {ImageAttempt} */
  let attempt = Object.freeze({ index: candidateCount > 0 ? 0 : null, cycle: 0 });

  return {
    current() {
      return attempt;
    },
    /** @param {ImageAttempt} failed */
    fail(failed) {
      if (failed !== attempt || attempt.index === null) return attempt;

      const nextIndex = attempt.index + 1;
      attempt = Object.freeze({
        index: nextIndex < candidateCount ? nextIndex : null,
        cycle: attempt.cycle,
      });
      return attempt;
    },
    /** @param {ImageAttempt} exhausted */
    retry(exhausted) {
      if (exhausted !== attempt || attempt.index !== null || candidateCount === 0) {
        return attempt;
      }

      attempt = Object.freeze({ index: 0, cycle: attempt.cycle + 1 });
      return attempt;
    },
  };
}

/**
 * Return the delay before restarting an exhausted cycle.
 * @param {number} cycle
 * @param {string} [key]
 */
export function retryDelayMs(cycle, key = '') {
  if (!Number.isSafeInteger(cycle) || cycle < 0) {
    throw new RangeError('cycle must be a non-negative safe integer');
  }

  let hash = 0;
  for (let index = 0; index < key.length; index += 1) {
    hash = (Math.imul(hash, 31) + key.charCodeAt(index)) | 0;
  }

  const baseMs = 15_000 * 2 ** Math.min(cycle, 3);
  const jitterMs = (hash >>> 0) % 5_000;
  return baseMs + jitterMs;
}

export class ImageFallbackError extends AggregateError {
  /** @param {unknown[]} errors */
  constructor(errors) {
    super(errors, errors.length ? 'All image fallback attempts failed' : 'No image candidates');
    this.name = 'ImageFallbackError';
  }
}

/**
 * Try candidates in order, restart exhausted cycles when requested, and stop on abort.
 * @template Candidate, Result
 * @param {readonly Candidate[]} candidates
 * @param {(candidate: Candidate, attempt: {index: number, cycle: number, signal?: AbortSignal}) => Result | PromiseLike<Result>} load
 * @param {{retries?: number, retryKey?: string, delayMs?: (cycle: number, key: string) => number, signal?: AbortSignal}} [options]
 */
export async function loadImageWithFallback(candidates, load, options = {}) {
  if (!Array.isArray(candidates) || typeof load !== 'function') {
    throw new TypeError('Expected an array of candidates and a loader function');
  }
  const { retries = 0, retryKey = '', delayMs = retryDelayMs, signal } = options;
  if (!Number.isSafeInteger(retries) || retries < 0) {
    throw new RangeError('retries must be a non-negative safe integer');
  }
  signal?.throwIfAborted();

  const sources = [...candidates];
  const fallback = createImageFallback(sources.length);
  const errors = [];
  let attempt = fallback.current();

  while (sources.length > 0) {
    const { index, cycle } = attempt;
    if (index === null) {
      if (cycle >= retries) break;
      const delay = delayMs(cycle, retryKey);
      if (!Number.isInteger(delay) || delay < 0 || delay > 2_147_483_647) {
        throw new RangeError('Retry delay must be an integer from 0 to 2147483647');
      }
      await waitForRetry(delay, signal);
      attempt = fallback.retry(attempt);
      continue;
    }

    const candidate = sources[index];
    try {
      const value = await withAbort(() => load(candidate, { index, cycle, signal }), signal);
      signal?.throwIfAborted();
      return { candidate, value, index, cycle };
    } catch (error) {
      signal?.throwIfAborted();
      errors.push(error);
      attempt = fallback.fail(attempt);
    }
  }

  throw new ImageFallbackError(errors);
}

/**
 * @template Value
 * @param {() => Value | PromiseLike<Value>} operation
 * @param {AbortSignal | undefined} signal
 * @returns {Promise<Awaited<Value>>}
 */
async function withAbort(operation, signal) {
  if (!signal) return await operation();
  signal.throwIfAborted();

  /** @type {() => void} */
  let onAbort = () => {};
  try {
    return await new Promise((resolve, reject) => {
      onAbort = () => reject(signal.reason);
      signal.addEventListener('abort', onAbort, { once: true });
      Promise.resolve()
        .then(() => {
          signal.throwIfAborted();
          return operation();
        })
        .then(resolve, reject);
    });
  } finally {
    signal.removeEventListener('abort', onAbort);
  }
}

/**
 * @param {number} delay
 * @param {AbortSignal | undefined} signal
 */
async function waitForRetry(delay, signal) {
  /** @type {ReturnType<typeof setTimeout> | undefined} */
  let timer;
  try {
    await withAbort(() => new Promise(resolve => {
      timer = setTimeout(resolve, delay);
    }), signal);
  } finally {
    clearTimeout(timer);
  }
}
