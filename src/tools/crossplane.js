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
        const args = ['install', ...require('node:process').argv.slice(3)];
        return runCrossplane(args);
      }

      case 'uninstall': {
        const args = ['uninstall', ...require('node:process').argv.slice(3)];
        return runCrossplane(args);
      }

      case 'xrd': {
        const subCmd = require('node:process').argv[3];
        if (!subCmd) return { error: 'XRD subcommand required (list, get, create, delete, patch)' };
        const args = ['xrd', subCmd, ...require('node:process').argv.slice(4)];
        return runCrossplane(args);
      }

      case 'xr': {
        const subCmd = require('node:process').argv[3];
        if (!subCmd) return { error: 'XR subcommand required (list, get, create, delete, patch)' };
        const args = ['xr', subCmd, ...require('node:process').argv.slice(4)];
        return runCrossplane(args);
      }

      case 'composition': {
        const subCmd = require('node:process').argv[3];
        if (!subCmd) return { error: 'Composition subcommand required (list, get, create, delete, patch)' };
        const args = ['composition', subCmd, ...require('node:process').argv.slice(4)];
        return runCrossplane(args);
      }

      case 'claim': {
        const subCmd = require('node:process').argv[3];
        if (!subCmd) return { error: 'Claim subcommand required (list, get, create, delete, patch)' };
        const args = ['claim', subCmd, ...require('node:process').argv.slice(4)];
        return runCrossplane(args);
      }

      case 'provider': {
        const subCmd = require('node:process').argv[3];
        if (!subCmd) return { error: 'Provider subcommand required (list, get, install, uninstall, configure)' };
        const args = ['provider', subCmd, ...require('node:process').argv.slice(4)];
        return runCrossplane(args);
      }

      case 'function': {
        const subCmd = require('node:process').argv[3];
        if (!subCmd) return { error: 'Function subcommand required (list, get, install, uninstall, run)' };
        const args = ['function', subCmd, ...require('node:process').argv.slice(4)];
        return runCrossplane(args);
      }

      case 'trace': {
        const name = require('node:process').argv[3];
        if (!name) return { error: 'Trace name required' };
        const args = ['trace', name];
        return runCrossplane(args);
      }

      case 'beta': {
        const subCmd = require('node:process').argv[3];
        if (!subCmd) return { error: 'Beta subcommand required' };
        const args = ['beta', subCmd, ...require('node:process').argv.slice(4)];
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