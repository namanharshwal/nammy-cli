/**
 * Write tool — create or overwrite a file of any type in the workspace.
 */

import { writeFileSync, mkdirSync, existsSync, statSync } from 'node:fs';
import { dirname, isAbsolute, join } from 'node:path';

export async function write({ path: filePath, content = '' }, workdir) {
  const fullPath = isAbsolute(filePath) ? filePath : join(workdir, filePath);
  try {
    const dir = dirname(fullPath);
    if (dir && !existsSync(dir)) mkdirSync(dir, { recursive: true });
    writeFileSync(fullPath, content, 'utf8');
    const bytes = Buffer.byteLength(content, 'utf8');
    const stat = statSync(fullPath);
    return { content: `Wrote ${bytes} bytes to ${filePath}`, size: stat.size, bytes };
  } catch (err) {
    return { error: err.message };
  }
}
