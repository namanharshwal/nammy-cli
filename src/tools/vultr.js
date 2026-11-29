/**
 * Vultr CLI wrapper.
 */

import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

export async function vultr({ action, resource, ...opts }, workdir) {
  try {
    if (!resource) return { error: 'Vultr resource required (e.g., instance, block-storage, load-balancer, dns, firewall, iso, iso, network, object-storage, snapshot, ssh-key, startup-script, vpc, reserved-ip, bare-metal, kubernetes, managed-database, managed-kafka, managed-redis, managed-opensearch, bare-metal, dedicated-cloud)' };

    const baseArgs = [resource];
    if (action) baseArgs.push(action);

    const cliArgs = [...baseArgs];
    for (const [key, value] of Object.entries(opts)) {
      if (key === 'output') cliArgs.push('--output', value);
      else if (typeof value === 'boolean' && value) cliArgs.push(`--${key}`);
      else if (value !== undefined && value !== null && value !== '') cliArgs.push(`--${key}`, String(value));
    }

    const { stdout, stderr } = await execFileAsync('vultr-cli', cliArgs, {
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