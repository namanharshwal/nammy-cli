/**
 * Chmod tool — change file permissions (Unix-like systems only).
 */

import { chmodSync, statSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

export async function chmod({ mode, path: filePath, recursive = false }, workdir) {
  const fullPath = join(workdir, filePath);
  try {
    if (process.platform === 'win32') {
      return { error: 'chmod is not supported on Windows.' };
    }
    if (recursive) {
      applyChmodRecursive(fullPath, mode);
    } else {
      chmodSync(fullPath, mode);
    }
    return { content: `Changed permissions of ${filePath} to ${mode}` };
  } catch (err) {
    return { error: err.message };
  }
}

function applyChmodRecursive(dir, mode) {
  chmodSync(dir, mode);
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) {
      applyChmodRecursive(full, mode);
    } else {
      chmodSync(full, mode);
    }
  }
}
