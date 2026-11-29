/**
 * Helm tools — Kubernetes package manager.
 */

import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { existsSync } from 'node:fs';
import { join } from 'node:path';

const execFileAsync = promisify(execFile);

export async function helm({ action = 'list', release, chart, namespace = 'default', repo, version, values, setArgs, dryRun = false }, workdir) {
  try {
    switch (action) {
      case 'install': {
        if (!release || !chart) return { error: 'Release name and chart required for install' };
        const args = ['install', release, chart, '--namespace', namespace, '--create-namespace'];
        if (version) args.push('--version', version);
        if (values) args.push('-f', values);
        if (setArgs) args.push(...setArgs.split(' ').filter(Boolean).flatMap(v => ['--set', v]));
        if (dryRun) args.push('--dry-run', '--debug');
        return runHelm(args);
      }

      case 'upgrade': {
        if (!release || !chart) return { error: 'Release name and chart required for upgrade' };
        const args = ['upgrade', release, chart, '--namespace', namespace];
        if (version) args.push('--version', version);
        if (values) args.push('-f', values);
        if (setArgs) args.push(...setArgs.split(' ').filter(Boolean).flatMap(v => ['--set', v]));
        if (dryRun) args.push('--dry-run', '--debug');
        return runHelm(args);
      }

      case 'uninstall': {
        if (!release) return { error: 'Release name required for uninstall' };
        const args = ['uninstall', release, '--namespace', namespace];
        return runHelm(args);
      }

      case 'list': {
        const args = ['list', '--namespace', namespace];
        if (require('node:process').argv.includes('--all-namespaces')) args.push('-A');
        return runHelm(args);
      }

      case 'status': {
        if (!release) return { error: 'Release name required for status' };
        const args = ['status', release, '--namespace', namespace];
        return runHelm(args);
      }

      case 'history': {
        if (!release) return { error: 'Release name required for history' };
        const args = ['history', release, '--namespace', namespace];
        return runHelm(args);
      }

      case 'rollback': {
        if (!release) return { error: 'Release name required for rollback' };
        const revision = require('node:process').argv[4];
        const args = ['rollback', release, revision, '--namespace', namespace];
        return runHelm(args);
      }

      case 'template': {
        if (!release || !chart) return { error: 'Release name and chart required for template' };
        const args = ['template', release, chart, '--namespace', namespace];
        if (values) args.push('-f', values);
        if (setArgs) args.push(...setArgs.split(' ').filter(Boolean).flatMap(v => ['--set', v]));
        return runHelm(args);
      }

      case 'pull': {
        if (!chart) return { error: 'Chart name required for pull' };
        const args = ['pull', chart];
        if (version) args.push('--version', version);
        if (require('node:process').argv.includes('--untar')) args.push('--untar');
        return runHelm(args);
      }

      case 'repo': {
        const subCmd = require('node:process').argv[3];
        if (!subCmd) return { error: 'Repo subcommand required (add, update, remove, list)' };
        const args = ['repo', subCmd];
        if (subCmd === 'add' && repo && chart) args.push(chart, repo);
        if (subCmd === 'remove' && repo) args.push(repo);
        return runHelm(args);
      }

      case 'dependency': {
        const subCmd = require('node:process').argv[3] || 'build';
        const args = ['dependency', subCmd];
        if (subCmd === 'build' && require('node:process').argv.includes('--skip-refresh')) args.push('--skip-refresh');
        return runHelm(args);
      }

      case 'package': {
        if (!chart) return { error: 'Chart path required for package' };
        const args = ['package', chart];
        if (version) args.push('--version', version);
        return runHelm(args);
      }

      default:
        return { error: `Unknown Helm action: ${action}` };
    }
  } catch (err) {
    return { error: err.message };
  }

  async function runHelm(args) {
    const { execFile } = await import('node:child_process');
    const { promisify } = await import('node:util');
    const execFileAsync = promisify(execFile);
    const { stdout, stderr } = await execFileAsync('helm', args, {
      cwd: workdir,
      timeout: 300000,
      maxBuffer: 10_000_000,
      encoding: 'utf8',
    });
    return { content: [stdout, stderr].filter(Boolean).join('\n') };
  }
}