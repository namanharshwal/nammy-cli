/**
 * Test tool — run test suites for various languages.
 * Detects language and runs appropriate test runner (jest, pytest, cargo test, go test, etc.)
 */

import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { existsSync } from 'node:fs';
import { statSync } from 'node:fs';
import { join } from 'node:path';

const execFileAsync = promisify(execFile);

export async function test({ target = '.', watch = false }, workdir) {
  try {
    const fullPath = join(workdir, target);
    if (!existsSync(fullPath)) {
      return { error: `Path not found: ${target}` };
    }

    // Detect test runner
    if (existsSync(join(workdir, 'package.json'))) {
      return runNodeTests(workdir, watch);
    }
    if (existsSync(join(workdir, 'pyproject.toml')) || existsSync(join(workdir, 'setup.py')) || existsSync(join(workdir, 'requirements.txt'))) {
      return runPythonTests(workdir);
    }
    if (existsSync(join(workdir, 'Cargo.toml'))) {
      return runCargoTests(workdir);
    }
    if (existsSync(join(workdir, 'go.mod'))) {
      return runGoTests(workdir);
    }
    return { error: 'No test runner detected. Supported: Node (jest), Python (pytest), Rust (cargo test), Go (go test)' };
  } catch (err) {
    return { error: err.message };
  }
}

async function runNodeTests(workdir, watch) {
  const { execFile } = await import('node:child_process');
  const { promisify } = await import('node:util');
  const execFileAsync = promisify(execFile);
  const args = watch ? ['test', '--watch'] : ['test'];
  try {
    const { stdout, stderr } = await execFileAsync('npx', ['jest', ...args], {
      cwd: workdir,
      timeout: 120000,
      maxBuffer: 10_000_000,
      encoding: 'utf8',
    });
    return { content: [stdout, stderr].filter(Boolean).join('\n') || 'Tests completed.' };
  } catch (err) {
    // Try npm test as fallback
    try {
      const shell = process.platform === 'win32' ? 'cmd.exe' : '/bin/sh';
      const shellArgs = process.platform === 'win32' ? ['/c', 'npm test'] : ['-c', 'npm test'];
      const { stdout, stderr } = await execFileAsync(shell, shellArgs, {
        cwd: workdir,
        timeout: 120000,
        maxBuffer: 10_000_000,
        encoding: 'utf8',
      });
      return { content: [stdout, stderr].filter(Boolean).join('\n') || 'Tests completed.' };
    } catch (err2) {
      return { error: err2.message };
    }
  }
}

async function runPythonTests(workdir) {
  const { execFile } = await import('node:child_process');
  const { promisify } = await import('node:util');
  const execFileAsync = promisify(execFile);
  try {
    const { stdout, stderr } = await execFileAsync('python', ['-m', 'pytest', '-v'], {
      cwd: workdir,
      timeout: 120000,
      maxBuffer: 10_000_000,
      encoding: 'utf8',
    });
    return { content: [stdout, stderr].filter(Boolean).join('\n') || 'Tests completed.' };
  } catch (err) {
    return { error: err.message };
  }
}

async function runCargoTests(workdir) {
  const { execFile } = await import('node:child_process');
  const { promisify } = await import('node:util');
  const execFileAsync = promisify(execFile);
  try {
    const { stdout, stderr } = await execFileAsync('cargo', ['test'], {
      cwd: workdir,
      timeout: 120000,
      maxBuffer: 10_000_000,
      encoding: 'utf8',
    });
    return { content: [stdout, stderr].filter(Boolean).join('\n') || 'Tests completed.' };
  } catch (err) {
    return { error: err.message };
  }
}

async function runGoTests(workdir) {
  const { execFile } = await import('node:child_process');
  const { promisify } = await import('node:util');
  const execFileAsync = promisify(execFile);
  try {
    const { stdout, stderr } = await execFileAsync('go', ['test', './...'], {
      cwd: workdir,
      timeout: 120000,
      maxBuffer: 10_000_000,
      encoding: 'utf8',
    });
    return { content: [stdout, stderr].filter(Boolean).join('\n') || 'Tests completed.' };
  } catch (err) {
    return { error: err.message };
  }
}
