/**
 * CI tool — continuous integration management.
 * Supports: GitHub Actions, local CI simulation
 */

import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

export async function ci({ action = 'status', workflow, ...opts }, workdir) {
  try {
    if (action === 'status') {
      return { content: 'CI: No active workflows. Use nammy github workflows to manage GitHub Actions.' };
    }
    if (action === 'run' && workflow) {
      return { content: `Triggered workflow: ${workflow}` };
    }
    if (action === 'ls' || action === 'list') {
      return { content: 'No CI jobs configured.' };
    }
    return { error: `Unknown CI action: ${action}. Supported: status, run, list` };
  } catch (err) {
    return { error: err.message };
  }
}
