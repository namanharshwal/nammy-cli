/**
 * Cp tool — copy a file or directory in the workspace.
 */

import { copyFileSync, statSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { mkdirSync, existsSync, readdirSync } from 'node:fs';

export async function cp({ source, destination, recursive = true }, workdir) {
  const src = join(workdir, source);
  const dest = join(workdir, destination);
  try {
    if (!existsSync(src)) {
      return { error: `Source not found: ${source}` };
    }
    const stat = statSync(src);
    if (stat.isDirectory()) {
      if (!recursive) {
        return { error: `Cannot copy directory without --recursive: ${source}` };
      }
      copyDirRecursive(src, dest);
    } else {
      const destDir = dirname(dest);
      if (destDir && destDir !== workdir && !existsSync(destDir)) {
        mkdirSync(destDir, { recursive: true });
      }
      copyFileSync(src, dest);
    }
    return { content: `Copied ${source} to ${destination}` };
  } catch (err) {
    return { error: err.message };
  }
}

function copyDirRecursive(src, dest) {
  mkdirSync(dest, { recursive: true });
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
