/**
 * Grep tool — search text across files using pure Node.js regex.
 */

import { readdirSync, statSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

export async function grep({ pattern, path: searchPath = '.' }, workdir) {
  try {
    const regex = new RegExp(pattern);
    const fullPath = join(workdir, searchPath);
    const results = [];
    const maxResults = 200;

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
        if (entry.name.startsWith('.') && !searchPath.includes('.')) continue;
        if (entry.isDirectory()) {
          walk(full);
        } else if (entry.isFile()) {
          try {
            const content = readFileSync(full, 'utf8');
            const lines = content.split('\n');
            for (let i = 0; i < lines.length; i++) {
              if (regex.test(lines[i])) {
                const rel = full.slice(workdir.length + 1);
                results.push({ file: rel, line: i + 1, text: lines[i].trim() });
                if (results.length >= maxResults) break;
              }
            }
          } catch {
            // skip unreadable files
          }
        }
      }
    }

    walk(fullPath);
    if (results.length === 0) return { content: 'No matches found.' };
    return {
      content: results.map((r) => `${r.file}:${r.line}: ${r.text}`).join('\n'),
      count: results.length,
      truncated: results.length >= maxResults,
    };
  } catch (err) {
    return { error: err.message };
  }
}
