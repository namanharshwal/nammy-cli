/**
 * Deploy tool — deploy projects to various targets.
 * Supports: vercel, netlify, heroku, firebase, aws, docker, gh-pages
 */

import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { existsSync } from 'node:fs';
import { join } from 'node:path';

const execFileAsync = promisify(execFile);

export async function deploy({ target = 'docker', ...opts }, workdir) {
  try {
    switch (target) {
      case 'vercel': return runCmd('npx', ['vercel', '--prod'], workdir);
      case 'netlify': return runCmd('npx', ['netlify', 'deploy', '--prod'], workdir);
      case 'heroku': return runCmd('git', ['push', 'heroku', 'main'], workdir);
      case 'firebase': return runCmd('npx', ['firebase', 'deploy'], workdir);
      case 'aws': return runAwsDeploy(workdir, opts);
      case 'docker': return runDockerDeploy(workdir, opts);
      case 'gh-pages': return runCmd('npx', ['gh-pages', '-d', 'dist'], workdir);
      default:
        return { error: `Unknown deploy target: ${target}. Supported: vercel, netlify, heroku, firebase, aws, docker, gh-pages` };
    }
  } catch (err) {
    return { error: err.message };
  }
}

async function runAwsDeploy(workdir, opts) {
  const { execFile } = await import('node:child_process');
  const { promisify } = await import('node:util');
  const execFileAsync = promisify(execFile);
  try {
    const { stdout, stderr } = await execFileAsync('aws', ['deploy', ...(opts.args || [])], {
      cwd: workdir,
      timeout: 300000,
      maxBuffer: 10_000_000,
      encoding: 'utf8',
    });
    return { content: [stdout, stderr].filter(Boolean).join('\n') || 'Deployed to AWS.' };
  } catch (err) {
    return { error: err.message };
  }
}

async function runDockerDeploy(workdir, opts) {
  const { execFile } = await import('node:child_process');
  const { promisify } = await import('node:util');
  const execFileAsync = promisify(execFile);
  try {
    const { stdout, stderr } = await execFileAsync('docker', ['compose', 'up', '-d'], {
      cwd: workdir,
      timeout: 300000,
      maxBuffer: 10_000_000,
      encoding: 'utf8',
    });
    return { content: [stdout, stderr].filter(Boolean).join('\n') || 'Deployed with Docker.' };
  } catch (err) {
    return { error: err.message };
  }
}

async function runCmd(cmd, args, workdir) {
  const { execFile } = await import('node:child_process');
  const { promisify } = await import('node:util');
  const execFileAsync = promisify(execFile);
  const shell = process.platform === 'win32' ? 'cmd.exe' : '/bin/sh';
  const shellArgs = process.platform === 'win32' ? ['/c', `${cmd} ${args.join(' ')}`] : ['-c', `${cmd} ${args.join(' ')}`];
  try {
    const { stdout, stderr } = await execFileAsync(shell, shellArgs, {
      cwd: workdir,
      timeout: 300000,
      maxBuffer: 10_000_000,
      encoding: 'utf8',
    });
    return { content: [stdout, stderr].filter(Boolean).join('\n') || 'Deployed.' };
  } catch (err) {
    return { error: err.message };
  }
}
