/**
 * Memory store — persistent facts across sessions.
 */

import { readFileSync, mkdirSync, existsSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { writeFileAtomic } from '../atomic.js';

const MEMORY_DIR = join(homedir(), '.nammy-cli');
const MEMORY_FILE = join(MEMORY_DIR, 'memory.json');

export class MemoryStore {
  constructor() {
    this.memory = {};
    this.load();
  }

  load() {
    if (!existsSync(MEMORY_DIR)) mkdirSync(MEMORY_DIR, { recursive: true });
    if (existsSync(MEMORY_FILE)) {
      try {
        this.memory = JSON.parse(readFileSync(MEMORY_FILE, 'utf8'));
      } catch {
        this.memory = {};
      }
    }
  }

  save() {
    writeFileAtomic(MEMORY_FILE, JSON.stringify(this.memory, null, 2));
  }

  set(key, value) {
    this.memory[key] = { value, updatedAt: new Date().toISOString() };
    this.save();
  }

  get(key) {
    return this.memory[key] || null;
  }

  list() {
    return Object.entries(this.memory).map(([k, v]) => ({ key: k, ...v }));
  }

  clear() {
    this.memory = {};
    this.save();
  }
}
