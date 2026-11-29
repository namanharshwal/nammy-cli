/**
 * DigitalOcean CLI wrapper.
 */

import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

export async function doctl({ action, resource, ...opts }, workdir) {
  try {
    if (!resource) return { error: 'DigitalOcean resource required (e.g., droplet, kubernetes, registry, database, domain, volume, load-balancer, firewall, vpc, project, apps)' };

    const baseArgs = [resource];
    if (action) baseArgs.push(action);

    const cliArgs = [...baseArgs];
    for (const [key, value] of Object.entries(opts)) {
      if (key === 'output') cliArgs.push('--output', value);
      else if (key === 'format') cliArgs.push('--format', value);
      else if (key === 'no-header') cliArgs.push('--no-header');
      else if (typeof value === 'boolean' && value) cliArgs.push(`--${key}`);
      else if (value !== undefined && value !== null && value !== '') cliArgs.push(`--${key}`, String(value));
    }

    const { stdout, stderr } = await execFileAsync('doctl', cliArgs, {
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