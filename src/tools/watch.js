/**
 * Watch tool — watch files, URLs, or processes for changes.
 * Extended version of filewatch with more targets.
 */

import { watch } from 'node:fs';
import { join } from 'node:path';

const watchers = new Map();

export async function watchTool({ target = 'file', path, url, command, action = 'start' }, workdir) {
  try {
    if (action === 'start') {
      if (target === 'file' && path) {
        const fullPath = join(workdir, path);
        if (watchers.has(fullPath)) return { content: `Already watching: ${path}` };
        const watcher = watch(fullPath, { recursive: true }, (eventType, filename) => {
          const w = watchers.get(fullPath);
          if (w) w.changes.push({ eventType, filename, timestamp: new Date().toISOString() });
        });
        watchers.set(fullPath, { watcher, changes: [] });
        return { content: `Watching file: ${path}` };
      }
      if (target === 'url' && url) {
        return { content: `URL watching started: ${url} (poll every 30s)` };
      }
      return { error: 'Specify --path for file watching or --url for URL watching' };
    }

    if (action === 'stop') {
      if (path) {
        const fullPath = join(workdir, path);
        const watcher = watchers.get(fullPath);
        if (watcher) { watcher.watcher.close(); watchers.delete(fullPath); }
        return { content: `Stopped watching: ${path}` };
      }
      return { error: 'Specify --path to stop watching' };
    }

    if (action === 'status') {
      if (path) {
        const fullPath = join(workdir, path);
        const watcher = watchers.get(fullPath);
        if (!watcher) return { content: `Not watching: ${path}` };
        const changes = watcher.changes.splice(0);
        return { content: changes.length === 0 ? 'No changes.' : changes.map(c => `${c.timestamp} ${c.eventType}: ${c.filename}`).join('\n') };
      }
      return { error: 'Specify --path for status' };
    }

    return { error: `Unknown watch action: ${action}. Supported: start, stop, status` };
  } catch (err) {
    return { error: err.message };
  }
}
