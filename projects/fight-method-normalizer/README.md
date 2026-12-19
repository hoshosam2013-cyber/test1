# Fight Method Normalizer

A dependency-free JavaScript library and command-line tool for cleaning mixed martial arts bout results and summarizing a dataset.

Different feeds can describe the same finish as `KO`, `TKO`, or `Technical Knockout`. This started as a small piece of an MMA app that needed to group those labels consistently. The standalone tool makes the same cleanup available for your own fight data.

## JavaScript

Requires Node.js 22 or later. Run this from an ES module in the repository:

```js
import { normalizeFightMethod, normalizeFightResult, summarizeFightResults } from './index.js';

normalizeFightMethod('TKO (Punches)'); // 'KO/TKO'
normalizeFightMethod('Decision (Split)'); // 'Decision - Split'
normalizeFightMethod('Majority Draw'); // 'Draw'
normalizeFightMethod('Scheduled'); // null

normalizeFightResult({ method: 'Submission', round: 2, time: '02:15' });
// { method: 'Submission', round: 2, elapsedSeconds: 135 }

summarizeFightResults([{ method: 'TKO', round: 1 }, { method: 'Scheduled' }]);
// { total: 2, recognized: 1, unknown: 1, byMethod: { 'KO/TKO': 1 }, byRound: { 1: 1 } }
```

Supported results are KO/TKO, Submission, DQ, Draw, No Contest, and Decision (with unanimous, split, or majority variants when recognized).

The result object accepts an optional `method`, a positive integer `round`, and an in-round clock `time` in `M:SS` format. Missing values become `null`. Extra fields are ignored. Round counts include any record with a round, including records whose method is unknown. Use `createFightResultSummary()` with `.add(record)` and `.snapshot()` to aggregate incrementally.

## Command line

Save these example records as `results.jsonl`, one JSON object per line:

```jsonl
{"method":"TKO","round":1,"time":"1:42"}
{"method":"Decision (Split)","round":3,"time":"5:00"}
{"method":"Scheduled"}
```

```sh
node cli.js < results.jsonl
node cli.js --summary < results.jsonl
```

The CLI streams results from standard input. It skips blank lines, reports invalid records with line numbers, and continues processing valid records. Exit code 1 indicates at least one invalid record. Exit code 2 indicates incorrect usage. The tool works offline.

Run `npm test` from the repository root. No dependency installation is required.

## Contributing

If this saves you time, I'd love to hear what you're building. A short issue with an unrecognized label and the result you'd expect is a good way to help. Please use a made-up example when the original data is private.

Distributed under the [MIT License](./LICENSE).
