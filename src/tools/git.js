/**
 * Git tool — run git commands in the workspace.
 */

import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

const GIT_SUBCOMMANDS = ['status', 'diff', 'log', 'branch', 'commit', 'push', 'pull', 'add', 'checkout', 'init', 'clone', 'remote', 'stash', 'merge', 'rebase'];

export async function git({ command, args = '' }, workdir) {
  try {
    if (!GIT_SUBCOMMANDS.includes(command)) {
      return { error: `Unknown git command: ${command}. Supported: ${GIT_SUBCOMMANDS.join(', ')}` };
    }

    const shell = process.platform === 'win32' ? 'cmd.exe' : '/bin/sh';
    const shellArgs = process.platform === 'win32' ? ['/c', `git ${command} ${args}`] : ['-c', `git ${command} ${args}`];

    const { stdout, stderr } = await execFileAsync(shell, shellArgs, {
      cwd: workdir,
      timeout: 60000,
      maxBuffer: 10_000_000,
      encoding: 'utf8',
    });

    const output = [stdout, stderr].filter(Boolean).join('\n');
    return { content: output || '(no output)' };
  } catch (err) {
    return { error: err.message };
  }
}
