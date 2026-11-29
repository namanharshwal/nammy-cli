#!/usr/bin/env node
/**
 * nammy-cli Pre-install Script
 * Pre-installation checks and setup
 */

import { existsSync, writeFileSync, mkdirSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';

console.log('📦 nammy-cli Pre-install Script');
console.log('=' .repeat(50));

const CLI_DIR = join(homedir(), '.nammy-cli');

try {
  // Create config directory
  if (!existsSync(CLI_DIR)) {
    mkdirSync(CLI_DIR, { recursive: true });
    console.log('✅ Created config directory:', CLI_DIR);
  }

  // Create subdirectories
  const subdirs = ['sessions', 'plugins', 'logs', 'backups', 'cache'];
  for (const subdir of subdirs) {
    const dir = join(CLI_DIR, subdir);
    if (!existsSync(dir)) {
      mkdirSync(dir, { recursive: true });
      console.log(`✅ Created: ${dir}`);
    }
  }

  console.log('\n✅ Pre-installation complete!');
} catch (err) {
  console.error('❌ Pre-install failed:', err.message);
  process.exit(1);
}
