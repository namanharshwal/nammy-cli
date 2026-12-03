#!/usr/bin/env node
/**
 * patch-tools — dev tool: add timeouts to unguarded execFileAsync calls and
 * route unguarded fetch calls through fetchT (default 60s timeout).
 * Balanced, string-aware parsing; idempotent (skips already-patched calls).
 */
import fs from 'node:fs';
import path from 'node:path';

const TOOLS = path.join(process.cwd(), 'src', 'tools');

/** Find each balanced `name(...)` call; returns [{start, end, text}]. */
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
    calls.push({ start: idx, end: i, text: src.slice(idx, i) });
    idx = i;
  }
  return calls;
}

/** Index of the top-level `{` opening the options object (3rd arg), or -1. */
function optionsBraceIndex(callText) {
  let depth = 0, inStr = null, lastTopBrace = -1, argDepthCommas = 0, seenComma = false;
  for (let i = 0; i < callText.length; i++) {
    const ch = callText[i];
    if (inStr) {
      if (ch === '\\') i++;
      else if (ch === inStr) inStr = null;
      continue;
    }
    if (ch === '"' || ch === "'" || ch === '`') { inStr = ch; continue; }
    if (ch === '(') depth++;
    else if (ch === ')') break;
    else if (ch === ',') { if (depth === 1) seenComma = true; }
    else if (ch === '{') { if (depth === 1 && seenComma) lastTopBrace = i; depth++; }
    else if (ch === '}') depth--;
  }
  return lastTopBrace;
}

let execPatched = 0, execFiles = 0, fetchPatched = 0, fetchFiles = 0;
const failures = [];

for (const f of fs.readdirSync(TOOLS).filter((x) => x.endsWith('.js'))) {
  const file = path.join(TOOLS, f);
  let src = fs.readFileSync(file, 'utf8');
  const orig = src;

  // ---- execFileAsync: inject timeout where missing ----
  const execCalls = findCalls(src, 'execFileAsync(').filter((c) => !/timeout/.test(c.text));
  if (execCalls.length) {
    // apply from the end so offsets stay valid
    for (const call of execCalls.reverse()) {
      let patched;
      const brace = optionsBraceIndex(call.text);
      if (brace !== -1) {
        patched = call.text.slice(0, brace + 1) + ' timeout: 120000,' + call.text.slice(brace + 1);
      } else {
        // no options object: add one before the closing paren
        patched = call.text.slice(0, -1) + ', { timeout: 120000 })';
      }
      src = src.slice(0, call.start) + patched + src.slice(call.end);
      execPatched++;
    }
    execFiles++;
  }

  // ---- fetch: route through fetchT where no signal is passed ----
  const fetchCalls = findCalls(src, 'await fetch(').filter((c) => !/signal/.test(c.text));
  if (fetchCalls.length) {
    for (const call of fetchCalls.reverse()) {
      src = src.slice(0, call.start) + 'await fetchT(' + src.slice(call.start + 'await fetch('.length);
      fetchPatched++;
    }
    // add the import if absent
    if (!src.includes("from '../http.js'")) {
      src = `import { fetchT } from '../http.js';\n` + src;
    }
    fetchFiles++;
  }

  if (src !== orig) {
    fs.writeFileSync(file, src);
  }
}

// verify every modified file still parses
import { execFileSync } from 'node:child_process';
const all = [...new Set([...fs.readdirSync(TOOLS)].filter((x) => x.endsWith('.js')))];
for (const f of all) {
  const file = path.join(TOOLS, f);
  try {
    execFileSync(process.execPath, ['--check', file], { stdio: 'pipe' });
  } catch (err) {
    failures.push(f);
    console.error('SYNTAX FAIL after patch:', f);
  }
}

console.log(`execFileAsync patched: ${execPatched} calls across ${execFiles} files`);
console.log(`fetch routed to fetchT: ${fetchPatched} calls across ${fetchFiles} files`);
if (failures.length) {
  console.error('FAILED FILES (restore from git and patch manually):', failures.join(', '));
  process.exit(1);
}
console.log('all patched files parse cleanly');
