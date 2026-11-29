/**
 * Wait tool — wait for a condition, file, port, or time.
 */

import { existsSync } from 'node:fs';
import { join } from 'node:path';

export async function wait({ for: waitFor, path: filePath, port, seconds, timeout = 60 }, workdir) {
  try {
    const start = Date.now();
    const maxWait = timeout * 1000;

    if (seconds) {
      await new Promise(r => setTimeout(r, seconds * 1000));
      return { content: `Waited ${seconds} seconds.` };
    }

    if (filePath) {
      const fullPath = join(workdir, filePath);
      while (!existsSync(fullPath)) {
        if (Date.now() - start > maxWait) {
          return { error: `Timeout waiting for file: ${filePath}` };
        }
        await new Promise(r => setTimeout(r, 500));
      }
      return { content: `File appeared: ${filePath}` };
    }

    if (port) {
      while (Date.now() - start < maxWait) {
        try {
          const res = await fetch(`http://localhost:${port}`, { method: 'HEAD', signal: AbortSignal.timeout(2000) });
          return { content: `Port ${port} is open (status ${res.status}).` };
        } catch {
          await new Promise(r => setTimeout(r, 1000));
        }
      }
      return { error: `Timeout waiting for port: ${port}` };
    }

    return { error: 'Specify what to wait for: --for file|port|time' };
  } catch (err) {
    return { error: err.message };
  }
}
