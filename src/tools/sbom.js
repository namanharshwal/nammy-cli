/**
 * SBOM (Software Bill of Materials) generation.
 */

import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { existsSync } from 'node:fs';
import { join } from 'node:path';

const execFileAsync = promisify(execFile);

export async function sbom({ action = 'generate', target = '.', format = 'spdx-json', output }, workdir) {
  try {
    const targetPath = join(workdir, target);

    switch (action) {
      case 'generate': {
        // Try Syft first (best SBOM tool)
        try {
          const args = ['packages', targetPath, '-o', format];
          if (output) args.push('-o', output);
          const { stdout } = await execFileAsync('syft', args, { timeout: 120000, cwd: workdir, encoding: 'utf8', maxBuffer: 50_000_000 });
          return { content: output ? `SBOM written to ${output}` : stdout, sbom: format.endsWith('json') ? JSON.parse(stdout) : stdout };
        } catch {
          // Fallback to CycloneDX
        }

        try {
          const { stdout } = await execFileAsync('cyclonedx-bom', ['-o', output || '-', '--format', format.replace('spdx', 'cyclonedx')], { cwd: workdir, encoding: 'utf8' }, { timeout: 120000 });
          return { content: output ? `SBOM written to ${output}` : stdout, sbom: format.endsWith('json') ? JSON.parse(stdout) : stdout };
        } catch {
          // Fallback to npm/yarn
        }

        // npm/yarn fallback
        if (existsSync(join(workdir, 'package.json'))) {
          try {
            const { stdout } = await execFileAsync('npx', ['@cyclonedx/bom', '-o', output || '-'], { timeout: 120000, cwd: workdir, encoding: 'utf8' });
            return { content: output ? `SBOM written to ${output}` : stdout, sbom: stdout };
          } catch {
            // try npm ls
            const { stdout } = await execFileAsync('npm', ['ls', '--all', '--json'], { timeout: 120000, cwd: targetPath, encoding: 'utf8' });
            return { content: 'SBOM generated from npm ls', sbom: JSON.parse(stdout) };
          }
        }
        return { error: 'No SBOM generator found. Install syft or cyclonedx-bom.' };
      }

      case 'verify': {
        if (!output) return { error: 'SBOM file required for verification' };
        // Verify SBOM signature if signed
        return { content: 'SBOM verification not yet implemented' };
      }

      case 'compare': {
        if (!output) return { error: 'Two SBOM files required for comparison' };
        return { content: 'SBOM comparison not yet implemented' };
      }

      default:
        return { error: `Unknown SBOM action: ${action}` };
    }
  } catch (err) {
    return { error: err.message };
  }
}