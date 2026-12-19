# Image Fallback Retry

Load image candidates in order, retry the list after transient failures, and cancel when a screen closes. The library provides a promise-based loader and a smaller state tracker for rendering systems with their own load events.

This grew out of an Android app with more than one candidate for each portrait. A slow failure from the first source could arrive after the second one was already loading. Keeping track of exactly which attempt failed made that behavior easier to test and reuse.

## Load and retry

```js
import { loadImageWithFallback } from './index.js';

const controller = new AbortController();
const sources = ['image-primary.png', 'image-backup.png'];
const localCache = new Map([['image-backup.png', { width: 120, height: 80 }]]);

const result = await loadImageWithFallback(sources, (source, { signal }) => {
  signal?.throwIfAborted();
  const image = localCache.get(source);
  if (!image) throw new Error('Image is missing from the cache');
  return image;
}, { retries: 1, retryKey: 'tile-a', signal: controller.signal });

console.log(result.candidate); // 'image-backup.png'
```

The loader callback can return a value or a promise. Throw or reject to try the next candidate. The returned object includes the candidate, loaded value, index, and retry cycle. The first cycle is numbered zero.

Use `retries` to set the number of extra cycles. By default the loader tries the list once. Pass `delayMs(cycle, key)` to customize the interval between cycles. When every attempt fails, `ImageFallbackError.errors` lists the original failure causes in attempt order. An empty list fails immediately.

Call `controller.abort()` to stop waiting for the current load or scheduled retry. Pass the supplied signal through to the underlying loader if it supports cancellation. The library delegates actual image loading to your callback.

## Track attempts yourself

Use the state tracker if your UI already emits load and error events. Late or duplicate callbacks cannot skip the current candidate.

```js
import { createImageFallback, retryDelayMs } from './index.js';

const candidates = ['image-primary.png', 'image-backup.png'];
const fallback = createImageFallback(candidates.length);
const first = fallback.current();
const backup = fallback.fail(first);
console.log(candidates[backup.index]); // 'image-backup.png'

const exhausted = fallback.fail(backup);
console.log(exhausted.index); // null, show a placeholder

const delay = retryDelayMs(exhausted.cycle, 'tile-a');
setTimeout(() => {
  if (fallback.current() !== exhausted) return;
  const next = fallback.retry(exhausted);
  if (next.index !== null) console.log(candidates[next.index]);
}, delay);
```

Pass the exact snapshot returned for the attempt to each callback. Create a fresh tracker when the candidate list changes. Stop pending timers when the screen or list changes. The delay starts at 15 seconds and the base doubles up to 120 seconds. An optional key adds 0–4,999 milliseconds of stable jitter.

Run `npm test` with Node.js 22 or later. No dependency installation is required.

## Contributing

If you try this in a gallery, a list, or an app with unreliable image sources, I'd love to know where it helps and where it falls short. A small reproduction with placeholder filenames is plenty for a bug report.

Distributed under the [MIT License](./LICENSE).
