/**
 * Azure Container Registry (ACR) wrapper.
 */

import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

export async function acr({ action = 'list-registries', registry, repository, resourceGroup, ...opts }, workdir) {
  try {
    switch (action) {
      case 'list-registries': {
        const { stdout } = await execFileAsync('az', ['acr', 'list', '--query', '[].{name:name, loginServer:loginServer, provisioningState:provisioningState, sku:sku.name}', '--output', 'json'], { timeout: 120000,
          cwd: workdir, encoding: 'utf8'
        });
        return { content: stdout, data: JSON.parse(stdout) };
      }

      case 'list-repositories': {
        if (!registry) return { error: 'Registry name required' };
        const { stdout } = await execFileAsync('az', ['acr', 'repository', 'list', '--name', registry, '--output', 'json'], { timeout: 120000,
          cwd: workdir, encoding: 'utf8'
        });
        return { content: stdout, data: JSON.parse(stdout) };
      }

      case 'list-tags': {
        if (!registry || !repository) return { error: 'Registry and repository required' };
        const { stdout } = await execFileAsync('az', ['acr', 'repository', 'show-tags', '--name', registry, '--repository', repository, '--output', 'json'], { timeout: 120000,
          cwd: workdir, encoding: 'utf8'
        });
        return { content: stdout, data: JSON.parse(stdout) };
      }

      case 'show-manifests': {
        if (!registry || !repository) return { error: 'Registry and repository required' };
        const { stdout } = await execFileAsync('az', ['acr', 'repository', 'show-manifests', '--name', registry, '--repository', repository, '--detail', '--output', 'json'], { timeout: 120000,
          cwd: workdir, encoding: 'utf8'
        });
        return { content: stdout, data: JSON.parse(stdout) };
      }

      case 'delete-repository': {
        if (!registry || !repository) return { error: 'Registry and repository required' };
        const { stdout } = await execFileAsync('az', ['acr', 'repository', 'delete', '--name', registry, '--repository', repository, '--yes'], { timeout: 120000,
          cwd: workdir, encoding: 'utf8'
        });
        return { content: `Repository deleted: ${repository}`, data: stdout };
      }

      case 'delete-manifest': {
        if (!registry || !repository || !opts.digest) return { error: 'Registry, repository, and digest required' };
        const { stdout } = await execFileAsync('az', ['acr', 'repository', 'delete', '--name', registry, '--repository', repository, '--manifest', opts.digest, '--yes'], { timeout: 120000,
          cwd: workdir, encoding: 'utf8'
        });
        return { content: `Manifest deleted: ${opts.digest}`, data: stdout };
      }

      case 'login': {
        if (!registry) return { error: 'Registry name required' };
        const { stdout } = await execFileAsync('az', ['acr', 'login', '--name', registry], { timeout: 120000,
          cwd: workdir, encoding: 'utf8'
        });
        return { content: `Logged into ACR: ${registry}`, data: stdout };
      }

      case 'check-health': {
        if (!registry) return { error: 'Registry name required' };
        const { stdout } = await execFileAsync('az', ['acr', 'check-health', '--name', registry, '--output', 'json'], { timeout: 120000,
          cwd: workdir, encoding: 'utf8'
        });
        return { content: stdout, data: JSON.parse(stdout) };
      }

      case 'show-metadata': {
        if (!registry || !repository) return { error: 'Registry and repository required' };
        const { stdout } = await execFileAsync('az', ['acr', 'repository', 'show-metadata', '--name', registry, '--repository', repository, '--output', 'json'], { timeout: 120000,
          cwd: workdir, encoding: 'utf8'
        });
        return { content: stdout, data: JSON.parse(stdout) };
      }

      case 'update-repository': {
        if (!registry || !repository) return { error: 'Registry and repository required' };
        const { stdout } = await execFileAsync('az', ['acr', 'repository', 'update', '--name', registry, '--repository', repository, '--output', 'json'], { timeout: 120000,
          cwd: workdir, encoding: 'utf8'
        });
        return { content: `Repository updated: ${repository}`, data: JSON.parse(stdout) };
      }

      default:
        return { error: `Unknown ACR action: ${action}` };
    }
  } catch (err) {
    return { error: err.message };
  }
}