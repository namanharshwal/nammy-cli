/**
 * Crossplane tools — cloud-native control planes.
 */

import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

export async function crossplane({ action = 'xrd', namespace = 'crossplane-system', ...opts }, workdir) {
  try {
    const baseArgs = ['--namespace', namespace];

    switch (action) {
      case 'install': {
        const args = ['install', ...process.argv.slice(3)];
        return runCrossplane(args);
      }

      case 'uninstall': {
        const args = ['uninstall', ...process.argv.slice(3)];
        return runCrossplane(args);
      }

      case 'xrd': {
        const subCmd = process.argv[3];
        if (!subCmd) return { error: 'XRD subcommand required (list, get, create, delete, patch)' };
        const args = ['xrd', subCmd, ...process.argv.slice(4)];
        return runCrossplane(args);
      }

      case 'xr': {
        const subCmd = process.argv[3];
        if (!subCmd) return { error: 'XR subcommand required (list, get, create, delete, patch)' };
        const args = ['xr', subCmd, ...process.argv.slice(4)];
        return runCrossplane(args);
      }

      case 'composition': {
        const subCmd = process.argv[3];
        if (!subCmd) return { error: 'Composition subcommand required (list, get, create, delete, patch)' };
        const args = ['composition', subCmd, ...process.argv.slice(4)];
        return runCrossplane(args);
      }

      case 'claim': {
        const subCmd = process.argv[3];
        if (!subCmd) return { error: 'Claim subcommand required (list, get, create, delete, patch)' };
        const args = ['claim', subCmd, ...process.argv.slice(4)];
        return runCrossplane(args);
      }

      case 'provider': {
        const subCmd = process.argv[3];
        if (!subCmd) return { error: 'Provider subcommand required (list, get, install, uninstall, configure)' };
        const args = ['provider', subCmd, ...process.argv.slice(4)];
        return runCrossplane(args);
      }

      case 'function': {
        const subCmd = process.argv[3];
        if (!subCmd) return { error: 'Function subcommand required (list, get, install, uninstall, run)' };
        const args = ['function', subCmd, ...process.argv.slice(4)];
        return runCrossplane(args);
      }

      case 'trace': {
        const name = process.argv[3];
        if (!name) return { error: 'Trace name required' };
        const args = ['trace', name];
        return runCrossplane(args);
      }

      case 'beta': {
        const subCmd = process.argv[3];
        if (!subCmd) return { error: 'Beta subcommand required' };
        const args = ['beta', subCmd, ...process.argv.slice(4)];
        return runCrossplane(args);
      }

      default:
        return { error: `Unknown Crossplane action: ${action}` };
    }
  } catch (err) {
    return { error: err.message };
  }

  async function runCrossplane(args) {
    const { stdout, stderr } = await execFileAsync('kubectl', ['crossplane', ...args], {
      timeout: 120000,
      maxBuffer: 10_000_000,
      encoding: 'utf8',
    });
    return { content: [stdout, stderr].filter(Boolean).join('\n') };
  }
}