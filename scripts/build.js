#!/usr/bin/env node
/**
 * nammy-cli Build Script
 * Compiles and prepares nammy-cli for distribution
 */

import { readFileSync, writeFileSync, mkdirSync, existsSync, readdirSync, statSync, rmSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { createHash } from 'node:crypto';

const ROOT = process.cwd();
const DIST = join(ROOT, 'dist');
const SRC = join(ROOT, 'src');
const BIN = join(ROOT, 'bin');

console.log('🏗️  nammy-cli Build System v2.0.0');
console.log('=' .repeat(50));

async function build() {
  console.log('\n📦 Creating dist directory...');
  if (!existsSync(DIST)) mkdirSync(DIST, { recursive: true });

  console.log('📋 Collecting source files...');
  const files = collectFiles(SRC);
  console.log(`   Found ${files.length} source files`);

  console.log('\n🔧 Processing files...');
  for (const file of files) {
    const relPath = file.slice(SRC.length + 1);
    const distPath = join(DIST, relPath);
    const distDir = dirname(distPath);

    // Ensure parent directory exists
    // Handle case-insensitive filesystems (Windows) where dist/LICENSE file
    // conflicts with dist/license/ directory
    try {
      const stat = statSync(distDir);
      if (stat.isFile()) {
        rmSync(distDir, { recursive: true });
        mkdirSync(distDir, { recursive: true });
      }
    } catch {
      mkdirSync(distDir, { recursive: true });
    }

    // Read and process file
    let content = readFileSync(file, 'utf8');

    // Add build header
    const header = `// nammy-cli v2.0.0 - Commercial License\n// Generated: ${new Date().toISOString()}\n// Do not modify - compiled distribution\n\n`;
    content = header + content;

    writeFileSync(distPath, content, { mode: 0o644 });
    console.log(`   ✓ ${relPath}`);
  }

  console.log('\n📋 Copying bin files...');
  if (existsSync(BIN)) {
    const binFiles = readdirSync(BIN);
    for (const file of binFiles) {
      const src = join(BIN, file);
      const dest = join(DIST, file);
      const content = readFileSync(src, 'utf8');
      writeFileSync(dest, content, { mode: 0o755 });
      console.log(`   ✓ ${file}`);
    }
  }

  console.log('\n📋 Copying configuration files...');
  const configFiles = ['package.json', 'README.md', 'LICENSE', '.gitignore'];
  for (const file of configFiles) {
    const src = join(ROOT, file);
    if (existsSync(src)) {
      const content = readFileSync(src, 'utf8');
      const dest = join(DIST, file);
      // Handle case-insensitive conflict: LICENSE file vs license/ directory
      try {
        const destStat = statSync(dest);
        if (destStat.isDirectory()) {
          rmSync(dest, { recursive: true });
        }
      } catch {
        // File doesn't exist yet
      }
      writeFileSync(dest, content, { mode: 0o644 });
      console.log(`   ✓ ${file}`);
    }
  }

  console.log('\n🔐 Generating integrity hash...');
  const hash = generateDistHash(DIST);
  writeFileSync(join(DIST, 'integrity.sig'), hash, { mode: 0o600 });
  console.log(`   Hash: ${hash}`);

  console.log('\n✅ Build complete!');
  console.log(`📁 Output: ${DIST}`);
  console.log(`📦 Total files: ${countFiles(DIST)}`);
}

function collectFiles(dir, files = []) {
  const entries = readdirSync(dir, { withFileTypes: true });
  for (const entry of entries) {
    if (entry.name.startsWith('.') || entry.name === 'node_modules') continue;
    const full = join(dir, entry.name);
    if (entry.isDirectory()) collectFiles(full, files);
    else if (entry.isFile() && entry.name.endsWith('.js')) files.push(full);
  }
  return files;
}

function countFiles(dir) {
  let count = 0;
  const entries = readdirSync(dir, { withFileTypes: true });
  for (const entry of entries) {
    if (entry.isDirectory()) count += countFiles(join(dir, entry.name));
    else count++;
  }
  return count;
}

function generateDistHash(dir) {
  const hash = createHash('sha256');
  const files = collectFiles(dir).sort();
  for (const file of files) {
    const content = readFileSync(file, 'utf8');
    hash.update(file.slice(dir.length + 1));
    hash.update(content);
  }
  return hash.digest('hex');
}

build().catch(err => {
  console.error('❌ Build failed:', err.message);
  process.exit(1);
});
