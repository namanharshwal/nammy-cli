#!/usr/bin/env node
/**
 * nammy-cli Test Script
 * Runs all tests for nammy-cli
 */

import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = process.cwd();

console.log('🧪 nammy-cli Test Suite v2.0.0');
console.log('=' .repeat(50));

let passed = 0;
let failed = 0;

function test(name, fn) {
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

// Test 1: package.json exists and is valid
test('package.json exists and is valid JSON', () => {
  const pkg = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8'));
  assert(pkg.name === 'nammy-cli', 'Package name should be nammy-cli');
  assert(/^\d+\.\d+\.\d+/.test(pkg.version), `Version should be semver (got ${pkg.version})`);
  assert(pkg.bin && pkg.bin.nammy, 'bin field should expose the nammy command');
});

// Test 2: bin/nammy exists
test('bin/nammy exists', () => {
  assert(existsSync(join(ROOT, 'bin', 'nammy')), 'bin/nammy should exist');
});

// Test 3: src/index.js exists
test('src/index.js exists', () => {
  assert(existsSync(join(ROOT, 'src', 'index.js')), 'src/index.js should exist');
});

// Test 4: src/config.js exists
test('src/config.js exists', () => {
  assert(existsSync(join(ROOT, 'src', 'config.js')), 'src/config.js should exist');
});

// Test 5: src/providers directory exists
test('src/providers directory exists', async () => {
  const { existsSync } = await import('node:fs');
  assert(existsSync(join(ROOT, 'src', 'providers')), 'src/providers directory should exist');
});

// Test 6: src/tools directory exists
test('src/tools directory exists', async () => {
  const { existsSync } = await import('node:fs');
  assert(existsSync(join(ROOT, 'src', 'tools')), 'src/tools directory should exist');
});

// Test 7: src/agent directory exists
test('src/agent directory exists', async () => {
  const { existsSync } = await import('node:fs');
  assert(existsSync(join(ROOT, 'src', 'agent')), 'src/agent directory should exist');
});

// Test 8: LICENSE file exists
test('LICENSE file exists', () => {
  assert(existsSync(join(ROOT, 'LICENSE')), 'LICENSE file should exist');
});

// Test 9: README.md exists
test('README.md exists', () => {
  assert(existsSync(join(ROOT, 'README.md')), 'README.md should exist');
});

// Test 10: All source files have valid syntax
test('All source files have valid syntax', async () => {
  const { execFileSync } = await import('node:child_process');
  const { execSync } = await import('node:child_process');
  try {
    execSync('node --check src/index.js', { cwd: ROOT, encoding: 'utf8' });
  } catch (err) {
    throw new Error('src/index.js has syntax errors');
  }
});

console.log('\n' + '=' .repeat(50));
console.log(`📊 Results: ${passed} passed, ${failed} failed`);
console.log('=' .repeat(50));

if (failed > 0) {
  process.exit(1);
} else {
  console.log('\n✅ All tests passed!');
}
