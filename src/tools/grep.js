/**
 * Grep tool — regex search across workspace files, any project layout.
 * - Skips binary files (NUL sniff) and dependency/build/SCM directories.
 * - `include` narrows by glob (e.g. "*.js"), `ignoreCase` for /i.
 * - Searches hidden files too (.env, .github) — only junk dirs are skipped.
 */

import { readdirSync, readFileSync } from 'node:fs';
import { join, relative, isAbsolute, sep } from 'node:path';

const MAX_RESULTS = 200;
const JUNK_DIRS = new Set([
  'node_modules', '.git', '.svn', '.hg', 'dist', 'build', 'out', 'target',
  '__pycache__', '.venv', 'venv', '.tox', 'vendor', 'Pods', '.gradle',
  '.terraform', '.next', '.nuxt', 'coverage', '.cache',
]);
const SKIP_FILES = new Set(['package-lock.json', 'yarn.lock', 'pnpm-lock.yaml', 'poetry.lock']);

function isBinaryChunk(buf) {
  const n = Math.min(buf.length, 8192);
  for (let i = 0; i < n; i++) if (buf[i] === 0) return true;
  return false;
}

/** Minimal glob → RegExp for the include filter (also accepts "*.js,*.ts" lists). */
function includeToRegex(include) {
  const parts = String(include).split(',').map((s) => s.trim()).filter(Boolean);
  const regexes = parts.map((pat) => {
    const rx = pat
      .split('/')
      .map((seg) => (seg === '**' ? '.*' : seg.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '[^/]*').replace(/\?/g, '[^/]')))
      .join('/');
    return new RegExp('^' + rx + '$');
  });
  return (rel) => regexes.some((rx) => rx.test(rel) || rx.test(rel.split(sep).pop()));
}

export async function grep({ pattern, path: searchPath = '.', include, ignoreCase = false }, workdir) {
  try {
    const regex = new RegExp(pattern, ignoreCase ? 'i' : '');
    const fullPath = isAbsolute(searchPath) ? searchPath : join(workdir, searchPath);
    const includeRx = include ? includeToRegex(include) : null;
    const results = [];

    function walk(dir) {
      if (results.length >= MAX_RESULTS) return;
      let entries;
      try {
        entries = readdirSync(dir, { withFileTypes: true });
      } catch {
        return; // unreadable / permission denied — skip silently
      }
      for (const entry of entries) {
        if (results.length >= MAX_RESULTS) break;
        const full = join(dir, entry.name);
        if (entry.isDirectory()) {
          if (JUNK_DIRS.has(entry.name)) continue;
          walk(full);
        } else if (entry.isFile()) {
          if (SKIP_FILES.has(entry.name)) continue;
          const rel = relative(workdir, full).split(sep).join('/');
          if (includeRx && !includeRx(rel)) continue;
          try {
            const buf = readFileSync(full);
            if (buf.length === 0 || isBinaryChunk(buf)) continue;
            const content = buf.toString('utf8');
            const lines = content.split('\n');
            for (let i = 0; i < lines.length; i++) {
              if (regex.test(lines[i])) {
                results.push({ file: rel, line: i + 1, text: lines[i].trim().slice(0, 300) });
                if (results.length >= MAX_RESULTS) break;
              }
            }
          } catch {
            // skip unreadable files
          }
        }
      }
    }

    walk(fullPath);
    if (results.length === 0) return { content: 'No matches found.' };
    return {
      content: results.map((r) => `${r.file}:${r.line}: ${r.text}`).join('\n'),
      count: results.length,
      truncated: results.length >= MAX_RESULTS,
    };
  } catch (err) {
    return { error: `Invalid pattern or path: ${err.message}` };
  }
}
