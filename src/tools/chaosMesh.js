/**
 * Chaos Mesh wrapper.
 */

import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

export async function chaosMesh({ action = 'list', namespace = 'chaos-mesh', resource, name, ...opts }, workdir) {
  try {
    switch (action) {
      case 'list': {
        const { stdout } = await execFileAsync('kubectl', ['get', 'chaosmesh', '-n', namespace, '-o', 'json'], { timeout: 120000,
          cwd: workdir, encoding: 'utf8'
        });
        return { content: stdout, data: JSON.parse(stdout) };
      }

      case 'create': {
        const { stdout } = await execFileAsync('kubectl', ['apply', '-f', opts.file, '-n', namespace, '-o', 'json'], { timeout: 120000,
          cwd: workdir, encoding: 'utf8'
        });
        return { content: stdout, data: JSON.parse(stdout) };
      }

      case 'delete': {
        if (!resource || !name) return { error: 'Resource type and name required' };
        const { stdout } = await execFileAsync('kubectl', ['delete', resource, name, '-n', namespace, '-o', 'json'], { timeout: 120000,
          cwd: workdir, encoding: 'utf8'
        });
        return { content: stdout, data: JSON.parse(stdout) };
      }

      case 'pod-chaos': {
        if (!namespace) return { error: 'Namespace required' };
        const { stdout } = await execFileAsync('kubectl', ['get', 'podchaos', '-n', namespace, '-o', 'json'], { timeout: 120000,
          cwd: workdir, encoding: 'utf8'
        });
        return { content: stdout, data: JSON.parse(stdout) };
      }

      case 'create-pod-chaos': {
        if (!opts.podSelector || !opts.mode || !opts.value || !opts.action) return { error: 'podSelector, mode, value, and action required' };
        const manifest = {
          apiVersion: 'chaos-mesh.org/v1alpha1',
          kind: 'PodChaos',
          metadata: { name: opts.name || 'pod-chaos', namespace },
          spec: {
            action: opts.action,
            mode: opts.mode,
            value: opts.value,
            selector: { namespaces: [namespace], labelSelectors: opts.podSelector }
          }
        };
        const { stdout } = await execFileAsync('kubectl', ['apply', '-f', '-', '-n', namespace, '-o', 'json'], { timeout: 120000,
          cwd: workdir, encoding: 'utf8', input: JSON.stringify(manifest)
        });
        return { content: `PodChaos created: ${opts.name || 'pod-chaos'}`, data: JSON.parse(stdout) };
      }

      case 'network-chaos': {
        if (!namespace || !opts.mode || !opts.value || !opts.direction || !opts.target) return { error: 'mode, value, direction, and target required' };
        const manifest = {
          apiVersion: 'chaos-mesh.org/v1alpha1',
          kind: 'NetworkChaos',
          metadata: { name: opts.name || 'network-chaos', namespace },
          spec: {
            action: opts.action || 'delay',
            mode: opts.mode,
            value: opts.value,
            direction: opts.direction,
            target: opts.target,
            selector: { namespaces: [namespace], labelSelectors: opts.podSelector }
          }
        };
        const { stdout } = await execFileAsync('kubectl', ['apply', '-f', '-', '-n', namespace, '-o', 'json'], { timeout: 120000,
          cwd: workdir, encoding: 'utf8', input: JSON.stringify(manifest)
        });
        return { content: `NetworkChaos created: ${opts.name || 'network-chaos'}`, data: JSON.parse(stdout) };
      }

      case 'stress-chaos': {
        if (!namespace || !opts.mode || !opts.value || !opts.stressors) return { error: 'mode, value, and stressors required' };
        const manifest = {
          apiVersion: 'chaos-mesh.org/v1alpha1',
          kind: 'StressChaos',
          metadata: { name: opts.name || 'stress-chaos', namespace },
          spec: {
            mode: opts.mode,
            value: opts.value,
            stressors: opts.stressors,
            selector: { namespaces: [namespace], labelSelectors: opts.podSelector }
          }
        };
        const { stdout } = await execFileAsync('kubectl', ['apply', '-f', '-', '-n', namespace, '-o', 'json'], { timeout: 120000,
          cwd: workdir, encoding: 'utf8', input: JSON.stringify(manifest)
        });
        return { content: `StressChaos created: ${opts.name || 'stress-chaos'}`, data: JSON.parse(stdout) };
      }

      case 'io-chaos': {
        if (!namespace || !opts.mode || !opts.value || !opts.action || !opts.path) return { error: 'mode, value, action, and path required' };
        const manifest = {
          apiVersion: 'chaos-mesh.org/v1alpha1',
          kind: 'IOChaos',
          metadata: { name: opts.name || 'io-chaos', namespace },
          spec: {
            action: opts.action,
            mode: opts.mode,
            value: opts.value,
            path: opts.path,
            selector: { namespaces: [namespace], labelSelectors: opts.podSelector }
          }
        };
        const { stdout } = await execFileAsync('kubectl', ['apply', '-f', '-', '-n', namespace, '-o', 'json'], { timeout: 120000,
          cwd: workdir, encoding: 'utf8', input: JSON.stringify(manifest)
        });
        return { content: `IOChaos created: ${opts.name || 'io-chaos'}`, data: JSON.parse(stdout) };
      }

      case 'time-chaos': {
        if (!namespace || !opts.mode || !opts.value || !opts.offset) return { error: 'mode, value, and offset required' };
        const manifest = {
          apiVersion: 'chaos-mesh.org/v1alpha1',
          kind: 'TimeChaos',
          metadata: { name: opts.name || 'time-chaos', namespace },
          spec: {
            mode: opts.mode,
            value: opts.value,
            offset: opts.offset,
            selector: { namespaces: [namespace], labelSelectors: opts.podSelector }
          }
        };
        const { stdout } = await execFileAsync('kubectl', ['apply', '-f', '-', '-n', namespace, '-o', 'json'], { timeout: 120000,
          cwd: workdir, encoding: 'utf8', input: JSON.stringify(manifest)
        });
        return { content: `TimeChaos created: ${opts.name || 'time-chaos'}`, data: JSON.parse(stdout) };
      }

      case 'kernel-chaos': {
        if (!namespace || !opts.mode || !opts.value || !opts.action) return { error: 'mode, value, and action required' };
        const manifest = {
          apiVersion: 'chaos-mesh.org/v1alpha1',
          kind: 'KernelChaos',
          metadata: { name: opts.name || 'kernel-chaos', namespace },
          spec: {
            action: opts.action,
            mode: opts.mode,
            value: opts.value,
            selector: { namespaces: [namespace], labelSelectors: opts.podSelector }
          }
        };
        const { stdout } = await execFileAsync('kubectl', ['apply', '-f', '-', '-n', namespace, '-o', 'json'], { timeout: 120000,
          cwd: workdir, encoding: 'utf8', input: JSON.stringify(manifest)
        });
        return { content: `KernelChaos created: ${opts.name || 'kernel-chaos'}`, data: JSON.parse(stdout) };
      }

      case 'dns-chaos': {
        if (!namespace || !opts.mode || !opts.value || !opts.domain) return { error: 'mode, value, and domain required' };
        const manifest = {
          apiVersion: 'chaos-mesh.org/v1alpha1',
          kind: 'DNSChaos',
          metadata: { name: opts.name || 'dns-chaos', namespace },
          spec: {
            mode: opts.mode,
            value: opts.value,
            domain: opts.domain,
            selector: { namespaces: [namespace], labelSelectors: opts.podSelector }
          }
        };
        const { stdout } = await execFileAsync('kubectl', ['apply', '-f', '-', '-n', namespace, '-o', 'json'], { timeout: 120000,
          cwd: workdir, encoding: 'utf8', input: JSON.stringify(manifest)
        });
        return { content: `DNSChaos created: ${opts.name || 'dns-chaos'}`, data: JSON.parse(stdout) };
      }

      case 'jvm-chaos': {
        if (!namespace || !opts.mode || !opts.value || !opts.action) return { error: 'mode, value, and action required' };
        const manifest = {
          apiVersion: 'chaos-mesh.org/v1alpha1',
          kind: 'JVMChaos',
          metadata: { name: opts.name || 'jvm-chaos', namespace },
          spec: {
            action: opts.action,
            mode: opts.mode,
            value: opts.value,
            selector: { namespaces: [namespace], labelSelectors: opts.podSelector }
          }
        };
        const { stdout } = await execFileAsync('kubectl', ['apply', '-f', '-', '-n', namespace, '-o', 'json'], { timeout: 120000,
          cwd: workdir, encoding: 'utf8', input: JSON.stringify(manifest)
        });
        return { content: `JVMChaos created: ${opts.name || 'jvm-chaos'}`, data: JSON.parse(stdout) };
      }

      case 'time-chaos': {
        if (!namespace || !opts.mode || !opts.value || !opts.offset) return { error: 'mode, value, and offset required' };
        const manifest = {
          apiVersion: 'chaos-mesh.org/v1alpha1',
          kind: 'TimeChaos',
          metadata: { name: opts.name || 'time-chaos', namespace },
          spec: {
            mode: opts.mode,
            value: opts.value,
            offset: opts.offset,
            selector: { namespaces: [namespace], labelSelectors: opts.podSelector }
          }
        };
        const { stdout } = await execFileAsync('kubectl', ['apply', '-f', '-', '-n', namespace, '-o', 'json'], { timeout: 120000,
          cwd: workdir, encoding: 'utf8', input: JSON.stringify(manifest)
        });
        return { content: `TimeChaos created: ${opts.name || 'time-chaos'}`, data: JSON.parse(stdout) };
      }

      default:
        return { error: `Unknown Chaos Mesh action: ${action}` };
    }
  } catch (err) {
    return { error: err.message };
  }
}