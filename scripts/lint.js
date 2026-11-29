#!/usr/bin/env node
/**
 * nammy-cli Lint Script
 * Runs linting checks on nammy-cli source code
 */

import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = process.cwd();
const SRC = join(ROOT, 'src');

console.log('🔍 nammy-cli Lint Check v2.0.0');
console.log('=' .repeat(50));

let passed = 0;
let failed = 0;

function check(name, fn) {
  try {
    fn();
    console.log(`  ✅ ${name}`);
    passed++;
  } catch (err) {
    console.log(`  ❌ ${name}: ${err.message}`);
    failed++;
  }
}

function assert(condition, message) {
  if (!condition) throw new Error(message || 'Assertion failed');
}

// Check 1: All JS files have valid syntax
check('All JS files have valid syntax', () => {
  const { execFileSync } = await import('node:child_process');
  const { execSync } = await import('node:child_process');
  
  // Check src files
  const files = [];
  function walk(dir) {
    const entries = readdirSync(dir, { withFileTypes: true });
    for (const entry of entries) {
      if (entry.name.startsWith('.')) continue;
      const full = join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (entry.isFile() && entry.name.endsWith('.js')) files.push(full);
    }
  }
  walk(SRC);
  walk(join(ROOT, 'bin'));
  walk(join(ROOT, 'scripts'));

  for (const file of files) {
    try {
      execSync(`node --check "${file}"`, { cwd: ROOT, encoding: 'utf8', stdio: 'pipe' });
    } catch (err) {
      throw new Error(`${file} has syntax errors: ${err.message}`);
    }
  }
});

// Check 2: No console.log in production code (except in ui)
check('No console.log in non-UI source files', () => {
  const srcFiles = [];
  function walk(dir, prefix = '') {
    const entries = readdirSync(dir, { withFileTypes: true });
    for (const entry of entries) {
      if (entry.name.startsWith('.')) continue;
      const full = join(dir, entry.name);
      if (entry.isDirectory()) walk(full, prefix + entry.name + '/');
      else if (entry.isFile() && entry.name.endsWith('.js')) files.push(full);
    }
  }
  
  const srcFiles = [];
  walk(SRC, 'src/');
  
  for (const file of srcFiles) {
    // Skip UI files which legitimately use console.log
    if (file.includes('src/ui/') || file.includes('src/tools/doctor.js') || file.includes('src/tools/doctor.js')) continue;
    try {
      const content = readFileSync(file, 'utf8');
      // Check for console.log that's not in a comment
      const lines = content.split('\n');
      for (let i = 0; i < lines.length; i++) {
        const line = lines[i].trim();
        if (line.startsWith('//') || line.startsWith('/*') || line.startsWith('*')) continue;
        if (line.includes('console.log') && !line.includes('//')) {
          throw new Error(`${file}:${i + 1} contains console.log`);
        }
      }
    } catch (err) {
      if (err.message.includes('console.log')) throw err;
      // Skip read errors
    }
  }
});

// Check 3: No hardcoded API keys
check('No hardcoded API keys in source', () => {
  const apiKeyPatterns = [
    /sk-[a-zA-Z0-9]{20,}/,
    /sk-proj-[a-zA-Z0-9]{20,}/,
    /sk-or-[a-zA-Z0-9]{20,}/,
    /ghp_[a-zA-Z0-9]{20,}/,
    /gho_[a-zA-Z0-9]{20,}/,
    /ghu_[a-zA-Z0-9]{20,}/,
    /ghs_[a-zA-Z0-9]{20,}/,
    /ghr_[a-zA-Z0-9]{20,}/,
  ];
  
  function walk(dir, files = []) {
    const entries = readdirSync(dir, { withFileTypes: true });
    for (const entry of entries) {
      if (entry.name.startsWith('.')) continue;
      const full = join(dir, entry.name);
      if (entry.isDirectory()) walk(full, files);
      else if (entry.isFile() && entry.name.endsWith('.js')) files.push(full);
    }
    return files;
  }
  
  const files = walk(SRC);
  for (const file of files) {
    try {
      const content = readFileSync(file, 'utf8');
      for (const pattern of apiKeyPatterns) {
        if (pattern.test(content)) {
          throw new Error(`${file} contains a potential API key`);
        }
      }
    } catch (err) {
      if (err.message.includes('contains a potential API key')) throw err;
    }
  }
});

console.log('\n' + '=' .repeat(50));
console.log(`📊 Results: ${passed} passed, ${failed} failed`);
console.log('=' .repeat(50));

if (failed > 0) {
  process.exit(1);
} else {
  console.log('\n✅ All lint checks passed!');
}
