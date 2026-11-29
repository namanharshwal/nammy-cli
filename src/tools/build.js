/**
 * Build tool — build projects for various languages.
 * Detects language and runs appropriate build command.
 */

import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { existsSync } from 'node:fs';
import { join } from 'node:path';

const execFileAsync = promisify(execFile);

export async function build({ target = '.', prod = false }, workdir) {
  try {
    const fullPath = join(workdir, target);
    if (!existsSync(fullPath)) {
      return { error: `Path not found: ${target}` };
    }

    if (existsSync(join(workdir, 'package.json'))) {
      const script = prod ? 'build' : 'build';
      return runNpmScript(workdir, script);
    }
    if (existsSync(join(workdir, 'Cargo.toml'))) {
      const args = prod ? ['build', '--release'] : ['build'];
      return runCargoBuild(workdir, args);
    }
    if (existsSync(join(workdir, 'go.mod'))) {
      const args = prod ? ['build', '-o', 'dist'] : ['build'];
      return runGoBuild(workdir, args);
    }
    if (existsSync(join(workdir, 'Makefile'))) {
      return runMake(workdir);
    }
    if (existsSync(join(workdir, 'pom.xml'))) {
      return runMaven(workdir);
    }
    if (existsSync(join(workdir, 'build.gradle')) || existsSync(join(workdir, 'build.gradle.kts'))) {
      return runGradle(workdir);
    }
    return { error: 'No build system detected. Supported: Node (npm), Rust (cargo), Go (go build), Make, Maven, Gradle' };
  } catch (err) {
    return { error: err.message };
  }
}

async function runNpmScript(workdir, script) {
  const { execFile } = await import('node:child_process');
  const { promisify } = await import('node:util');
  const execFileAsync = promisify(execFile);
  try {
    const { stdout, stderr } = await execFileAsync('npm', ['run', script], {
      cwd: workdir,
      timeout: 300000,
      maxBuffer: 10_000_000,
      encoding: 'utf8',
    });
    return { content: [stdout, stderr].filter(Boolean).join('\n') || 'Build completed.' };
  } catch (err) {
    return { error: err.message };
  }
}

async function runCargoBuild(workdir, args) {
  const { execFile } = await import('node:child_process');
  const { promisify } = await import('node:util');
  const execFileAsync = promisify(execFile);
  try {
    const { stdout, stderr } = await execFileAsync('cargo', args, {
      cwd: workdir,
      timeout: 300000,
      maxBuffer: 10_000_000,
      encoding: 'utf8',
    });
    return { content: [stdout, stderr].filter(Boolean).join('\n') || 'Build completed.' };
  } catch (err) {
    return { error: err.message };
  }
}

async function runGoBuild(workdir, args) {
  const { execFile } = await import('node:child_process');
  const { promisify } = await import('node:util');
  const execFileAsync = promisify(execFile);
  try {
    const { stdout, stderr } = await execFileAsync('go', args, {
      cwd: workdir,
      timeout: 300000,
      maxBuffer: 10_000_000,
      encoding: 'utf8',
    });
    return { content: [stdout, stderr].filter(Boolean).join('\n') || 'Build completed.' };
  } catch (err) {
    return { error: err.message };
  }
}

async function runMake(workdir) {
  const { execFile } = await import('node:child_process');
  const { promisify } = await import('node:util');
  const execFileAsync = promisify(execFile);
  try {
    const { stdout, stderr } = await execFileAsync('make', [], {
      cwd: workdir,
      timeout: 300000,
      maxBuffer: 10_000_000,
      encoding: 'utf8',
    });
    return { content: [stdout, stderr].filter(Boolean).join('\n') || 'Build completed.' };
  } catch (err) {
    return { error: err.message };
  }
}

async function runMaven(workdir) {
  const { execFile } = await import('node:child_process');
  const { promisify } = await import('node:util');
  const execFileAsync = promisify(execFile);
  try {
    const { stdout, stderr } = await execFileAsync('mvn', ['clean', 'package'], {
      cwd: workdir,
      timeout: 300000,
      maxBuffer: 10_000_000,
      encoding: 'utf8',
    });
    return { content: [stdout, stderr].filter(Boolean).join('\n') || 'Build completed.' };
  } catch (err) {
    return { error: err.message };
  }
}

async function runGradle(workdir) {
  const { execFile } = await import('node:child_process');
  const { promisify } = await import('node:util');
  const execFileAsync = promisify(execFile);
  const wrapper = existsSync(join(workdir, 'gradlew')) ? './gradlew' : 'gradle';
  try {
    const { stdout, stderr } = await execFileAsync(wrapper, ['build'], {
      cwd: workdir,
      timeout: 300000,
      maxBuffer: 10_000_000,
      encoding: 'utf8',
    });
    return { content: [stdout, stderr].filter(Boolean).join('\n') || 'Build completed.' };
  } catch (err) {
    return { error: err.message };
  }
}
