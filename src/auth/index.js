/**
 * Auth system — login, logout, status, token management.
 * Supports API key-based authentication for multiple providers.
 */

import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';

const AUTH_DIR = join(homedir(), '.nammy-cli');
const AUTH_FILE = join(AUTH_DIR, 'auth.json');

export function authLoad() {
  if (!existsSync(AUTH_DIR)) mkdirSync(AUTH_DIR, { recursive: true });
  if (!existsSync(AUTH_FILE)) return {};
  try {
    return JSON.parse(readFileSync(AUTH_FILE, 'utf8'));
  } catch {
    return {};
  }
}

export function authSave(auth) {
  if (!existsSync(AUTH_DIR)) mkdirSync(AUTH_DIR, { recursive: true });
  writeFileSync(AUTH_FILE, JSON.stringify(auth, null, 2), { mode: 0o600 });
}

export function authLogin(provider, token, ...opts) {
  const auth = authLoad();
  auth[provider] = { token, loggedInAt: new Date().toISOString(), ...opts };
  authSave(auth);
  return { content: `Logged into ${provider} successfully.` };
}

export function authLogout(provider) {
  const auth = authLoad();
  if (!auth[provider]) return { error: `Not logged into ${provider}.` };
  delete auth[provider];
  authSave(auth);
  return { content: `Logged out of ${provider}.` };
}

export function authStatus() {
  const auth = authLoad();
  const providers = Object.keys(auth);
  if (providers.length === 0) return { content: 'Not logged into any providers.' };
  return {
    content: providers.map(p => `  ${p}: logged in at ${auth[p].loggedInAt}`).join('\n'),
    providers,
  };
}

export function authToken(provider) {
  const auth = authLoad();
  if (!auth[provider]) return { error: `Not logged into ${provider}.` };
  return { token: auth[provider].token };
}
