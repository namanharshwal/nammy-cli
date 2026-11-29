/**
 * GCP CLI wrapper — comprehensive Google Cloud management.
 */

import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

export async function gcp({ action, service, ...opts }, workdir) {
  try {
    if (!service) return { error: 'GCP service required (e.g., compute, storage, run, gke, cloudfunctions, cloudbuild)' };

    const baseArgs = [service];
    if (action) baseArgs.push(action);

    const cliArgs = [...baseArgs];
    for (const [key, value] of Object.entries(opts)) {
      if (key === 'project') {
        cliArgs.push('--project', value);
      } else if (key === 'region') {
        cliArgs.push('--region', value);
      } else if (key === 'zone') {
        cliArgs.push('--zone', value);
      } else if (key === 'format') {
        cliArgs.push('--format', value);
      } else if (key === 'filter') {
        cliArgs.push('--filter', value);
      } else if (key === 'limit') {
        cliArgs.push('--limit', String(value));
      } else if (typeof value === 'boolean' && value) {
        cliArgs.push(`--${key}`);
      } else if (value !== undefined && value !== null && value !== '') {
        cliArgs.push(`--${key}`, String(value));
      }
    }

    const { stdout, stderr } = await execFileAsync('gcloud', cliArgs, {
      cwd: workdir,
      timeout: 120000,
      maxBuffer: 10_000_000,
      encoding: 'utf8',
    });

    return { content: [stdout, stderr].filter(Boolean).join('\n') };
  } catch (err) {
    return { error: err.message };
  }
}