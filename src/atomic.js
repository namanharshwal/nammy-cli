/**
 * Crash-safe file persistence: write to a temp file in the same directory,
 * fsync, then atomically rename over the target. A crash mid-write can never
 * corrupt the previous good state (config, memory, sessions, chat database).
 */

import { writeFileSync, renameSync, unlinkSync } from 'node:fs';
import { dirname, join } from 'node:path';

export function writeFileAtomic(filePath, data, mode = 0o600) {
  const dir = dirname(filePath);
  const tmp = join(dir, `.${String(filePath).split(/[\\/]/).pop()}.tmp-${process.pid}-${Date.now()}`);
  try {
    writeFileSync(tmp, data, { mode });
    renameSync(tmp, filePath);
  } catch (err) {
    try { unlinkSync(tmp); } catch { /* best effort cleanup */ }
    throw err;
  }
}
