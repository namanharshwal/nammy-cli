/**
 * Docker tool — manage containers and images.
 * Cross-platform: works wherever Docker is installed.
 */

import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

export async function docker({ action = 'ps', target, args = '' }, workdir) {
  try {
    const validActions = ['ps', 'images', 'build', 'run', 'stop', 'start', 'rm', 'rmi', 'pull', 'push', 'logs', 'exec', 'ps -a', 'version', 'info'];
    if (!validActions.includes(action)) {
      return { error: `Unknown docker action: ${action}. Supported: ${validActions.join(', ')}` };
    }

    let cmd = `docker ${action}`;
    if (target) cmd += ` ${target}`;
    if (args) cmd += ` ${args}`;

    const shell = process.platform === 'win32' ? 'cmd.exe' : '/bin/sh';
    const shellArgs = process.platform === 'win32' ? ['/c', cmd] : ['-c', cmd];

    const { stdout, stderr } = await execFileAsync(shell, shellArgs, {
      cwd: workdir,
      timeout: 120000,
      maxBuffer: 10_000_000,
      encoding: 'utf8',
    });

    const output = [stdout, stderr].filter(Boolean).join('\n');
    return { content: output || '(no output)' };
  } catch (err) {
    return { error: err.message };
  }
}
