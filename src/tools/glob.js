/**
 * Glob tool — find files by pattern anywhere in the workspace.
 * Supports *, ?, ** and {a,b} braces. Skips dependency/build/SCM directories.
 * Case-insensitive on Windows/macOS (case-preserving filesystems).
 */

import { readdirSync } from 'node:fs';
import { join, relative, isAbsolute, sep } from 'node:path';

const MAX_RESULTS = 500;
const JUNK_DIRS = new Set([
  'node_modules', '.git', '.svn', '.hg', 'dist', 'build', 'out', 'target',
  '__pycache__', '.venv', 'venv', '.tox', 'vendor', 'Pods', '.gradle',
  '.terraform', '.next', '.nuxt', 'coverage', '.cache',
]);

/** Expand {a,b,c} alternatives into multiple concrete patterns. */
function expandBraces(pattern) {
  const m = /\{([^{}]+)\}/.exec(pattern);
  if (!m) return [pattern];
  const out = [];
  for (const alt of m[1].split(',')) {
    out.push(...expandBraces(pattern.slice(0, m.index) + alt + pattern.slice(m.index + m[0].length)));
  }
  return out;
}

function globToRegex(pattern, caseInsensitive) {
  const rx = pattern
    .split('/')
    .map((seg) => {
      if (seg === '**') return '.*';
      return seg
        .replace(/[.+^${}()|[\]\\]/g, '\\$&')
        .replace(/\*/g, '[^/]*')
        .replace(/\?/g, '[^/]');
    })
    .join('/');
  return new RegExp('^' + rx + '$', caseInsensitive ? 'i' : '');
}

export async function glob({ pattern }, workdir) {
  try {
    if (!pattern) return { error: 'glob requires a pattern (e.g. "src/**/*.js")' };
    const caseInsensitive = process.platform === 'win32' || process.platform === 'darwin';
    const patterns = expandBraces(String(pattern).replace(/^\.\//, ''));
    const regexes = patterns.map((p) => globToRegex(p, caseInsensitive));
    const matches = (rel) => regexes.some((rx) => rx.test(rel));

    const results = [];
    // Base directory: leading concrete segments (skip ** segments).
    const firstSeg = patterns[0].split('/');
    const baseParts = [];
    for (const seg of firstSeg) {
      if (seg === '**') break;
      if (seg.includes('*') || seg.includes('?') || seg.includes('{')) break;
      baseParts.push(seg);
    }
    const baseDir = isAbsolute(patterns[0])
      ? baseParts.join(sep) || sep
      : join(workdir, baseParts.join('/') || '.');

    function walk(dir) {
      if (results.length >= MAX_RESULTS) return;
      let entries;
      try {
        entries = readdirSync(dir, { withFileTypes: true });
      } catch {
        return; // unreadable — skip
      }
      for (const entry of entries) {
        if (results.length >= MAX_RESULTS) break;
        const full = join(dir, entry.name);
        if (entry.isDirectory()) {
          if (JUNK_DIRS.has(entry.name)) continue;
          walk(full);
        } else if (entry.isFile()) {
          const rel = relative(workdir, full).split(sep).join('/');
          if (matches(rel)) results.push(rel);
        }
      }
    }

    walk(baseDir);
    if (results.length === 0) return { content: 'No files found.' };
    return { content: results.join('\n'), count: results.length, truncated: results.length >= MAX_RESULTS };
  } catch (err) {
    return { error: err.message };
  }
}
