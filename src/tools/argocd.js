/**
 * ArgoCD tools — GitOps continuous delivery.
 */

import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

export async function argocd({ action = 'app', server, authToken, namespace = 'argocd', ...opts }, workdir) {
  try {
    const baseArgs = ['--server', server || 'localhost:8080'];
    if (authToken) baseArgs.push('--auth-token', authToken);
    if (namespace) baseArgs.push('--namespace', namespace);

    switch (action) {
      case 'login': {
        if (!server) return { error: 'Server required for login' };
        const { stdout } = await execFileAsync('argocd', ['login', server, '--auth-token', authToken || ''], { encoding: 'utf8' });
        return { content: stdout };
      }

      case 'app': {
        const subCmd = require('node:process').argv[3];
        if (!subCmd) return { error: 'App subcommand required (get, create, delete, sync, history, rollback, set, unset, wait)' };
        const args = ['app', subCmd, ...require('node:process').argv.slice(4)];
        return runArgocd(args);
      }

      case 'project': {
        const subCmd = require('node:process').argv[3];
        if (!subCmd) return { error: 'Project subcommand required (create, delete, get, list, add, remove)' };
        const args = ['proj', subCmd, ...require('node:process').argv.slice(4)];
        return runArgocd(args);
      }

      case 'cluster': {
        const subCmd = require('node:process').argv[3];
        if (!subCmd) return { error: 'Cluster subcommand required (add, remove, list, get)' };
        const args = ['cluster', subCmd, ...require('node:process').argv.slice(4)];
        return runArgocd(args);
      }

      case 'repo': {
        const subCmd = require('node:process').argv[3];
        if (!subCmd) return { error: 'Repo subcommand required (add, remove, list, get, creds)' };
        const args = ['repo', subCmd, ...require('node:process').argv.slice(4)];
        return runArgocd(args);
      }

      case 'cert': {
        const subCmd = require('node:process').argv[3];
        if (!subCmd) return { error: 'Cert subcommand required (add, remove, list)' };
        const args = ['cert', subCmd, ...require('node:process').argv.slice(4)];
        return runArgocd(args);
      }

      case 'account': {
        const subCmd = require('node:process').argv[3];
        if (!subCmd) return { error: 'Account subcommand required (create, delete, get, list, update)' };
        const args = ['account', subCmd, ...require('node:process').argv.slice(4)];
        return runArgocd(args);
      }

      case 'gpg': {
        const subCmd = require('node:process').argv[3];
        if (!subCmd) return { error: 'GPG subcommand required (add, remove, list)' };
        const args = ['gpg', subCmd, ...require('node:process').argv.slice(4)];
        return runArgocd(args);
      }

      case 'ssh': {
        const subCmd = require('node:process').argv[3];
        if (!subCmd) return { error: 'SSH subcommand required (add, remove, list)' };
        const args = ['ssh', subCmd, ...require('node:process').argv.slice(4)];
        return runArgocd(args);
      }

      default:
        return { error: `Unknown ArgoCD action: ${action}` };
    }
  } catch (err) {
    return { error: err.message };
  }

  async function runArgocd(args) {
    const { stdout, stderr } = await execFileAsync('argocd', args, {
      timeout: 120000,
      maxBuffer: 10_000_000,
      encoding: 'utf8',
    });
    return { content: [stdout, stderr].filter(Boolean).join('\n') };
  }
}