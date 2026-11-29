/**
 * Write tool — create or overwrite a file in the workspace.
 */

import { writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { statSync } from 'node:fs';

export async function write({ path: filePath, content }, workdir) {
  const fullPath = join(workdir, filePath);
  try {
    const dir = fullPath.split(join.sep).slice(0, -1).join(join.sep);
    if (dir && !existsSync(dir)) mkdirSync(dir, { recursive: true });
    writeFileSync(fullPath, content, 'utf8');
    const stat = statSync(fullPath);
    return { content: `Wrote ${content.length} bytes to ${filePath}`, size: stat.size };
  } catch (err) {
    return { error: err.message };
  }
}
