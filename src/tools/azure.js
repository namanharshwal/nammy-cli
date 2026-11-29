/**
 * Azure CLI wrapper — comprehensive Azure management.
 */

import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

export async function azure({ action, resource, ...opts }, workdir) {
  try {
    if (!resource) return { error: 'Azure resource type required (e.g., vm, storage, webapp, aks, acr, function)' };

    const baseArgs = [resource];
    if (action) baseArgs.push(action);

    const cliArgs = [...baseArgs];
    for (const [key, value] of Object.entries(opts)) {
      if (key === 'resource-group' || key === 'rg') {
        cliArgs.push('--resource-group', value);
      } else if (key === 'name' || key === 'n') {
        cliArgs.push('--name', value);
      } else if (key === 'location' || key === 'l') {
        cliArgs.push('--location', value);
      } else if (key === 'subscription') {
        cliArgs.push('--subscription', value);
      } else if (key === 'output') {
        cliArgs.push('--output', value);
      } else if (key === 'query') {
        cliArgs.push('--query', value);
      } else if (typeof value === 'boolean' && value) {
        cliArgs.push(`--${key}`);
      } else if (value !== undefined && value !== null && value !== '') {
        cliArgs.push(`--${key}`, String(value));
      }
    }

    const { stdout, stderr } = await execFileAsync('az', cliArgs, {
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