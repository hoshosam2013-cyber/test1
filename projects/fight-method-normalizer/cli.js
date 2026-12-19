#!/usr/bin/env node
import { once } from 'node:events';
import { createInterface } from 'node:readline';
import { stdin, stdout, stderr } from 'node:process';
import { createFightResultSummary, normalizeFightResult } from './index.js';

const help = 'Usage: fight-method-normalizer [--summary]\n'
  + 'Read JSON Lines result objects from standard input.\n'
  + 'Print normalized records, or one aggregate with --summary.\n';

/** @param {unknown} value */
async function writeJson(value) {
  if (!stdout.write(JSON.stringify(value) + '\n')) await once(stdout, 'drain');
}

async function main(args) {
  if (args.length === 1 && (args[0] === '--help' || args[0] === '-h')) {
    stdout.write(help);
    return 0;
  }

  const summaryMode = args.length === 1 && args[0] === '--summary';
  if (args.length && !summaryMode) {
    stderr.write(help);
    return 2;
  }

  const lines = createInterface({ input: stdin, crlfDelay: Infinity });
  const summary = summaryMode ? createFightResultSummary() : null;
  let hadErrors = false;
  let lineNumber = 0;

  for await (const line of lines) {
    lineNumber += 1;
    if (!line.trim()) continue;

    let output;
    try {
      let record;
      try {
        record = JSON.parse(line);
      } catch {
        throw new SyntaxError('invalid JSON');
      }

      if (summary) summary.add(record);
      else output = normalizeFightResult(record);
    } catch (error) {
      hadErrors = true;
      stderr.write(`Line ${lineNumber}: ${error.message}\n`);
      continue;
    }
    if (output !== undefined) await writeJson(output);
  }

  if (summary) await writeJson(summary.snapshot());
  return hadErrors ? 1 : 0;
}

process.exitCode = await main(process.argv.slice(2));
