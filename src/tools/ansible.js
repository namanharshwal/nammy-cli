/**
 * Ansible tools — configuration management and automation.
 */

import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { existsSync } from 'node:fs';
import { join } from 'node:path';

const execFileAsync = promisify(execFile);

export async function ansible({ action = 'playbook', playbook, inventory, limit, tags, skipTags, extraVars, check = false, diff = false, verbose = 0 }, workdir) {
  try {
    switch (action) {
      case 'playbook': {
        if (!playbook) return { error: 'Playbook path required' };
        const playbookPath = join(workdir, playbook);
        const args = ['-i', inventory || 'localhost,', playbookPath];
        if (limit) args.push('--limit', limit);
        if (tags) args.push('--tags', tags);
        if (skipTags) args.push('--skip-tags', skipTags);
        if (extraVars) args.push('-e', extraVars);
        if (check) args.push('--check');
        if (diff) args.push('--diff');
        if (verbose) args.push(...Array(verbose).fill('-v'));

        const { stdout, stderr } = await execFileAsync('ansible-playbook', args, {
          cwd: workdir,
          timeout: 600000,
          maxBuffer: 10_000_000,
          encoding: 'utf8',
        });
        return { content: [stdout, stderr].filter(Boolean).join('\n') };
      }

      case 'ad-hoc': {
        if (!inventory) return { error: 'Inventory required for ad-hoc' };
        const args = ['-i', inventory, 'all', '-m', 'ping'];
        if (limit) args.push('--limit', limit);
        if (extraVars) args.push('-e', extraVars);

        const { stdout, stderr } = await execFileAsync('ansible', args, {
          cwd: workdir,
          timeout: 60000,
          maxBuffer: 10_000_000,
          encoding: 'utf8',
        });
        return { content: [stdout, stderr].filter(Boolean).join('\n') };
      }

      case 'galaxy': {
        const [subCmd, ...args] = require('node:process').argv.slice(3);
        const { stdout, stderr } = await execFileAsync('ansible-galaxy', [subCmd, ...args], {
          cwd: workdir,
          timeout: 120000,
          maxBuffer: 10_000_000,
          encoding: 'utf8',
        });
        return { content: [stdout, stderr].filter(Boolean).join('\n') };
      }

      case 'vault': {
        const [subCmd, ...args] = require('node:process').argv.slice(3);
        const { stdout, stderr } = await execFileAsync('ansible-vault', [subCmd, ...args], {
          cwd: workdir,
          timeout: 60000,
          maxBuffer: 10_000_000,
          encoding: 'utf8',
        });
        return { content: [stdout, stderr].filter(Boolean).join('\n') };
      }

      case 'lint': {
        if (!playbook) return { error: 'Playbook path required for lint' };
        const { stdout, stderr } = await execFileAsync('ansible-lint', [playbook], {
          cwd: workdir,
          timeout: 120000,
          maxBuffer: 10_000_000,
          encoding: 'utf8',
        });
        return { content: [stdout, stderr].filter(Boolean).join('\n') };
      }

      default:
        return { error: `Unknown Ansible action: ${action}` };
    }
  } catch (err) {
    return { error: err.message };
  }
}