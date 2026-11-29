/**
 * Webhook support — send and receive webhooks.
 * Can send HTTP webhooks to any URL, and register local webhook handlers.
 */

import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { homedir } from 'node:os';

const WEBHOOKS_DIR = join(homedir(), '.nammy-cli');
const WEBHOOKS_FILE = join(WEBHOOKS_DIR, 'webhooks.json');

export function webhooksLoad() {
  if (!existsSync(WEBHOOKS_DIR)) mkdirSync(WEBHOOKS_DIR, { recursive: true });
  if (!existsSync(WEBHOOKS_FILE)) return {};
  try {
    return JSON.parse(readFileSync(WEBHOOKS_FILE, 'utf8'));
  } catch {
    return {};
  }
}

export function webhooksSave(webhooks) {
  if (!existsSync(WEBHOOKS_DIR)) mkdirSync(WEBHOOKS_DIR, { recursive: true });
  writeFileSync(WEBHOOKS_FILE, JSON.stringify(webhooks, null, 2), { mode: 0o600 });
}

export function webhookAdd(name, url, events = [], secret) {
  const hooks = webhooksLoad();
  hooks[name] = { url, events, secret, createdAt: new Date().toISOString() };
  webhooksSave(hooks);
  return { content: `Webhook '${name}' added.` };
}

export function webhookRemove(name) {
  const hooks = webhooksLoad();
  if (!hooks[name]) return { error: `Webhook '${name}' not found.` };
  delete hooks[name];
  webhooksSave(hooks);
  return { content: `Webhook '${name}' removed.` };
}

export function webhookList() {
  const hooks = webhooksLoad();
  return Object.entries(hooks).map(([name, h]) => ({
    name,
    url: h.url,
    events: h.events.join(', '),
    createdAt: h.createdAt,
  }));
}

export async function webhookSend(name, payload, workdir) {
  const hooks = webhooksLoad();
  const hook = hooks[name];
  if (!hook) return { error: `Webhook '${name}' not found.` };

  try {
    const headers = { 'Content-Type': 'application/json', 'User-Agent': 'nammy-cli/2.0.0' };
    if (hook.secret) {
      const { createHmac } = await import('node:crypto');
      const signature = createHmac('sha256', hook.secret).update(JSON.stringify(payload)).digest('hex');
      headers['X-Hub-Signature-256'] = 'sha256=' + signature;
    }

    const res = await fetch(hook.url, {
      method: 'POST',
      headers,
      body: JSON.stringify(payload),
    });

    if (!res.ok) {
      return { error: `Webhook returned ${res.status}` };
    }

    return { content: `Webhook '${name}' sent successfully.`, status: res.status };
  } catch (err) {
    return { error: err.message };
  }
}
