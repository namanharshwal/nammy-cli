/**
 * Quota tool — manage usage quotas and limits.
 */

import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';

const QUOTA_DIR = join(homedir(), '.nammy-cli');
const QUOTA_FILE = join(QUOTA_DIR, 'quotas.json');

export function quotaLoad() {
  if (!existsSync(QUOTA_DIR)) mkdirSync(QUOTA_DIR, { recursive: true });
  if (!existsSync(QUOTA_FILE)) return {};
  try {
    return JSON.parse(readFileSync(QUOTA_FILE, 'utf8'));
  } catch {
    return {};
  }
}

export function quotaSave(quotas) {
  if (!existsSync(QUOTA_DIR)) mkdirSync(QUOTA_DIR, { recursive: true });
  writeFileSync(QUOTA_FILE, JSON.stringify(quotas, null, 2), { mode: 0o600 });
}

export function quotaSet({ resource, limit, period = 'day' }) {
  const quotas = quotaLoad();
  quotas[resource] = { limit, period, used: 0, resetAt: new Date(Date.now() + 86400000).toISOString() };
  quotaSave(quotas);
  return { content: `Quota set for ${resource}: ${limit} per ${period}` };
}

export function quotaList() {
  const quotas = quotaLoad();
  return Object.entries(quotas).map(([resource, q]) => ({ resource, limit: q.limit, used: q.used, period: q.period }));
}

export function quotaCheck({ resource, amount = 1 }) {
  const quotas = quotaLoad();
  const q = quotas[resource];
  if (!q) return { allowed: true, reason: 'No quota set' };
  if (q.used + amount > q.limit) return { allowed: false, reason: `Quota exceeded: ${q.used}/${q.limit}` };
  return { allowed: true, remaining: q.limit - q.used - amount };
}

export function quotaUse({ resource, amount = 1 }) {
  const quotas = quotaLoad();
  const q = quotas[resource];
  if (q) {
    q.used += amount;
    quotaSave(quotas);
  }
  return q;
}
