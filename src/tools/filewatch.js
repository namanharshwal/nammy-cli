/**
 * FileWatch tool — watch a file or directory for changes.
 * Uses Node.js fs.watch. Reports changes back to the agent.
 */

import { watch } from 'node:fs';
import { join } from 'node:path';

const watchers = new Map();

export async function filewatch({ path: filePath, action }, workdir) {
  const fullPath = join(workdir, filePath);
  try {
    if (action === 'start') {
      if (watchers.has(fullPath)) {
        return { content: `Already watching: ${filePath}` };
      }
      const watcher = watch(fullPath, { recursive: true }, (eventType, filename) => {
        watchers.get(fullPath).changes.push({ eventType, filename, timestamp: new Date().toISOString() });
      });
      watchers.set(fullPath, { watcher, changes: [] });
      return { content: `Started watching: ${filePath}` };
    }

    if (action === 'stop') {
      const watcher = watchers.get(fullPath);
      if (!watcher) {
        return { content: `Not watching: ${filePath}` };
      }
      watcher.watcher.close();
      watchers.delete(fullPath);
      return { content: `Stopped watching: ${filePath}` };
    }

    if (action === 'status') {
      const watcher = watchers.get(fullPath);
      if (!watcher) {
        return { content: `Not watching: ${filePath}` };
      }
      const changes = watcher.changes.splice(0); // consume and clear
      return {
        content: changes.length === 0
          ? `No changes detected for ${filePath}.`
          : `Changes for ${filePath}:\n${changes.map((c) => `${c.timestamp} ${c.eventType}: ${c.filename}`).join('\n')}`,
      };
    }

    return { error: `Unknown action: ${action}. Use 'start', 'stop', or 'status'.` };
  } catch (err) {
    return { error: err.message };
  }
}
