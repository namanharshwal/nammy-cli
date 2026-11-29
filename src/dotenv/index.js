/**
 * Dotenv management — read, write, and validate .env files.
 */

import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';

export function dotenvRead(workdir, file = '.env') {
  const path = join(workdir, file);
  if (!existsSync(path)) return { error: `${file} not found` };
  try {
    const content = readFileSync(path, 'utf8');
    const vars = {};
    for (const line of content.split('\n')) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#')) continue;
      const eqIndex = trimmed.indexOf('=');
      if (eqIndex > 0) {
        const key = trimmed.slice(0, eqIndex).trim();
        let value = trimmed.slice(eqIndex + 1).trim();
        // Remove quotes
        if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
          value = value.slice(1, -1);
        }
        vars[key] = value;
      }
    }
    return { content, variables: vars, count: Object.keys(vars).length };
  } catch (err) {
    return { error: err.message };
  }
}

export function dotenvWrite(workdir, variables, file = '.env') {
  const path = join(workdir, file);
  try {
    const lines = [];
    for (const [key, value] of Object.entries(variables)) {
      // Quote values with spaces or special chars
      const needsQuotes = /\s|;|&|#/.test(String(value));
      lines.push(`${key}=${needsQuotes ? '"' + String(value) + '"' : value}`);
    }
    writeFileSync(path, lines.join('\n') + '\n', 'utf8');
    return { content: `Wrote ${Object.keys(variables).length} variables to ${file}` };
  } catch (err) {
    return { error: err.message };
  }
}

export function dotenvSet(workdir, key, value, file = '.env') {
  const existing = dotenvRead(workdir, file);
  let variables = {};
  if (!existing.error) variables = existing.variables;
  variables[key] = value;
  return dotenvWrite(workdir, variables, file);
}
