/**
 * Mkdir tool — create a directory in the workspace.
 */

import { mkdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';

export async function mkdir({ path: dirPath, recursive = true }, workdir) {
  const fullPath = join(workdir, dirPath);
  try {
    if (existsSync(fullPath)) {
      return { content: `Directory already exists: ${dirPath}` };
    }
    mkdirSync(fullPath, { recursive });
    return { content: `Created directory: ${dirPath}` };
  } catch (err) {
    return { error: err.message };
  }
}
