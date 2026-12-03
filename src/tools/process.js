/**
 * Process tool — list and manage processes.
 * Cross-platform: works on Windows, macOS, Linux.
 */

import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { platform } from 'node:os';

const execFileAsync = promisify(execFile);

export async function process({ action = 'list', pid, name }, workdir) {
  try {
    const os = platform();

    if (action === 'list') {
      if (os === 'win32') {
        const { stdout } = await execFileAsync('tasklist', [], { timeout: 120000, encoding: 'utf8' });
        return { content: stdout.slice(0, 20_000) };
      } else {
        const { stdout } = await execFileAsync('ps', ['aux'], { timeout: 120000, encoding: 'utf8' });
        return { content: stdout.slice(0, 20_000) };
      }
    }

    if (action === 'kill' && pid) {
      if (os === 'win32') {
        await execFileAsync('taskkill', ['/PID', String(pid), '/F'], { encoding: 'utf8' }, { timeout: 120000 });
      } else {
        await execFileAsync('kill', ['-TERM', String(pid)], { encoding: 'utf8' }, { timeout: 120000 });
      }
      return { content: `Process ${pid} terminated.` };
    }

    return { error: `Unknown action: ${action}. Use 'list' or 'kill'.` };
  } catch (err) {
    return { error: err.message };
  }
}
