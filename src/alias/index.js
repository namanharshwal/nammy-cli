/**
 * Alias system — create command aliases.
 */

import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';

const ALIAS_DIR = join(homedir(), '.nammy-cli');
const ALIAS_FILE = join(ALIAS_DIR, 'aliases.json');

export function aliasLoad() {
  if (!existsSync(ALIAS_DIR)) mkdirSync(ALIAS_DIR, { recursive: true });
  if (!existsSync(ALIAS_FILE)) return {};
  try {
    return JSON.parse(readFileSync(ALIAS_FILE, 'utf8'));
  } catch {
    return {};
  }
}

export function aliasSave(aliases) {
  if (!existsSync(ALIAS_DIR)) mkdirSync(ALIAS_DIR, { recursive: true });
  writeFileSync(ALIAS_FILE, JSON.stringify(aliases, null, 2), { mode: 0o600 });
}

export function aliasSet(name, command) {
  const aliases = aliasLoad();
  aliases[name] = command;
  aliasSave(aliases);
  return { content: `Alias '${name}' = '${command}'` };
}

export function aliasRemove(name) {
  const aliases = aliasLoad();
  if (!aliases[name]) return { error: `Alias '${name}' not found.` };
  delete aliases[name];
  aliasSave(aliases);
  return { content: `Alias '${name}' removed.` };
}

export function aliasList() {
  const aliases = aliasLoad();
  return Object.entries(aliases).map(([name, cmd]) => ({ name, command: cmd }));
}

export function aliasResolve(input) {
  const aliases = aliasLoad();
  const parts = input.split(' ');
  const aliasName = parts[0];
  if (aliases[aliasName]) {
    return aliases[aliasName] + ' ' + parts.slice(1).join(' ');
  }
  return input;
}
