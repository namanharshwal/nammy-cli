/**
 * Prompt history — persisted line history for the chat REPL.
 * Newest-first list under ~/.nammy-cli/prompt-history.json, capped at 500.
 * Recalled with ↑/↓ inside chat exactly like a shell.
 */

import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';

const DIR = join(homedir(), '.nammy-cli');
const FILE = join(DIR, 'prompt-history.json');
const CAP = 500;

export function loadPromptHistory() {
  try {
    const list = JSON.parse(readFileSync(FILE, 'utf8'));
    return Array.isArray(list) ? list.filter((x) => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

export function savePromptHistory(list) {
  try {
    mkdirSync(DIR, { recursive: true });
    writeFileSync(FILE, JSON.stringify(list.slice(0, CAP)));
  } catch { /* history is best-effort */ }
}

/** Record a line (newest first, consecutive dupes and empties skipped). */
export function recordPrompt(line) {
  const text = String(line ?? '').trim();
  if (!text) return;
  const list = loadPromptHistory();
  if (list[0] === text) return;
  const existing = list.indexOf(text);
  if (existing !== -1) list.splice(existing, 1);
  list.unshift(text);
  savePromptHistory(list);
}

export function clearPromptHistory() {
  savePromptHistory([]);
}
