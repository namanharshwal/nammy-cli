/**
 * Mv tool — move or rename a file or directory in the workspace.
 */

import { renameSync, statSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { mkdirSync, existsSync } from 'node:fs';
import { copyFileSync } from 'node:fs';
import { unlinkSync } from 'node:fs';
import { rmdirSync } from 'node:fs';

export async function mv({ source, destination }, workdir) {
  const src = join(workdir, source);
  const dest = join(workdir, destination);
  try {
    if (!existsSync(src)) {
      return { error: `Source not found: ${source}` };
    }
    const destDir = dirname(dest);
    if (destDir && destDir !== workdir && !existsSync(destDir)) mkdirSync(destDir, { recursive: true });
    try {
      renameSync(src, dest);
    } catch {
      // Cross-device move: copy then delete
      const stat = statSync(src);
      if (stat.isDirectory()) {
        copyDirRecursive(src, dest);
        removeDirRecursive(src);
      } else {
        copyFileSync(src, dest);
        unlinkSync(src);
      }
    }
    return { content: `Moved ${source} to ${destination}` };
  } catch (err) {
    return { error: err.message };
  }
}

function copyDirRecursive(src, dest) {
  mkdirSync(dest, { recursive: true });
  const { readdirSync } = require('node:fs');
  for (const entry of readdirSync(src, { withFileTypes: true })) {
    const srcPath = join(src, entry.name);
    const destPath = join(dest, entry.name);
    if (entry.isDirectory()) {
      copyDirRecursive(srcPath, destPath);
    } else {
      copyFileSync(srcPath, destPath);
    }
  }
}

function removeDirRecursive(dir) {
  const { readdirSync, unlinkSync, rmdirSync } = require('node:fs');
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
