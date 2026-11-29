/**
 * Kustomize tools — Kubernetes native configuration management.
 */

import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { existsSync } from 'node:fs';
import { join } from 'node:path';

const execFileAsync = promisify(execFile);

export async function kustomize({ action = 'build', path = '.', output, enableHelm = false, enableAlpha = false, loadRestrictor = 'LoadRestrictionsRootOnly' }, workdir) {
  try {
    const targetPath = join(workdir, path);
    if (!existsSync(targetPath)) return { error: `Path not found: ${path}` };

    switch (action) {
      case 'build': {
        const args = ['build', targetPath];
        if (output) args.push('-o', output);
        if (enableHelm) args.push('--enable-helm');
        if (enableAlpha) args.push('--enable-alpha-plugins');
        args.push('--load-restrictor', loadRestrictor);
        return runKustomize(args);
      }

      case 'edit': {
        const subCmd = require('node:process').argv[3];
        if (!subCmd) return { error: 'Edit subcommand required (add, remove, set, fix)' };
        const args = ['edit', subCmd, ...require('node:process').argv.slice(4)];
        return runKustomize(args);
      }

      case 'create': {
        const args = ['create', 'resources', ...require('node:process').argv.slice(3)];
        return runKustomize(args);
      }

      case 'version': {
        return runKustomize(['version']);
      }

      default:
        return { error: `Unknown Kustomize action: ${action}` };
    }
  } catch (err) {
    return { error: err.message };
  }

  async function runKustomize(args) {
    const { execFile } = await import('node:child_process');
    const { promisify } = await import('node:util');
    const execFileAsync = promisify(execFile);
    const { stdout, stderr } = await execFileAsync('kustomize', args, {
      cwd: workdir,
      timeout: 120000,
      maxBuffer: 10_000_000,
      encoding: 'utf8',
    });
    return { content: [stdout, stderr].filter(Boolean).join('\n') };
  }
}