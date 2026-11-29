/**
 * Read tool — read file contents from the workspace.
 */

import { readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

const MAX_READ_BYTES = 200_000;

export async function read({ path: filePath }, workdir) {
  const fullPath = resolvePath(filePath, workdir);
  try {
    const stat = statSync(fullPath);
    if (!stat.isFile()) throw new Error(`Not a file: ${filePath}`);
    const content = readFileSync(fullPath, 'utf8');
    if (Buffer.byteLength(content, 'utf8') > MAX_READ_BYTES) {
      return {
        content: content.slice(0, MAX_READ_BYTES) + '\n...[file truncated]...',
        truncated: true,
        size: stat.size,
      };
    }
    return { content, size: stat.size };
  } catch (err) {
    return { error: err.message };
  }
}

function resolvePath(filePath, workdir) {
  return join(workdir, filePath);
}
