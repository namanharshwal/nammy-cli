/**
 * Ls tool — list files and directories in the workspace.
 */

import { readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

export async function ls({ path: dirPath = '.', recursive = false, all = false }, workdir) {
  const fullPath = join(workdir, dirPath);
  try {
    const entries = [];
    const maxResults = 500;

    function walk(dir, prefix) {
      if (entries.length >= maxResults) return;
      let list;
      try {
        list = readdirSync(dir, { withFileTypes: true });
      } catch {
        return;
      }
      for (const entry of list) {
        if (entries.length >= maxResults) break;
        if (!all && entry.name.startsWith('.')) continue;
        const full = join(dir, entry.name);
        const rel = prefix ? `${prefix}/${entry.name}` : entry.name;
        const stat = statSync(full);
        entries.push({
          name: entry.name,
          path: rel,
          type: entry.isDirectory() ? 'dir' : 'file',
          size: stat.size,
          modified: stat.mtime.toISOString(),
        });
        if (recursive && entry.isDirectory()) {
          walk(full, rel);
        }
      }
    }

    walk(fullPath, '');
    if (entries.length === 0) return { content: '(empty)' };
    return {
      content: entries.map((e) => `${e.type === 'dir' ? '📁' : '📄'} ${e.path}`).join('\n'),
      count: entries.length,
      truncated: entries.length >= maxResults,
    };
  } catch (err) {
    return { error: err.message };
  }
}
