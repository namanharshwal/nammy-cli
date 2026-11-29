/**
 * AWS CLI wrapper — comprehensive AWS management.
 */

import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

export async function aws({ action, service, ...opts }, workdir) {
  try {
    if (!service) return { error: 'AWS service required (e.g., ec2, s3, lambda, rds, eks, cloudformation)' };

    const baseArgs = [service];
    if (action) baseArgs.push(action);

    // Parse remaining opts as AWS CLI flags
    const cliArgs = [...baseArgs];
    for (const [key, value] of Object.entries(opts)) {
      if (key === 'profile') {
        cliArgs.push('--profile', value);
      } else if (key === 'region') {
        cliArgs.push('--region', value);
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

    const { stdout, stderr } = await execFileAsync('aws', cliArgs, {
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