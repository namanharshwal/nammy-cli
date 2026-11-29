/**
 * Policy tool — manage security and access policies.
 */

import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { homedir } from 'node:os';

const POLICY_DIR = join(homedir(), '.nammy-cli');
const POLICY_FILE = join(POLICY_DIR, 'policies.json');

export function policyLoad() {
  if (!existsSync(POLICY_DIR)) mkdirSync(POLICY_DIR, { recursive: true });
  if (!existsSync(POLICY_FILE)) return {};
  try {
    return JSON.parse(readFileSync(POLICY_FILE, 'utf8'));
  } catch {
    return {};
  }
}

export function policySave(policies) {
  if (!existsSync(POLICY_DIR)) mkdirSync(POLICY_DIR, { recursive: true });
  writeFileSync(POLICY_FILE, JSON.stringify(policies, null, 2), { mode: 0o600 });
}

export function policyAdd({ name, rule, value }) {
  const policies = policyLoad();
  policies[name] = { rule, value, createdAt: new Date().toISOString() };
  policySave(policies);
  return { content: `Policy '${name}' added: ${rule} = ${value}` };
}

export function policyRemove({ name }) {
  const policies = policyLoad();
  if (!policies[name]) return { error: `Policy '${name}' not found.` };
  delete policies[name];
  policySave(policies);
  return { content: `Policy '${name}' removed.` };
}

export function policyList() {
  const policies = policyLoad();
  return Object.entries(policies).map(([name, p]) => ({ name, rule: p.rule, value: p.value }));
}

export function policyCheck({ action, resource }) {
  const policies = policyLoad();
  for (const [name, p] of Object.entries(policies)) {
    if (p.rule === action && p.value === resource) {
      return { allowed: true, policy: name };
    }
  }
  return { allowed: false, reason: 'No matching policy' };
}
