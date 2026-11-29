/**
 * Secret management — encrypt/decrypt secrets using Node crypto.
 * Secrets are stored in ~/.nammy-cli/secrets.json with AES-256-GCM encryption.
 */

import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';

const SECRETS_DIR = join(homedir(), '.nammy-cli');
const SECRETS_FILE = join(SECRETS_DIR, 'secrets.json');

function getEncryptionKey() {
  const key = process.env.NAMMY_SECRET_KEY;
  if (!key) {
    throw new Error('NAMMY_SECRET_KEY environment variable not set. Set it to a secure key for secret management.');
  }
  // Derive a 32-byte key from the passphrase
  const { createHash } = require('node:crypto');
  return createHash('sha256').update(key).digest();
}

function encrypt(text) {
  const key = getEncryptionKey();
  const iv = randomBytes(16);
  const cipher = createCipheriv('aes-256-gcm', key, iv);
  let encrypted = cipher.update(text, 'utf8', 'hex');
  encrypted += cipher.final('hex');
  const tag = cipher.getAuthTag().toString('hex');
  return iv.toString('hex') + ':' + tag + ':' + encrypted;
}

function decrypt(encrypted) {
  const key = getEncryptionKey();
  const parts = encrypted.split(':');
  const iv = Buffer.from(parts[0], 'hex');
  const tag = Buffer.from(parts[1], 'hex');
  const data = parts[2];
  const decipher = createDecipheriv('aes-256-gcm', key, iv);
  decipher.setAuthTag(tag);
  let decrypted = decipher.update(data, 'hex', 'utf8');
  decrypted += decipher.final('utf8');
  return decrypted;
}

export function secretsLoad() {
  if (!existsSync(SECRETS_DIR)) mkdirSync(SECRETS_DIR, { recursive: true });
  if (!existsSync(SECRETS_FILE)) return {};
  try {
    return JSON.parse(readFileSync(SECRETS_FILE, 'utf8'));
  } catch {
    return {};
  }
}

export function secretsSave(secrets) {
  if (!existsSync(SECRETS_DIR)) mkdirSync(SECRETS_DIR, { recursive: true });
  writeFileSync(SECRETS_FILE, JSON.stringify(secrets, null, 2), { mode: 0o600 });
}

export function secretSet(key, value) {
  const secrets = secretsLoad();
  secrets[key] = { value: encrypt(value), updatedAt: new Date().toISOString() };
  secretsSave(secrets);
  return { content: `Secret '${key}' stored securely.` };
}

export function secretGet(key) {
  const secrets = secretsLoad();
  const entry = secrets[key];
  if (!entry) return { error: `Secret '${key}' not found.` };
  try {
    return { value: decrypt(entry.value) };
  } catch {
    return { error: `Failed to decrypt secret '${key}'.` };
  }
}

export function secretList() {
  const secrets = secretsLoad();
  return Object.keys(secrets).map(k => ({ key: k, updatedAt: secrets[k].updatedAt }));
}

export function secretRemove(key) {
  const secrets = secretsLoad();
  if (!secrets[key]) return { error: `Secret '${key}' not found.` };
  delete secrets[key];
  secretsSave(secrets);
  return { content: `Secret '${key}' removed.` };
}
