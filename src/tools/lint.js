/**
 * Lint tool — run linters on files or directories.
 * Detects language and runs appropriate linter (eslint, tsc, pylint, etc.)
 */

import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { existsSync } from 'node:fs';
import { readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

const execFileAsync = promisify(execFile);

const LINTERS = {
  '.js': ['npx', 'eslint'],
  '.jsx': ['npx', 'eslint'],
  '.ts': ['npx', 'tsc', '--noEmit'],
  '.tsx': ['npx', 'tsc', '--noEmit'],
  '.py': ['pylint'],
  '.go': ['go', 'vet'],
  '.rs': ['cargo', 'clippy'],
};

export async function lint({ target = '.', fix = false }, workdir) {
  try {
    const fullPath = join(workdir, target);
    if (!existsSync(fullPath)) {
      return { error: `Path not found: ${target}` };
    }

    const stat = statSync(fullPath);
    const results = [];

    if (stat.isDirectory()) {
      const files = collectFiles(fullPath, ['.js', '.ts', '.py', '.go', '.rs']);
      for (const file of files.slice(0, 20)) {
        const rel = file.slice(workdir.length + 1).replace(/\\/g, '/');
        const ext = file.slice(file.lastIndexOf('.'));
        const linter = LINTERS[ext];
        if (linter) {
          const args = fix && linter[0] === 'npx' && linter[1] === 'eslint' ? [...linter, file, '--fix'] : [...linter, file];
          try {
            const { stdout, stderr } = await execFileAsync(linter[0], args.slice(1), {
              cwd: workdir,
              timeout: 60000,
              maxBuffer: 5_000_000,
              encoding: 'utf8',
            });
            const output = [stdout, stderr].filter(Boolean).join('\n').trim();
            if (output) results.push(`${rel}:\n${output}`);
          } catch (err) {
            if (err.code === 'ENOENT') {
              results.push(`${rel}: linter '${linter[0]}' not installed. Install with: npm install -g ${linter[1] || linter[0]}`);
            } else {
              results.push(`${rel}: ${err.message}`);
            }
          }
        }
      }
    } else {
      const ext = fullPath.slice(fullPath.lastIndexOf('.'));
      const linter = LINTERS[ext];
      if (!linter) return { error: `No linter configured for extension: ${ext}` };
      const args = fix && linter[0] === 'npx' && linter[1] === 'eslint' ? [...linter, fullPath, '--fix'] : [...linter, fullPath];
      try {
        const { stdout, stderr } = await execFileAsync(linter[0], args.slice(1), {
          cwd: workdir,
          timeout: 60000,
          maxBuffer: 5_000_000,
          encoding: 'utf8',
        });
        const output = [stdout, stderr].filter(Boolean).join('\n').trim();
        return { content: output || 'No lint errors found.' };
      } catch (err) {
        return { error: err.message };
      }
    }

    return { content: results.length > 0 ? results.join('\n\n') : 'No lint issues found.', count: results.length };
  } catch (err) {
    return { error: err.message };
  }
}

function collectFiles(dir, extensions, maxDepth = 3, currentDepth = 0) {
  const results = [];
  if (currentDepth > maxDepth) return results;
  let entries;
  try {
    entries = readdirSync(dir, { withFileTypes: true });
  } catch {
    return results;
  }
  for (const entry of entries) {
    if (entry.name.startsWith('.')) continue;
    const full = join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...collectFiles(full, extensions, maxDepth, currentDepth + 1));
    } else if (entry.isFile() && extensions.includes(full.slice(full.lastIndexOf('.')))) {
      results.push(full);
    }
  }
  return results;
}
