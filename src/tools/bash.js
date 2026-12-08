/**
 * Bash tool — run shell commands with timeout and safety guards.
 * POSIX: uses bash (Ubuntu, Kali, BlackArch, Fedora, macOS all ship it) with
 * /bin/sh fallback where bash is absent. Windows: cmd.exe via exec() (which
 * handles the notorious cmd quoting rules correctly, incl. inner quotes).
 */

import { exec } from 'node:child_process';
import { existsSync } from 'node:fs';
import { promisify } from 'node:util';

const execAsync = promisify(exec);

const DESTRUCTIVE_PATTERNS = [
  /rm\s+(-[a-z]*r[a-z]*f|--recursive\s+--force|-fr)/i,
  /rm\s+-rf/i,
  /rm\s+--recursive/i,
  /mkfs/i,
  /fdisk/i,
  /\bdd\s+[^|;&]*of=\/dev\//i,
  /\bshred\s+[^|;&]*\/dev\//i,
  /\bwipefs\b/i,
  /(?:>>?|tee)\s*\/dev\/(sd|nvme|hd|vd|mmcblk)[a-z0-9]*/i,
  />\s*\/dev\/(null|zero|tcp|udp)/i,
  /:\(\)\s*\{\s*:\|\:&\s*\}\s*;/,   // fork bomb
  /format\s+[a-z]:/i,
  /del\s+\/[fsq]/i,
  /rd\s+\/s\s+\/q/i,
  /\bchmod\s+-R\s+0{0,3}777\s+\/(?!\w)/i,
];

/** Locate bash across distros (Kali/BlackArch/Ubuntu: /usr/bin/bash), Termux, macOS. */
function findBash() {
  if (process.platform === 'win32') return null;
  for (const p of ['/bin/bash', '/usr/bin/bash', '/usr/local/bin/bash', '/opt/homebrew/bin/bash', '/data/data/com.termux/files/usr/bin/bash']) {
    if (existsSync(p)) return p;
  }
  return null;
}

export async function bash({ command, timeout = 30000, description = '' }, workdir) {
  if (!command || typeof command !== 'string') {
    return { error: 'bash requires a command string' };
  }
  if (/^\s*nammy(?:\.cmd)?\s+cad\b/i.test(command)) {
    return { error: 'Use the DIRECT cad tool: {action:"script"|"open", app:"solidworks", file:"…"}. Do not invoke nammy cad through bash.' };
  }
  if (process.platform === 'win32' && (/(?:^|[;&|]\s*)(?:ls|cat|test|head|find|rm)\b/i.test(command) || /\/dev\/null|<<\s*['"]?EOF/i.test(command))) {
    return { error: 'That is Unix shell syntax, but this host uses Windows cmd.exe. Use read/stat/glob tools for files, or native cmd/PowerShell. Do not retry other Unix spellings.' };
  }
  try {
    for (const pat of DESTRUCTIVE_PATTERNS) {
      if (pat.test(command)) {
        return {
          error: `Blocked potentially destructive command: ${command.slice(0, 80)}...`,
          blocked: true,
        };
      }
    }

    const opts = {
      cwd: workdir,
      timeout,
      maxBuffer: 10_000_000,
      encoding: 'utf8',
      windowsHide: true,
    };
    if (process.platform !== 'win32') {
      // bash where it exists (all mainstream distros); /bin/sh fallback otherwise
      opts.shell = findBash() || '/bin/sh';
    }

    let stdout, stderr;
    try {
      ({ stdout, stderr } = await execAsync(command, opts));
    } catch (err) {
      // No bash/sh at all? Then the shell binary itself is missing — retry
      // with node's implicit default lookup.
      if (err.code === 'ENOENT' || /spawn .* ENOENT/.test(err.message || '')) {
        delete opts.shell;
        ({ stdout, stderr } = await execAsync(command, opts));
      } else {
        throw err;
      }
    }

    const output = [stdout, stderr].filter(Boolean).join('\n');
    return { content: output || '(no output)' };
  } catch (err) {
    if (err.killed || err.signal === 'SIGTERM') {
      return { error: `Command timed out after ${timeout}ms and was terminated`, timedOut: true };
    }
    // Non-zero exit codes still carry stdout/stderr the model should see.
    const output = [err.stdout, err.stderr].filter(Boolean).join('\n');
    if (output) {
      return { content: output, exitCode: typeof err.code === 'number' ? err.code : 1, error: `exit code ${err.code ?? 1}` };
    }
    return { error: err.message };
  }
}
