/**
 * Hetzner CLI wrapper (hcloud).
 */

import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

export async function hcloud({ action, resource, ...opts }, workdir) {
  try {
    if (!resource) return { error: 'Hetzner resource required (e.g., server, network, volume, load-balancer, floating-ip, firewall, ssh-key, image, location, datacenter, iso, server-type, placement-group, placement-group, primary-ip)' };

    const baseArgs = [resource];
    if (action) baseArgs.push(action);

    const cliArgs = [...baseArgs];
    for (const [key, value] of Object.entries(opts)) {
      if (key === 'output') cliArgs.push('--output', value);
      else if (key === 'selector') cliArgs.push('--selector', value);
      else if (typeof value === 'boolean' && value) cliArgs.push(`--${key}`);
      else if (value !== undefined && value !== null && value !== '') cliArgs.push(`--${key}`, String(value));
    }

    const { stdout, stderr } = await execFileAsync('hcloud', cliArgs, {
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