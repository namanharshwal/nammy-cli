/**
 * Flux tools — GitOps continuous delivery (CNCF graduated).
 */

import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

export async function flux({ action = 'get', namespace = 'flux-system', ...opts }, workdir) {
  try {
    const baseArgs = ['--namespace', namespace];

    switch (action) {
      case 'install': {
        const args = ['install', ...baseArgs];
        if (require('node:process').argv.includes('--components')) {
          const idx = require('node:process').argv.indexOf('--components');
          if (require('node:process').argv[idx + 1]) {
            args.push('--components', require('node:process').argv[idx + 1]);
          }
        }
        return runFlux(args);
      }

      case 'uninstall': {
        const args = ['uninstall', ...baseArgs];
        return runFlux(args);
      }

      case 'bootstrap': {
        const provider = require('node:process').argv[3];
        if (!provider) return { error: 'Bootstrap provider required (github, gitlab, bitbucket, gitea)' };
        const args = ['bootstrap', provider, ...baseArgs, ...require('node:process').argv.slice(4)];
        return runFlux(args);
      }

      case 'get': {
        const resource = require('node:process').argv[3];
        if (!resource) return { error: 'Resource type required (kustomizations, helmreleases, sources, receivers, alerts, providers, tenants)' };
        const args = ['get', resource, ...baseArgs];
        if (require('node:process').argv.includes('--watch')) args.push('--watch');
        return runFlux(args);
      }

      case 'suspend': {
        const resource = require('node:process').argv[3];
        const name = require('node:process').argv[4];
        if (!resource || !name) return { error: 'Resource type and name required' };
        const args = ['suspend', resource, name, ...baseArgs];
        return runFlux(args);
      }

      case 'resume': {
        const resource = require('node:process').argv[3];
        const name = require('node:process').argv[4];
        if (!resource || !name) return { error: 'Resource type and name required' };
        const args = ['resume', resource, name, ...baseArgs];
        return runFlux(args);
      }

      case 'reconcile': {
        const resource = require('node:process').argv[3];
        const name = require('node:process').argv[4];
        if (!resource || !name) return { error: 'Resource type and name required' };
        const args = ['reconcile', resource, name, ...baseArgs];
        return runFlux(args);
      }

      case 'delete': {
        const resource = require('node:process').argv[3];
        const name = require('node:process').argv[4];
        if (!resource || !name) return { error: 'Resource type and name required' };
        const args = ['delete', resource, name, ...baseArgs];
        return runFlux(args);
      }

      case 'export': {
        const resource = require('node:process').argv[3];
        if (!resource) return { error: 'Resource type required' };
        const args = ['export', resource, ...baseArgs];
        return runFlux(args);
      }

      case 'check': {
        const args = ['check', '--pre', ...baseArgs];
        return runFlux(args);
      }

      case 'completion': {
        const shell = require('node:process').argv[3] || 'bash';
        const args = ['completion', shell];
        return runFlux(args);
      }

      default:
        return { error: `Unknown Flux action: ${action}` };
    }
  } catch (err) {
    return { error: err.message };
  }

  async function runFlux(args) {
    const { stdout, stderr } = await execFileAsync('flux', args, {
      timeout: 120000,
      maxBuffer: 10_000_000,
      encoding: 'utf8',
    });
    return { content: [stdout, stderr].filter(Boolean).join('\n') };
  }
}