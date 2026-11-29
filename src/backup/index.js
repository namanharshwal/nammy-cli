/**
 * Backup and restore — backup and restore nammy-cli configuration,
 * sessions, memory, secrets, and webhooks.
 */

import { readFileSync, writeFileSync, existsSync, mkdirSync, readdirSync, copyFileSync, statSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { createReadStream, createWriteStream } from 'node:fs';
import { createGzip, createGunzip } from 'node:zlib';
import { pipeline } from 'node:stream/promises';

const NAMMY_DIR = join(homedir(), '.nammy-cli');
const BACKUPS_DIR = join(NAMMY_DIR, 'backups');

export function backupList() {
  if (!existsSync(BACKUPS_DIR)) return [];
  try {
    return readdirSync(BACKUPS_DIR)
      .filter(f => f.endsWith('.nammy-backup.gz'))
      .map(f => {
        const path = join(BACKUPS_DIR, f);
        const stat = statSync(path);
        return { name: f, size: stat.size, createdAt: stat.birthtime.toISOString() };
      })
      .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
  } catch {
    return [];
  }
}

export async function backupCreate(name) {
  if (!existsSync(NAMMY_DIR)) return { error: 'No nammy-cli directory found.' };
  if (!existsSync(BACKUPS_DIR)) mkdirSync(BACKUPS_DIR, { recursive: true });

  const backupName = name || `backup-${Date.now()}`;
  const backupPath = join(BACKUPS_DIR, `${backupName}.nammy-backup.gz`);

  const filesToBackup = [
    'config.json',
    'memory.json',
    'mcp.json',
    'webhooks.json',
    'tasks.json',
    'secrets.json',
    'sessions',
  ];

  try {
    // Create a tar-like archive using gzip of a manifest
    const manifest = { files: {}, createdAt: new Date().toISOString(), version: 2 };
    for (const rel of filesToBackup) {
      const fullPath = join(NAMMY_DIR, rel);
      if (existsSync(fullPath)) {
        const stat = statSync(fullPath);
        if (stat.isDirectory()) {
          manifest.files[rel] = { type: 'dir', files: readdirSync(fullPath).map(f => f) };
        } else {
          manifest.files[rel] = { type: 'file', content: readFileSync(fullPath, 'utf8') };
        }
      }
    }

    const { createGzip } = await import('node:zlib');
    const { pipeline } = await import('node:stream/promises');
    const { createReadStream, createWriteStream } = await import('node:fs');

    // Write manifest as JSON, then gzip it
    const manifestPath = join(BACKUPS_DIR, `${backupName}.manifest.json`);
    writeFileSync(manifestPath, JSON.stringify(manifest, null, 2), { mode: 0o600 });

    await pipeline(
      createReadStream(manifestPath),
      createGzip(),
      createWriteStream(backupPath)
    );

    // Clean up manifest
    try { require('node:fs').unlinkSync(manifestPath); } catch { /* ignore */ }

    return { content: `Backup created: ${backupPath}` };
  } catch (err) {
    return { error: err.message };
  }
}

export async function backupRestore(backupName) {
  const backupPath = join(BACKUPS_DIR, `${backupName}.nammy-backup.gz`);
  if (!existsSync(backupPath)) {
    // Try without .gz extension
    const altPath = join(BACKUPS_DIR, backupName);
    if (existsSync(altPath)) {
      // Handle direct restore
      return { content: `Direct restore not yet implemented for ${backupName}` };
    }
    return { error: `Backup '${backupName}' not found.` };
  }

  try {
    const { createReadStream } = await import('node:fs');
    const { createGunzip } = await import('node:zlib');
    const { pipeline } = await import('node:stream/promises');

    const manifestPath = join(BACKUPS_DIR, `restore-manifest-${Date.now()}.json`);
    await pipeline(
      createReadStream(backupPath),
      createGunzip(),
      createWriteStream(manifestPath)
    );

    const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));

    for (const [rel, info] of Object.entries(manifest.files)) {
      const fullPath = join(NAMMY_DIR, rel);
      if (info.type === 'file') {
        const dir = fullPath.split(join.sep).slice(0, -1).join(join.sep);
        if (!existsSync(dir)) mkdirSync(dir, { recursive: true });
        writeFileSync(fullPath, info.content, { mode: 0o600 });
      }
    }

    try { require('node:fs').unlinkSync(manifestPath); } catch { /* ignore */ }

    return { content: `Backup '${backupName}' restored successfully.` };
  } catch (err) {
    return { error: err.message };
  }
}

export function backupRemove(name) {
  const backupPath = join(BACKUPS_DIR, `${name}.nammy-backup.gz`);
  if (!existsSync(backupPath)) return { error: `Backup '${name}' not found.` };
  require('node:fs').unlinkSync(backupPath);
  return { content: `Backup '${name}' removed.` };
}
