/**
 * Scaleway CLI wrapper (scw).
 */

import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

export async function scw({ action, resource, ...opts }, workdir) {
  try {
    if (!resource) return { error: 'Scaleway resource required (e.g., instance, volume, lb, k8s, registry, rdb, cache, object, vpc, private-network, ip, ssh-key, organization, project, secret, iam)' };

    const baseArgs = [resource];
    if (action) baseArgs.push(action);

    const cliArgs = [...baseArgs];
    for (const [key, value] of Object.entries(opts)) {
      if (key === 'output') cliArgs.push('--output', value);
      else if (key === 'region') cliArgs.push('--region', value);
      else if (key === 'zone') cliArgs.push('--zone', value);
      else if (key === 'project-id') cliArgs.push('--project-id', value);
      else if (typeof value === 'boolean' && value) cliArgs.push(`--${key}`);
      else if (value !== undefined && value !== null && value !== '') cliArgs.push(`--${key}`, String(value));
    }

    const { stdout, stderr } = await execFileAsync('scw', cliArgs, {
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