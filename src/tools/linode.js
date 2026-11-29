/**
 * Linode CLI wrapper.
 */

import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

export async function linode({ action, resource, ...opts }, workdir) {
  try {
    if (!resource) return { error: 'Linode resource required (e.g., linode, volume, nodebalancer, domain, stackscript, image, lke, object-storage, profile, sshkey, vpc, firewall)' };

    const baseArgs = [resource];
    if (action) baseArgs.push(action);

    const cliArgs = [...baseArgs];
    for (const [key, value] of Object.entries(opts)) {
      if (key === 'output') cliArgs.push('--format', value);
      else if (key === 'delimiter') cliArgs.push('--delimiter', value);
      else if (key === 'no-header') cliArgs.push('--no-header');
      else if (typeof value === 'boolean' && value) cliArgs.push(`--${key}`);
      else if (value !== undefined && value !== null && value !== '') cliArgs.push(`--${key}`, String(value));
    }

    const { stdout, stderr } = await execFileAsync('linode-cli', cliArgs, {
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