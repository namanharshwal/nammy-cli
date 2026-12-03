/**
 * Azure Functions wrapper.
 */

import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

export async function azureFunctions({ action = 'list', functionApp, resourceGroup, ...opts }, workdir) {
  try {
    switch (action) {
      case 'list': {
        const { stdout } = await execFileAsync('az', ['functionapp', 'list', '--query', '[].{name:name, resourceGroup:resourceGroup, location:location, state:state}', '-o', 'json'], { timeout: 120000,
          cwd: workdir, encoding: 'utf8'
        });
        return { content: stdout, data: JSON.parse(stdout) };
      }

      case 'list-functions': {
        if (!functionApp || !resourceGroup) return { error: 'Function app and resource group required' };
        const { stdout } = await execFileAsync('az', ['functionapp', 'function', 'list', '--name', functionApp, '--resource-group', resourceGroup, '-o', 'json'], { timeout: 120000,
          cwd: workdir, encoding: 'utf8'
        });
        return { content: stdout, data: JSON.parse(stdout) };
      }

      case 'create': {
        if (!functionApp || !resourceGroup || !opts.storageAccount || !opts.location) return { error: 'Function app, resource group, storage account, and location required' };
        const { stdout } = await execFileAsync('az', ['functionapp', 'create', '--name', functionApp, '--resource-group', resourceGroup, '--storage-account', opts.storageAccount, '--consumption-plan-location', opts.location, '--runtime', opts.runtime || 'node', '--functions-version', opts.version || '4', '-o', 'json'], { timeout: 120000,
          cwd: workdir, encoding: 'utf8'
        });
        return { content: `Function app created: ${functionApp}`, data: JSON.parse(stdout) };
      }

      case 'delete': {
        if (!functionApp || !resourceGroup) return { error: 'Function app and resource group required' };
        const { stdout } = await execFileAsync('az', ['functionapp', 'delete', '--name', functionApp, '--resource-group', resourceGroup, '-o', 'json'], { timeout: 120000,
          cwd: workdir, encoding: 'utf8'
        });
        return { content: `Function app deleted: ${functionApp}`, data: JSON.parse(stdout) };
      }

      case 'start': {
        if (!functionApp || !resourceGroup) return { error: 'Function app and resource group required' };
        const { stdout } = await execFileAsync('az', ['functionapp', 'start', '--name', functionApp, '--resource-group', resourceGroup], { timeout: 120000,
          cwd: workdir, encoding: 'utf8'
        });
        return { content: `Function app started: ${functionApp}`, data: stdout };
      }

      case 'stop': {
        if (!functionApp || !resourceGroup) return { error: 'Function app and resource group required' };
        const { stdout } = await execFileAsync('az', ['functionapp', 'stop', '--name', functionApp, '--resource-group', resourceGroup], { timeout: 120000,
          cwd: workdir, encoding: 'utf8'
        });
        return { content: `Function app stopped: ${functionApp}`, data: stdout };
      }

      case 'restart': {
        if (!functionApp || !resourceGroup) return { error: 'Function app and resource group required' };
        const { stdout } = await execFileAsync('az', ['functionapp', 'restart', '--name', functionApp, '--resource-group', resourceGroup], { timeout: 120000,
          cwd: workdir, encoding: 'utf8'
        });
        return { content: `Function app restarted: ${functionApp}`, data: stdout };
      }

      case 'logs': {
        if (!functionApp || !resourceGroup) return { error: 'Function app and resource group required' };
        const { stdout } = await execFileAsync('az', ['functionapp', 'log', 'tail', '--name', functionApp, '--resource-group', resourceGroup], { timeout: 120000,
          cwd: workdir, encoding: 'utf8'
        });
        return { content: stdout };
      }

      case 'keys': {
        if (!functionApp || !resourceGroup) return { error: 'Function app and resource group required' };
        const { stdout } = await execFileAsync('az', ['functionapp', 'keys', 'list', '--name', functionApp, '--resource-group', resourceGroup, '-o', 'json'], { timeout: 120000,
          cwd: workdir, encoding: 'utf8'
        });
        return { content: stdout, data: JSON.parse(stdout) };
      }

      default:
        return { error: `Unknown Azure Functions action: ${action}` };
    }
  } catch (err) {
    return { error: err.message };
  }
}