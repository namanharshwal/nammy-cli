/**
 * File checkpoints — snapshot before mutation, /undo restores LIFO.
 * Backups live under ~/.nammy-cli/checkpoints/ with a global LIFO index.
 * Files > MAX_SNAPSHOT_BYTES are not checkpointed (too big to back up
 * cheaply); directories are handled file-by-file by the caller.
 */

import { readFileSync, writeFileSync, existsSync, mkdirSync, statSync, copyFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join, basename } from 'node:path';

const DIR = join(homedir(), '.nammy-cli', 'checkpoints');
const INDEX = join(DIR, 'index.json');
const MAX_SNAPSHOT_BYTES = 5 * 1024 * 1024;

function ensureDirs() {
  if (!existsSync(DIR)) mkdirSync(DIR, { recursive: true });
}

function loadIndex() {
  ensureDirs();
  try {
    const list = JSON.parse(readFileSync(INDEX, 'utf8'));
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

function saveIndex(list) {
  ensureDirs();
  writeFileSync(INDEX, JSON.stringify(list.slice(-1000)));
}

/**
 * Snapshot a single file before it is mutated. Returns the index entry
 * (or null when there is nothing to back up / it is too large).
 */
export function snapshotFile(absPath, convId = null) {
  try {
    if (!existsSync(absPath)) return null;               // created fresh — nothing to restore
    const st = statSync(absPath);
    if (!st.isFile() || st.size > MAX_SNAPSHOT_BYTES) return null;
    ensureDirs();
    const stamp = new Date().toISOString().replace(/[:.]/g, '-');
    const entry = {
      file: absPath,
      backup: join(DIR, `${stamp}-${process.pid}-${basename(absPath)}`),
      convId,
      timestamp: new Date().toISOString(),
    };
    copyFileSync(absPath, entry.backup);
    const list = loadIndex();
    list.push(entry);
    saveIndex(list);
    return entry;
  } catch {
    return null; // checkpointing must never break the operation
  }
}

/** Restore the most recent checkpoint. Returns the entry, or null if none. */
export function undoLatest() {
  const list = loadIndex();
  while (list.length > 0) {
    const entry = list.pop();
    try {
      if (existsSync(entry.backup)) {
        const parent = entry.file.replace(/[\\/][^\\/]+$/, '');
        if (parent && !existsSync(parent)) mkdirSync(parent, { recursive: true });
        copyFileSync(entry.backup, entry.file);
      }
      saveIndex(list);
      return entry;
    } catch {
      continue; // skip broken entries, try older ones
    }
  }
  return null;
}

export function listCheckpoints(n = 10) {
  return loadIndex().slice(-n).reverse();
}

export function clearCheckpoints() {
  saveIndex([]);
}
