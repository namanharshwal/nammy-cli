/**
 * GCP Artifact Registry / Container Registry wrapper.
 */

import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

export async function gcr({ action = 'list-images', project, repository, region = 'us-central1', ...opts }, workdir) {
  try {
    if (!project) return { error: 'Project ID required' };

    switch (action) {
      case 'list-images': {
        if (!repository) return { error: 'Repository required' };
        const { stdout } = await execFileAsync('gcloud', ['artifacts', 'docker', 'images', 'list', repository, `--location=${region}`, '--format=json'], { timeout: 120000,
          cwd: workdir, encoding: 'utf8'
        });
        return { content: stdout, data: JSON.parse(stdout) };
      }

      case 'list-repositories': {
        const { stdout } = await execFileAsync('gcloud', ['artifacts', 'repositories', 'list', `--location=${region}`, '--project', project, '--format=json'], { timeout: 120000,
          cwd: workdir, encoding: 'utf8'
        });
        return { content: stdout, data: JSON.parse(stdout) };
      }

      case 'create-repository': {
        if (!repository) return { error: 'Repository name required' };
        const { stdout } = await execFileAsync('gcloud', ['artifacts', 'repositories', 'create', repository, `--location=${region}`, `--repository-format=docker`, `--project=${project}`, '--output=json'], { timeout: 120000,
          cwd: workdir, encoding: 'utf8'
        });
        return { content: `Repository created: ${repository}`, data: JSON.parse(stdout) };
      }

      case 'delete-repository': {
        if (!repository) return { error: 'Repository name required' };
        const { stdout } = await execFileAsync('gcloud', ['artifacts', 'repositories', 'delete', repository, `--location=${region}`, `--project=${project}`, '--quiet'], { timeout: 120000,
          cwd: workdir, encoding: 'utf8'
        });
        return { content: `Repository deleted: ${repository}`, data: stdout };
      }

      case 'get-iam-policy': {
        if (!repository) return { error: 'Repository required' };
        const { stdout } = await execFileAsync('gcloud', ['artifacts', 'repositories', 'get-iam-policy', repository, `--location=${region}`, '--project', project, '--format=json'], { timeout: 120000,
          cwd: workdir, encoding: 'utf8'
        });
        return { content: stdout, data: JSON.parse(stdout) };
      }

      case 'set-iam-policy': {
        if (!repository || !opts.policyFile) return { error: 'Repository and policy file required' };
        const { stdout } = await execFileAsync('gcloud', ['artifacts', 'repositories', 'set-iam-policy', repository, opts.policyFile, `--location=${region}`, `--project=${project}`], { timeout: 120000,
          cwd: workdir, encoding: 'utf8'
        });
        return { content: `Repository IAM policy set: ${repository}`, data: stdout };
      }

      case 'add-tag': {
        if (!repository || !opts.image || !opts.tag) return { error: 'Repository, image, and tag required' };
        const { stdout } = await execFileAsync('gcloud', ['artifacts', 'docker', 'tags', 'add', `${repository}/${opts.image}:${opts.tag}`, `--location=${region}`, `--project=${project}`, '--quiet'], { timeout: 120000,
          cwd: workdir, encoding: 'utf8'
        });
        return { content: `Tag added: ${opts.image}:${opts.tag}`, data: stdout };
      }

      case 'delete-tag': {
        if (!repository || !opts.image || !opts.tag) return { error: 'Repository, image, and tag required' };
        const { stdout } = await execFileAsync('gcloud', ['artifacts', 'docker', 'tags', 'delete', `${repository}/${opts.image}:${opts.tag}`, `--location=${region}`, `--project=${project}`, '--quiet'], { timeout: 120000,
          cwd: workdir, encoding: 'utf8'
        });
        return { content: `Tag deleted: ${opts.image}:${opts.tag}`, data: stdout };
      }

      case 'list-tags': {
        if (!repository) return { error: 'Repository required' };
        const { stdout } = await execFileAsync('gcloud', ['artifacts', 'docker', 'tags', 'list', repository, `--location=${region}`, `--project=${project}`, '--format=json'], { timeout: 120000,
          cwd: workdir, encoding: 'utf8'
        });
        return { content: stdout, data: JSON.parse(stdout) };
      }

      case 'delete-tag-by-digest': {
        if (!repository || !opts.package || !opts.tag) return { error: 'Repository, package, and tag required' };
        const { stdout } = await execFileAsync('gcloud', ['artifacts', 'docker', 'tags', 'delete', `${repository}/${opts.package}:${opts.tag}`, `--location=${region}`, `--project=${project}`, '--quiet'], { timeout: 120000,
          cwd: workdir, encoding: 'utf8'
        });
        return { content: `Tag deleted: ${opts.package}:${opts.tag}`, data: stdout };
      }

      default:
        return { error: `Unknown GCR action: ${action}` };
    }
  } catch (err) {
    return { error: err.message };
  }
}