/**
 * Terraform tools — infrastructure as code management.
 */

import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { existsSync } from 'node:fs';
import { join } from 'node:path';

const execFileAsync = promisify(execFile);

export async function terraform({ action = 'init', target = '.', varFile, varArgs, lock = true }, workdir) {
  try {
    const targetPath = join(workdir, target);
    if (!existsSync(targetPath)) return { error: `Path not found: ${target}` };

    const tfArgs = [action];
    if (!lock) tfArgs.push('-lock=false');
    if (varFile) tfArgs.push('-var-file', varFile);
    if (varArgs) tfArgs.push(...varArgs.split(' ').filter(Boolean).flatMap(v => ['-var', v]));

    switch (action) {
      case 'init':
      case 'plan':
      case 'apply':
      case 'destroy':
      case 'validate':
      case 'fmt':
      case 'show':
      case 'output':
      case 'state':
      case 'import':
      case 'taint':
      case 'untaint':
      case 'refresh':
      case 'graph':
      case 'providers':
      case 'workspace':
        break;
      default:
        return { error: `Unknown Terraform action: ${action}` };
    }

    // Add -auto-approve for apply/destroy
    if ((action === 'apply' || action === 'destroy') && !tfArgs.includes('-auto-approve')) {
      tfArgs.push('-auto-approve');
    }

    const { stdout, stderr } = await execFileAsync('terraform', tfArgs, {
      cwd: targetPath,
      timeout: 600000,
      maxBuffer: 10_000_000,
      encoding: 'utf8',
    });

    return { content: [stdout, stderr].filter(Boolean).join('\n') };
  } catch (err) {
    return { error: err.message };
  }
}