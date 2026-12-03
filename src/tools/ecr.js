/**
 * AWS ECR container registry wrapper.
 */

import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

export async function ecr({ action = 'list-images', repository, region = 'us-east-1', ...opts }, workdir) {
  try {
    switch (action) {
      case 'list-repositories': {
        const { stdout } = await execFileAsync('aws', ['ecr', 'describe-repositories', '--region', region, '--query', 'repositories[*].{name:repositoryName, uri:repositoryUri, created:createdAt}', '--output', 'json'], { timeout: 120000,
          cwd: workdir, encoding: 'utf8'
        });
        return { content: stdout, data: JSON.parse(stdout) };
      }

      case 'list-images': {
        if (!repository) return { error: 'Repository required' };
        const { stdout } = await execFileAsync('aws', ['ecr', 'list-images', '--repository-name', repository, '--region', region, '--output', 'json'], { timeout: 120000,
          cwd: workdir, encoding: 'utf8'
        });
        return { content: stdout, data: JSON.parse(stdout) };
      }

      case 'describe-images': {
        if (!repository) return { error: 'Repository required' };
        const { stdout } = await execFileAsync('aws', ['ecr', 'describe-images', '--repository-name', repository, '--region', region, '--output', 'json'], { timeout: 120000,
          cwd: workdir, encoding: 'utf8'
        });
        return { content: stdout, data: JSON.parse(stdout) };
      }

      case 'batch-delete-image': {
        if (!repository || !opts.imageIds) return { error: 'Repository and imageIds required' };
        const { stdout } = await execFileAsync('aws', ['ecr', 'batch-delete-image', '--repository-name', repository, '--image-ids', opts.imageIds, '--region', region, '--output', 'json'], { timeout: 120000,
          cwd: workdir, encoding: 'utf8'
        });
        return { content: `Images deleted`, data: JSON.parse(stdout) };
      }

      case 'get-authorization-token': {
        const { stdout } = await execFileAsync('aws', ['ecr', 'get-authorization-token', '--region', region, '--output', 'json'], { timeout: 120000,
          cwd: workdir, encoding: 'utf8'
        });
        return { content: stdout, data: JSON.parse(stdout) };
      }

      case 'create-repository': {
        if (!repository) return { error: 'Repository name required' };
        const { stdout } = await execFileAsync('aws', ['ecr', 'create-repository', '--repository-name', repository, '--region', region, '--output', 'json'], { timeout: 120000,
          cwd: workdir, encoding: 'utf8'
        });
        return { content: `Repository created: ${repository}`, data: JSON.parse(stdout) };
      }

      case 'delete-repository': {
        if (!repository) return { error: 'Repository name required' };
        const { stdout } = await execFileAsync('aws', ['ecr', 'delete-repository', '--repository-name', repository, '--region', region, '--output', 'json'], { timeout: 120000,
          cwd: workdir, encoding: 'utf8'
        });
        return { content: `Repository deleted: ${repository}`, data: JSON.parse(stdout) };
      }

      case 'set-repository-policy': {
        if (!repository || !opts.policyText) return { error: 'Repository and policy text required' };
        const { stdout } = await execFileAsync('aws', ['ecr', 'set-repository-policy', '--repository-name', repository, '--policy-text', opts.policyText, '--region', region, '--output', 'json'], { timeout: 120000,
          cwd: workdir, encoding: 'utf8'
        });
        return { content: `Repository policy set: ${repository}`, data: JSON.parse(stdout) };
      }

      case 'delete-repository-policy': {
        if (!repository) return { error: 'Repository name required' };
        const { stdout } = await execFileAsync('aws', ['ecr', 'delete-repository-policy', '--repository-name', repository, '--region', region], { timeout: 120000,
          cwd: workdir, encoding: 'utf8'
        });
        return { content: `Repository policy deleted: ${repository}`, data: stdout };
      }

      case 'start-image-scan': {
        if (!repository || !opts.imageId) return { error: 'Repository and image ID required' };
        const { stdout } = await execFileAsync('aws', ['ecr', 'start-image-scan', '--repository-name', repository, '--image-id', opts.imageId, '--region', region, '--output', 'json'], { timeout: 120000,
          cwd: workdir, encoding: 'utf8'
        });
        return { content: `Image scan started: ${repository}:${opts.imageId}`, data: JSON.parse(stdout) };
      }

      case 'describe-image-scan-findings': {
        if (!repository || !opts.imageId) return { error: 'Repository and image ID required' };
        const { stdout } = await execFileAsync('aws', ['ecr', 'describe-image-scan-findings', '--repository-name', repository, '--image-id', opts.imageId, '--region', region, '--output', 'json'], { timeout: 120000,
          cwd: workdir, encoding: 'utf8'
        });
        return { content: stdout, data: JSON.parse(stdout) };
      }

      default:
        return { error: `Unknown ECR action: ${action}` };
    }
  } catch (err) {
    return { error: err.message };
  }
}