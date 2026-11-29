/**
 * Logs tool — view logs from various sources.
 * Supports: local files, system logs, Docker logs
 */

import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { homedir } from 'node:os';

const execFileAsync = promisify(execFile);

export async function logs({ source = 'nammy', follow = false, lines = 50, ...opts }, workdir) {
  try {
    if (source === 'nammy') {
      const logDir = join(homedir(), '.nammy-cli', 'logs');
      if (!existsSync(logDir)) return { content: 'No nammy-cli logs found.' };
      const { readdirSync } = await import('node:fs');
      const files = readdirSync(logDir).filter(f => f.endsWith('.log'));
      if (files.length === 0) return { content: 'No nammy-cli log files found.' };
      const latest = files.sort().pop();
      const content = readFileSync(join(logDir, latest), 'utf8');
      const logLines = content.split('\n').filter(Boolean).slice(-lines);
      return { content: logLines.join('\n') };
    }

    if (source === 'docker') {
      const { container } = opts;
      if (!container) return { error: 'Container required: --logs docker --container <name>' };
      const { stdout, stderr } = await execFileAsync('docker', ['logs', '--tail', String(lines), container], {
        cwd: workdir,
        timeout: 30000,
        maxBuffer: 10_000_000,
        encoding: 'utf8',
      });
      return { content: [stdout, stderr].filter(Boolean).join('\n') || '(no logs)' };
    }

    return { error: `Unknown log source: ${source}. Supported: nammy, docker` };
  } catch (err) {
    return { error: err.message };
  }
}
