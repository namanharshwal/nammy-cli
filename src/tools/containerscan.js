/**
 * Container scanning — scan container images for vulnerabilities.
 */

import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { existsSync } from 'node:fs';
import { join } from 'node:path';

const execFileAsync = promisify(execFile);

export async function containerscan({ action = 'scan', image, registry, format = 'json', severity = 'medium', output }, workdir) {
  try {
    switch (action) {
      case 'scan': {
        if (!image) return { error: 'Image name required (e.g., nginx:latest or localhost:5000/myapp:v1)' };

        // Try Trivy first (best container scanner)
        try {
          const args = ['image', '--format', format];
          if (severity) args.push('--severity', severity);
          if (output) args.push('--output', output);
          args.push(image);

          const { stdout } = await execFileAsync('trivy', args, { timeout: 120000, cwd: workdir, encoding: 'utf8', maxBuffer: 50_000_000 });
          return { content: output ? `Scan results written to ${output}` : stdout, scan: format.endsWith('json') ? JSON.parse(stdout) : stdout };
        } catch (err) {
          // Try Grype
        }

        // Try Grype
        try {
          const { stdout } = await execFileAsync('grype', [image, '-o', format], { timeout: 120000, cwd: workdir, encoding: 'utf8' });
          return { content: stdout, scan: format.endsWith('json') ? JSON.parse(stdout) : stdout };
        } catch {
          // Try Docker Scout
        }

        // Try Docker Scout
        try {
          const { stdout } = await execFileAsync('docker', ['scout', 'cves', image, '--format', format], { timeout: 120000, cwd: workdir, encoding: 'utf8' });
          return { content: stdout, scan: format.endsWith('json') ? JSON.parse(stdout) : stdout };
        } catch {
          // Try Snyk
        }

        // Try Snyk
        try {
          const { stdout } = await execFileAsync('snyk', ['container', 'test', image, '--json'], { timeout: 120000, cwd: workdir, encoding: 'utf8' });
          return { content: stdout, scan: JSON.parse(stdout) };
        } catch {
          return { error: 'No container scanner found. Install trivy, grype, docker-scout, or snyk.' };
        }
      }

      case 'list-images': {
        const { stdout } = await execFileAsync('docker', ['images', '--format', '{{.Repository}}:{{.Tag}}'], { timeout: 120000, encoding: 'utf8' });
        return { content: stdout, images: stdout.split('\n').filter(Boolean) };
      }

      case 'inspect': {
        if (!image) return { error: 'Image name required' };
        const { stdout } = await execFileAsync('docker', ['inspect', image], { timeout: 120000, encoding: 'utf8' });
        return { content: stdout, image: JSON.parse(stdout) };
      }

      case 'history': {
        if (!image) return { error: 'Image name required' };
        const { stdout } = await execFileAsync('docker', ['history', '--no-trunc', image], { timeout: 120000, encoding: 'utf8' });
        return { content: stdout };
      }

      case 'pull': {
        if (!image) return { error: 'Image name required' };
        const { stdout, stderr } = await execFileAsync('docker', ['pull', image], { timeout: 300000, maxBuffer: 10_000_000, encoding: 'utf8' });
        return { content: [stdout, stderr].filter(Boolean).join('\n') };
      }

      case 'push': {
        if (!image) return { error: 'Image name required' };
        const { stdout, stderr } = await execFileAsync('docker', ['push', image], { timeout: 300000, maxBuffer: 10_000_000, encoding: 'utf8' });
        return { content: [stdout, stderr].filter(Boolean).join('\n') };
      }

      case 'build': {
        if (!image) return { error: 'Image name required (e.g., myapp:v1)' };
        const context = workdir;
        const { stdout, stderr } = await execFileAsync('docker', ['build', '-t', image, context], { timeout: 600000, maxBuffer: 10_000_000, encoding: 'utf8' });
        return { content: [stdout, stderr].filter(Boolean).join('\n') };
      }

      case 'save': {
        if (!image || !output) return { error: 'Image name and output file required' };
        const { stdout, stderr } = await execFileAsync('docker', ['save', '-o', output, image], { timeout: 120000, encoding: 'utf8' });
        return { content: `Image saved to ${output}` };
      }

      case 'load': {
        if (!output) return { error: 'Input file required' };
        const { stdout, stderr } = await execFileAsync('docker', ['load', '-i', output], { timeout: 120000, encoding: 'utf8' });
        return { content: [stdout, stderr].filter(Boolean).join('\n') };
      }

      default:
        return { error: `Unknown containerscan action: ${action}` };
    }
  } catch (err) {
    return { error: err.message };
  }
}