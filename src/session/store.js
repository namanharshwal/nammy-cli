/**
 * Session store — persists conversation history as JSON files.
 * One file per session under ~/.nammy-cli/sessions/
 */

import { readFileSync, writeFileSync, readdirSync, unlinkSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { homedir } from 'node:os';
import { writeFileAtomic } from '../atomic.js';

const SESSIONS_DIR = join(homedir(), '.nammy-cli', 'sessions');

export function sessionFilePath(sessionId) {
  return join(SESSIONS_DIR, `${sessionId}.json`);
}

export function saveSession(session) {
  writeFileAtomic(sessionFilePath(session.id), JSON.stringify(session, null, 2));
}

export function loadSession(sessionId) {
  const path = sessionFilePath(sessionId);
  if (!existsSync(path)) return null;
  try {
    return JSON.parse(readFileSync(path, 'utf8'));
  } catch {
    return null;
  }
}

export function listSessions() {
  if (!existsSync(SESSIONS_DIR)) return [];
  try {
    return readdirSync(SESSIONS_DIR)
      .filter((f) => f.endsWith('.json'))
      .map((f) => {
        try {
          const s = JSON.parse(readFileSync(join(SESSIONS_DIR, f), 'utf8'));
          return { id: s.id, createdAt: s.createdAt, messageCount: (s.history || []).length, name: s.name || s.id };
        } catch {
          return { id: f.replace('.json', ''), createdAt: '', messageCount: 0, name: f.replace('.json', '') };
        }
      })
      .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
  } catch {
    return [];
  }
}

export function clearSessions() {
  if (!existsSync(SESSIONS_DIR)) return;
  for (const f of readdirSync(SESSIONS_DIR)) {
    if (f.endsWith('.json')) unlinkSync(join(SESSIONS_DIR, f));
  }
}
