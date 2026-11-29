/**
 * Bash tool — run shell commands with timeout and safety guards.
 */

import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

const DESTRUCTIVE_PATTERNS = [
  /rm\s+-rf/i,
  /rm\s+--recursive/i,
  /mkfs/i,
  /fdisk/i,
  /dd\s+if=/i,
  />:?\s*\/dev\/(null|zero|tcp|udp)/i,
  /format\s+[a-z]:/i,
  /del\s+\/f\s+\/q/i,
];

export async function bash({ command, timeout = 30000, description = '' }, workdir) {
  try {
    for (const pat of DESTRUCTIVE_PATTERNS) {
      if (pat.test(command)) {
        return {
          error: `Blocked potentially destructive command: ${command.slice(0, 80)}...`,
          blocked: true,
        };
      }
    }

    const shell = process.platform === 'win32' ? 'cmd.exe' : '/bin/sh';
    const shellArgs = process.platform === 'win32' ? ['/c', command] : ['-c', command];

    const { stdout, stderr } = await execFileAsync(shell, shellArgs, {
      cwd: workdir,
      timeout,
      maxBuffer: 10_000_000,
      encoding: 'utf8',
    });

    const output = [stdout, stderr].filter(Boolean).join('\n');
    return { content: output || '(no output)' };
  } catch (err) {
    return { error: err.message };
  }
}
