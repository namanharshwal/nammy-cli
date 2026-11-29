/**
 * Glob tool — find files matching a pattern in the workspace.
 */

import { readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

export async function glob({ pattern }, workdir) {
  try {
    const results = [];
    const maxResults = 500;
    const parts = pattern.split('/');
    const basePattern = parts.pop() || '*';
    // Filter out ** segments from the directory path (they mean "any directory")
    const dirParts = parts.filter(p => p !== '**');
    const baseDir = join(workdir, dirParts.join('/') || '.');

    function walk(dir) {
      if (results.length >= maxResults) return;
      let entries;
      try {
        entries = readdirSync(dir, { withFileTypes: true });
      } catch {
        return;
      }
      for (const entry of entries) {
        if (results.length >= maxResults) break;
        const full = join(dir, entry.name);
        if (entry.isDirectory()) {
          walk(full);
        } else if (entry.isFile()) {
          const rel = full.slice(workdir.length + 1).replace(/\\/g, '/');
          if (matchGlob(rel, pattern)) {
            results.push(rel);
          }
        }
      }
    }

    walk(baseDir);
    if (results.length === 0) return { content: 'No files found.' };
    return { content: results.join('\n'), count: results.length, truncated: results.length >= maxResults };
  } catch (err) {
    return { error: err.message };
  }
}

function matchGlob(filepath, pattern) {
  const regex = new RegExp(
    '^' +
      pattern
        .split('/')
        .map((seg) => {
          if (seg === '**') return '.*';
          return seg
            .replace(/[.+^${}()|[\]\\]/g, '\\$&')
            .replace(/\*/g, '[^/]*')
            .replace(/\?/g, '[^/]');
        })
        .join('/') +
      '$'
  );
  return regex.test(filepath);
}
