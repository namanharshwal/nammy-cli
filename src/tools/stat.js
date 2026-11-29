/**
 * Stat tool — get file or directory metadata.
 */

import { statSync } from 'node:fs';
import { join } from 'node:path';

export async function stat({ path: filePath }, workdir) {
  const fullPath = join(workdir, filePath);
  try {
    const s = statSync(fullPath);
    return {
      content: `Path: ${filePath}\nType: ${s.isDirectory() ? 'directory' : 'file'}\nSize: ${s.size} bytes\nModified: ${s.mtime.toISOString()}\nCreated: ${s.birthtime?.toISOString() || 'N/A'}\nPermissions: ${(s.mode & 0o777).toString(8).padStart(4, '0')}`,
      isDirectory: s.isDirectory(),
      size: s.size,
      modified: s.mtime.toISOString(),
    };
  } catch (err) {
    return { error: err.message };
  }
}
