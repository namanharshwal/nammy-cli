/**
 * Result caching — cache tool results to avoid redundant calls.
 * Cache stored in ~/.nammy-cli/cache.json with TTL support.
 */

import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';

const CACHE_DIR = join(homedir(), '.nammy-cli');
const CACHE_FILE = join(CACHE_DIR, 'cache.json');

export class Cache {
  constructor(ttlMs = 300000) {
    this.ttlMs = ttlMs;
    this.cache = {};
    this.load();
  }

  load() {
    if (!existsSync(CACHE_DIR)) mkdirSync(CACHE_DIR, { recursive: true });
    if (existsSync(CACHE_FILE)) {
      try {
        const raw = readFileSync(CACHE_FILE, 'utf8');
        this.cache = JSON.parse(raw);
        // Clean expired entries
        const now = Date.now();
        for (const [key, entry] of Object.entries(this.cache)) {
          if (now - entry.timestamp > this.ttlMs) {
            delete this.cache[key];
          }
        }
      } catch {
        this.cache = {};
      }
    }
  }

  save() {
    writeFileSync(CACHE_FILE, JSON.stringify(this.cache, null, 2), { mode: 0o600 });
  }

  get(key) {
    const entry = this.cache[key];
    if (!entry) return null;
    if (Date.now() - entry.timestamp > this.ttlMs) {
      delete this.cache[key];
      this.save();
      return null;
    }
    return entry.value;
  }

  set(key, value) {
    this.cache[key] = { value, timestamp: Date.now() };
    this.save();
  }

  delete(key) {
    delete this.cache[key];
    this.save();
  }

  clear() {
    this.cache = {};
    this.save();
  }

  stats() {
    return {
      entries: Object.keys(this.cache).length,
      ttlMs: this.ttlMs,
    };
  }
}

export function cacheGet(tool, args, workdir) {
  const cache = new Cache();
  const key = `${tool}:${JSON.stringify(args)}:${workdir}`;
  return cache.get(key);
}

export function cacheSet(tool, args, workdir, result) {
  const cache = new Cache();
  const key = `${tool}:${JSON.stringify(args)}:${workdir}`;
  cache.set(key, result);
}
