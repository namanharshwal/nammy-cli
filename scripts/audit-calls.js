#!/usr/bin/env node
/**
 * audit-calls — dev tool: find unguarded execFileAsync/fetch calls in src/tools.
 * Balanced-scan (string-aware) so nested parens and quoted args don't fool it.
 */
import fs from 'node:fs';
import path from 'node:path';

function findCalls(src, name) {
  const calls = [];
  let idx = 0;
  while ((idx = src.indexOf(name, idx)) !== -1) {
    let i = idx + name.length, depth = 1, inStr = null;
    while (i < src.length && depth > 0) {
      const ch = src[i];
      if (inStr) {
        if (ch === '\\') i++;
        else if (ch === inStr) inStr = null;
      } else if (ch === '"' || ch === "'" || ch === '`') inStr = ch;
      else if (ch === '(') depth++;
      else if (ch === ')') depth--;
      i++;
    }
    calls.push(src.slice(idx, i));
    idx = i;
  }
  return calls;
}

const dir = path.join(process.cwd(), 'src', 'tools');
const execGaps = [], fetchGaps = [];
for (const f of fs.readdirSync(dir).filter((x) => x.endsWith('.js'))) {
  const src = fs.readFileSync(path.join(dir, f), 'utf8');
  for (const call of findCalls(src, 'execFileAsync(')) {
    if (!/timeout/.test(call)) execGaps.push(`${f} :: ${call.replace(/\s+/g, ' ').slice(0, 90)}`);
  }
  for (const call of findCalls(src, 'await fetch(')) {
    if (!/signal/.test(call)) fetchGaps.push(`${f} :: ${call.replace(/\s+/g, ' ').slice(0, 70)}`);
  }
}
console.log('EXEC CALLS WITHOUT TIMEOUT:', execGaps.length);
execGaps.forEach((x) => console.log('  ', x));
console.log('FETCH CALLS WITHOUT SIGNAL:', fetchGaps.length);
console.log('FETCH FILES:', [...new Set(fetchGaps.map((x) => x.split(' :: ')[0]))].join(' '));
