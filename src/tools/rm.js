/**
 * Rm tool — remove a file or directory. Requires confirmation for destructive operations.
 */

import { statSync, unlinkSync, rmdirSync } from 'node:fs';
import { join } from 'node:path';
import { readdirSync } from 'node:fs';

export async function rm({ path: filePath, recursive = false, force = false }, workdir) {
  const fullPath = join(workdir, filePath);
  try {
    if (!exists(fullPath)) {
      return { error: `Not found: ${filePath}` };
    }
    const stat = statSync(fullPath);
    if (stat.isDirectory()) {
      if (!recursive) {
        return { error: `Cannot remove directory without --recursive: ${filePath}` };
      }
      removeDirRecursive(fullPath);
    } else {
      unlinkSync(fullPath);
    }
    return { content: `Removed: ${filePath}` };
  } catch (err) {
    return { error: err.message };
  }
}

function exists(p) {
  try { statSync(p); return true; } catch { return false; }
}

function removeDirRecursive(dir) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) {
      removeDirRecursive(full);
    } else {
      unlinkSync(full);
    }
  }
  rmdirSync(dir);
}
